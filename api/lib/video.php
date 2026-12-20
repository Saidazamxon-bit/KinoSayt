<?php
declare(strict_types=1);

/**
 * Finds the episode row for a player request.
 * type=tv:    id = anime id/slug, season = franchise season number, episode = episodes.number
 * type=movie: id = anime id/slug, the first released episode is played
 */
function resolve_episode(string $type, string $id, int $season, string $episode): ?array {
    $a = find_anime($id);
    if (!$a) return null;
    $prem = has_column('episodes', 'is_premium') ? 'e.is_premium' : '0 AS is_premium';
    $sql = "SELECT e.id, e.anime_id, e.number, e.duration_sec, $prem FROM episodes e
             WHERE e.anime_id = ? AND e.published_at IS NOT NULL AND e.published_at <= UTC_TIMESTAMP()";
    if ($type === 'tv' && $episode !== '' && is_numeric($episode)) {
        $sa = $season > 0 ? season_anime($a, $season) : $a;
        $e = q_one("$sql AND e.number = ?", [(int)$sa['id'], (float)$episode]);
        return $e ? ['episode' => $e, 'anime' => $sa] : null;
    }
    $e = q_one("$sql ORDER BY e.number LIMIT 1", [(int)$a['id']]);
    return $e ? ['episode' => $e, 'anime' => $a] : null;
}

function mime_for(string $url, ?string $mime): string {
    if ($mime) return $mime;
    $path = strtolower((string)parse_url($url, PHP_URL_PATH));
    return match (true) {
        str_ends_with($path, '.m3u8') => 'application/x-mpegURL',
        str_ends_with($path, '.webm') => 'video/webm',
        str_ends_with($path, '.mkv') => 'video/x-matroska',
        default => 'video/mp4',
    };
}

/** Telegram Bot API file links contain the bot token: they are streamed through /api/stream instead of being sent to the browser. */
function needs_proxy(string $url): bool {
    return (bool)preg_match('#^https://api\.telegram\.org/file/bot#i', $url);
}

function video_sources(): never {
    $type = ($_GET['type'] ?? '') === 'tv' ? 'tv' : 'movie';
    $r = resolve_episode($type, (string)($_GET['id'] ?? ''), (int)($_GET['season'] ?? 0), (string)($_GET['episode'] ?? ''));
    if (!$r) json_out(['configured' => false, 'sources' => [], 'subtitles' => [], 'reason' => 'not_found']);
    [$e, $a] = [$r['episode'], $r['anime']];

    if (($a['is_premium'] ?? false) || $e['is_premium']) {
        $u = current_user();
        if (!$u || !user_premium((int)$u['id'])['active']) {
            json_out(['configured' => true, 'locked' => 'premium', 'sources' => [], 'subtitles' => [], 'episodeId' => (int)$e['id']]);
        }
    }

    $sources = [];
    $rows = q_all('SELECT id, provider, audio_lang, url, quality, height, mime_type FROM video_sources
                    WHERE episode_id = ? AND is_active = 1 ORDER BY sort_order, height DESC, id', [(int)$e['id']]);
    $audioName = ['uzb' => 'O‘zbekcha', 'sub' => 'Subtitr', 'both' => 'O‘zbekcha'];
    $multiAudio = count(array_unique(array_column($rows, 'audio_lang'))) > 1;
    foreach ($rows as $s) {
        $url = (string)$s['url'];
        $label = $s['quality'] === 'auto' ? 'Avto' : $s['quality'];
        if ($multiAudio) $label .= ' · ' . ($audioName[$s['audio_lang']] ?? $s['audio_lang']);
        $sources[] = [
            'id' => (int)$s['id'],
            'src' => needs_proxy($url) ? '/api/stream?source=' . (int)$s['id'] : media_url($url),
            'type' => $s['provider'] === 'embed' ? 'embed' : mime_for($url, $s['mime_type']),
            'quality' => $label,
            'audio' => $s['audio_lang'],
            'provider' => $s['provider'],
            'embed' => $s['provider'] === 'embed',
        ];
    }

    $subtitles = [];
    if (has_table('video_subtitles')) {
        foreach (q_all('SELECT lang, label, url, is_default FROM video_subtitles WHERE episode_id = ? ORDER BY is_default DESC, sort_order, id', [(int)$e['id']]) as $s) {
            $subtitles[] = ['src' => media_url($s['url']), 'lang' => $s['lang'], 'label' => $s['label'], 'default' => (bool)$s['is_default']];
        }
    }

    if (!$sources && ($tpl = env('VIDEO_SOURCE_TEMPLATE'))) {
        $src = strtr($tpl, ['{slug}' => $a['slug'], '{id}' => $a['id'], '{episode}' => ep_number($e['number']), '{episode_id}' => $e['id']]);
        $sources[] = ['src' => $src, 'type' => mime_for($src, null), 'quality' => 'Avto', 'provider' => 'direct', 'embed' => false];
    }

    if ($sources) {
        // views: one bump per visitor per anime per 6 hours
        $key = 'kn_v' . (int)$a['id'];
        if (empty($_COOKIE[$key])) {
            q('UPDATE anime SET views = views + 1 WHERE id = ?', [(int)$a['id']]);
            setcookie($key, '1', ['expires' => time() + 6 * 3600, 'path' => '/api', 'httponly' => true, 'samesite' => 'Lax']);
        }
    }

    json_out([
        'configured' => (bool)$sources,
        'sources' => $sources,
        'subtitles' => $subtitles,
        'episodeId' => (int)$e['id'],
        'duration' => $e['duration_sec'] ? (int)$e['duration_sec'] : null,
    ]);
}

/** Streams a proxied source (Telegram Bot API file) with Range support, keeping the bot token on the server. */
function video_stream(): never {
    $s = q_one('SELECT vs.url, vs.mime_type, vs.episode_id FROM video_sources vs WHERE vs.id = ? AND vs.is_active = 1', [(int)($_GET['source'] ?? 0)]);
    if (!$s || !needs_proxy((string)$s['url'])) fail('Manba topilmadi', 404);
    $headers = [];
    if (!empty($_SERVER['HTTP_RANGE']) && preg_match('/^bytes=\d*-\d*$/', $_SERVER['HTTP_RANGE'])) $headers[] = 'Range: ' . $_SERVER['HTTP_RANGE'];
    while (ob_get_level()) ob_end_clean();
    $ch = curl_init((string)$s['url']);
    curl_setopt_array($ch, [
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_HEADERFUNCTION => function ($ch, $line) {
            if (preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $m)) http_response_code((int)$m[1]);
            elseif (preg_match('/^(Content-Length|Content-Range|Accept-Ranges|Content-Type):/i', $line)) header(trim($line));
            return strlen($line);
        },
        CURLOPT_WRITEFUNCTION => function ($ch, $data) { echo $data; flush(); return strlen($data); },
    ]);
    header('Cache-Control: private, max-age=3600');
    curl_exec($ch);
    curl_close($ch);
    exit;
}
