<?php
declare(strict_types=1);

/**
 * Returns the playable sources configured for a title.
 * Sources come from the `video_sources` table or VIDEO_SOURCE_TEMPLATE in .env.
 * Nothing is invented: if no source is configured the response says so.
 */
function video_sources(): never {
    $type = ($_GET['type'] ?? '') === 'tv' ? 'tv' : 'movie';
    $id = (int)($_GET['id'] ?? 0);
    $season = $type === 'tv' ? max(0, (int)($_GET['season'] ?? 1)) : 0;
    $episode = $type === 'tv' ? max(0, (int)($_GET['episode'] ?? 1)) : 0;
    if ($id <= 0) fail('id noto‘g‘ri', 422);

    $sources = [];
    $subtitles = [];
    try {
        $st = db()->prepare('SELECT quality, url, mime FROM video_sources WHERE media_type=? AND media_id=? AND season=? AND episode=? ORDER BY id');
        $st->execute([$type, $id, $season, $episode]);
        foreach ($st as $r) $sources[] = ['src' => $r['url'], 'type' => $r['mime'], 'quality' => $r['quality']];
        $st = db()->prepare('SELECT lang, label, url FROM video_subtitles WHERE media_type=? AND media_id=? AND season=? AND episode=? ORDER BY id');
        $st->execute([$type, $id, $season, $episode]);
        foreach ($st as $r) $subtitles[] = ['src' => $r['url'], 'lang' => $r['lang'], 'label' => $r['label']];
    } catch (Throwable $e) { /* database optional for this endpoint */ }

    $fill = fn(string $tpl) => strtr($tpl, ['{type}' => $type, '{id}' => $id, '{season}' => $season, '{episode}' => $episode]);
    if (!$sources && ($tpl = env('VIDEO_SOURCE_TEMPLATE'))) {
        $src = $fill($tpl);
        $sources[] = ['src' => $src, 'type' => str_contains($src, '.m3u8') ? 'application/x-mpegURL' : 'video/mp4', 'quality' => 'auto'];
    }
    if (!$subtitles && ($tpl = env('VIDEO_SUBTITLE_TEMPLATE'))) {
        $subtitles[] = ['src' => $fill($tpl), 'lang' => 'uz', 'label' => 'O‘zbekcha'];
    }
    json_out(['configured' => (bool)$sources, 'sources' => $sources, 'subtitles' => $subtitles]);
}
