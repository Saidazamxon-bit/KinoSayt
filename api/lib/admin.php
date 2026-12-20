<?php
declare(strict_types=1);

/**
 * Admin panel API (/api/admin/*). Every endpoint needs a signed-in user with users.is_admin = 1.
 * Writes go straight to the yani-baza.sql tables; DB triggers keep episodes_count / content_updated_at in sync.
 */

const ANIME_TYPES = ['serial', 'film', 'ona', 'ova', 'special'];
const ANIME_STATUSES = ['ongoing', 'completed', 'upcoming'];
const AUDIO_LANGS = ['sub', 'uzb', 'both'];
const EPISODE_KINDS = ['episode', 'part', 'special', 'ova', 'recap'];
const PROVIDERS = ['telegram', 'r2', 's3', 'direct', 'embed'];

function require_admin(): array {
    $u = require_user();
    if (!has_column('users', 'is_admin') || !(int)($u['is_admin'] ?? 0)) fail('Bu bo‘lim faqat adminlar uchun', 403);
    return $u;
}

/* ---------- small helpers ---------- */

function id_param(string $key = 'id'): int {
    $id = (int)($_GET[$key] ?? body()[$key] ?? 0);
    if ($id <= 0) fail('ID ko‘rsatilmagan', 422);
    return $id;
}

function str_or_null($v, int $max = 255): ?string {
    $v = trim((string)($v ?? ''));
    return $v === '' ? null : mb_substr($v, 0, $max);
}

function int_or_null($v): ?int {
    return ($v === null || $v === '' || !is_numeric($v)) ? null : (int)$v;
}

function bool01($v): int {
    return ($v === true || $v === 1 || $v === '1' || $v === 'true' || $v === 'on') ? 1 : 0;
}

function pick(string $v, array $allowed, string $default): string {
    return in_array($v, $allowed, true) ? $v : $default;
}

/** ISO / "YYYY-MM-DD HH:MM" (any timezone in the string) -> UTC DATETIME; '' -> null */
function utc_datetime($v): ?string {
    $v = trim((string)($v ?? ''));
    if ($v === '') return null;
    $t = strtotime($v);
    if ($t === false) fail('Sana noto‘g‘ri: ' . $v, 422);
    return gmdate('Y-m-d H:i:s', $t);
}

function iso($dt): ?string {
    return $dt ? gmdate('c', strtotime($dt . ' UTC')) : null;
}

function slugify(string $s): string {
    $map = ['o‘' => 'o', 'g‘' => 'g', 'oʻ' => 'o', 'gʻ' => 'g', "o'" => 'o', "g'" => 'g', 'sh' => 'sh', 'ch' => 'ch'];
    $s = mb_strtolower(strtr(trim($s), $map));
    if (function_exists('transliterator_transliterate')) {
        $t = transliterator_transliterate('Any-Latin; Latin-ASCII', $s);
        if ($t !== false) $s = $t;
    }
    $s = preg_replace('/[^a-z0-9]+/', '-', $s);
    return trim(substr($s, 0, 150), '-');
}

function unique_slug(string $table, string $slug, int $exceptId = 0): string {
    $base = $slug !== '' ? $slug : 'item';
    for ($i = 1; ; $i++) {
        $try = $i === 1 ? $base : "$base-$i";
        if (!q_one("SELECT 1 FROM `$table` WHERE slug = ? AND id <> ?", [$try, $exceptId])) return $try;
    }
}

function paginate(): array {
    $page = max(1, (int)($_GET['page'] ?? 1));
    $per = min(100, max(5, (int)($_GET['per'] ?? 25)));
    return [$page, $per, ($page - 1) * $per];
}

function paged_out(array $rows, int $total, int $page, int $per, array $extra = []): never {
    json_out(['items' => $rows, 'total' => $total, 'page' => $page, 'pages' => max(1, (int)ceil($total / $per))] + $extra);
}

/**
 * episodes_count / content_updated_at are kept by the episodes triggers; recounting here as well keeps
 * the catalogue right on hosting where CREATE TRIGGER was refused (error 1419).
 */
function recount_anime(int $animeId): void {
    try {
        q('CALL sp_recount_anime(?, 1)', [$animeId]);
    } catch (PDOException $e) {
        q("UPDATE anime SET episodes_count = (SELECT COUNT(*) FROM episodes WHERE anime_id = ? AND published_at IS NOT NULL AND published_at <= UTC_TIMESTAMP()),
                            content_updated_at = UTC_TIMESTAMP() WHERE id = ?", [$animeId, $animeId]);
    }
}

/* ---------- dashboard ---------- */

function admin_stats(): never {
    require_admin();
    $c = fn(string $sql, array $p = []) => (int)(q_one($sql, $p)['c'] ?? 0);
    $stats = [
        'anime' => $c('SELECT COUNT(*) c FROM anime'),
        'published' => $c('SELECT COUNT(*) c FROM anime WHERE is_published = 1'),
        'episodes' => $c('SELECT COUNT(*) c FROM episodes WHERE published_at IS NOT NULL AND published_at <= UTC_TIMESTAMP()'),
        'scheduled' => $c('SELECT COUNT(*) c FROM episodes WHERE published_at > UTC_TIMESTAMP()'),
        'drafts' => $c('SELECT COUNT(*) c FROM episodes WHERE published_at IS NULL'),
        'noSource' => $c('SELECT COUNT(*) c FROM episodes e WHERE NOT EXISTS (SELECT 1 FROM video_sources v WHERE v.episode_id = e.id AND v.is_active = 1)'),
        'users' => $c('SELECT COUNT(*) c FROM users'),
        'usersWeek' => $c('SELECT COUNT(*) c FROM users WHERE created_at > ?', [now_utc(-7 * 86400)]),
        'views' => $c('SELECT COALESCE(SUM(views), 0) c FROM anime'),
        'premium' => has_table('subscriptions') ? $c("SELECT COUNT(DISTINCT user_id) c FROM subscriptions WHERE status = 'active' AND (expires_at IS NULL OR expires_at > UTC_TIMESTAMP())") : 0,
        'messages' => has_table('contact_messages') ? $c('SELECT COUNT(*) c FROM contact_messages WHERE is_read = 0') : 0,
        'genres' => $c('SELECT COUNT(*) c FROM genres'),
        'studios' => $c('SELECT COUNT(*) c FROM studios'),
    ];
    $top = q_all('SELECT id, slug, title_uz, poster, views, rating, episodes_count FROM anime ORDER BY views DESC LIMIT 6');
    $upcoming = q_all('SELECT e.id, e.number, e.title, e.published_at, a.id AS anime_id, a.title_uz
                         FROM episodes e JOIN anime a ON a.id = e.anime_id
                        WHERE e.published_at > UTC_TIMESTAMP() ORDER BY e.published_at LIMIT 8');
    $users = q_all('SELECT id, display_name, email, created_at FROM users ORDER BY id DESC LIMIT 6');
    $daily = q_all("SELECT DATE(created_at) d, COUNT(*) c FROM users WHERE created_at > ? GROUP BY DATE(created_at)", [now_utc(-14 * 86400)]);
    json_out([
        'stats' => $stats,
        'top' => array_map(fn($a) => ['id' => (int)$a['id'], 'slug' => $a['slug'], 'title' => $a['title_uz'], 'poster' => media_url($a['poster']),
            'views' => (int)$a['views'], 'rating' => $a['rating'] !== null ? (float)$a['rating'] : null, 'episodes' => (int)$a['episodes_count']], $top),
        'upcoming' => array_map(fn($e) => ['id' => (int)$e['id'], 'number' => ep_number($e['number']), 'title' => $e['title'],
            'at' => iso($e['published_at']), 'animeId' => (int)$e['anime_id'], 'anime' => $e['title_uz']], $upcoming),
        'latestUsers' => array_map(fn($u) => ['id' => (int)$u['id'], 'name' => $u['display_name'], 'email' => $u['email'], 'createdAt' => iso($u['created_at'])], $users),
        'signups' => array_map(fn($r) => ['date' => $r['d'], 'count' => (int)$r['c']], $daily),
    ]);
}

/* ---------- anime ---------- */

function admin_anime_row(array $a): array {
    return [
        'id' => (int)$a['id'], 'slug' => $a['slug'], 'title' => $a['title_uz'], 'titleOrig' => $a['title_orig'],
        'titleRomaji' => $a['title_romaji'], 'titleEnglish' => $a['title_english'],
        'synonyms' => $a['synonyms'] ? (json_decode($a['synonyms'], true) ?: []) : [],
        'description' => $a['description'], 'year' => $a['year'] !== null ? (int)$a['year'] : null,
        'type' => $a['type'], 'status' => $a['status'], 'rating' => $a['rating'] !== null ? (float)$a['rating'] : null,
        'poster' => $a['poster'], 'backdrop' => $a['backdrop'], 'posterUrl' => media_url($a['poster']), 'backdropUrl' => media_url($a['backdrop']),
        'trailer' => $a['trailer_url'] ?? null, 'views' => (int)$a['views'],
        'published' => (bool)$a['is_published'], 'adult' => (bool)$a['is_adult'],
        'premium' => (bool)($a['is_premium'] ?? 0), 'featured' => (bool)($a['is_featured'] ?? 0),
        'audio' => $a['audio_lang'], 'episodes' => (int)$a['episodes_count'],
        'franchise' => $a['franchise_key'], 'season' => $a['season_number'] !== null ? (int)$a['season_number'] : null,
        'malId' => $a['mal_id'] !== null ? (int)$a['mal_id'] : null, 'anilistId' => $a['anilist_id'] !== null ? (int)$a['anilist_id'] : null,
        'updatedAt' => iso($a['content_updated_at']), 'createdAt' => iso($a['created_at']),
    ];
}

function admin_anime_list(): never {
    require_admin();
    [$page, $per, $off] = paginate();
    $where = ' WHERE 1=1';
    $p = [];
    if (($s = trim((string)($_GET['q'] ?? ''))) !== '') {
        $where .= ' AND (a.title_uz LIKE ? OR a.title_orig LIKE ? OR a.title_romaji LIKE ? OR a.title_english LIKE ? OR a.slug LIKE ?)';
        array_push($p, ...array_fill(0, 5, '%' . $s . '%'));
    }
    if (in_array($_GET['type'] ?? '', ANIME_TYPES, true)) { $where .= ' AND a.type = ?'; $p[] = $_GET['type']; }
    if (in_array($_GET['status'] ?? '', ANIME_STATUSES, true)) { $where .= ' AND a.status = ?'; $p[] = $_GET['status']; }
    if (($_GET['published'] ?? '') !== '') { $where .= ' AND a.is_published = ?'; $p[] = bool01($_GET['published']); }
    $sort = [
        'updated' => 'a.content_updated_at DESC', 'created' => 'a.id DESC', 'title' => 'a.title_uz', 'views' => 'a.views DESC',
        'rating' => 'a.rating IS NULL, a.rating DESC', 'year' => 'a.year IS NULL, a.year DESC',
    ][$_GET['sort'] ?? ''] ?? 'a.id DESC';
    $total = (int)q_one("SELECT COUNT(*) c FROM anime a $where", $p)['c'];
    $rows = q_all("SELECT a.* FROM anime a $where ORDER BY $sort LIMIT $per OFFSET $off", $p);
    $g = genre_ids_for(array_map(fn($r) => (int)$r['id'], $rows));
    paged_out(array_map(fn($r) => admin_anime_row($r) + ['genreIds' => $g[(int)$r['id']] ?? []], $rows), $total, $page, $per);
}

function admin_anime_get(): never {
    require_admin();
    $a = q_one('SELECT * FROM anime WHERE id = ?', [id_param()]);
    if (!$a) fail('Anime topilmadi', 404);
    $genres = array_map('intval', array_column(q_all('SELECT genre_id FROM anime_genres WHERE anime_id = ?', [$a['id']]), 'genre_id'));
    $studios = array_map('intval', array_column(q_all('SELECT studio_id FROM anime_studios WHERE anime_id = ? ORDER BY is_main DESC, id', [$a['id']]), 'studio_id'));
    json_out(['anime' => admin_anime_row($a) + ['genreIds' => $genres, 'studioIds' => $studios]]);
}

function admin_anime_fields(array $b, int $id = 0): array {
    $title = str_or_null($b['title'] ?? null);
    if (!$title) fail('Nomi (o‘zbekcha) majburiy', 422, ['field' => 'title']);
    $slug = slugify((string)($b['slug'] ?? '') ?: $title);
    $rating = ($b['rating'] ?? '') === '' || $b['rating'] === null ? null : round((float)$b['rating'], 1);
    if ($rating !== null && ($rating < 0 || $rating > 10)) fail('Reyting 0–10 oralig‘ida bo‘lsin', 422, ['field' => 'rating']);
    $year = int_or_null($b['year'] ?? null);
    if ($year !== null && ($year < 1900 || $year > 2100)) fail('Yil noto‘g‘ri', 422, ['field' => 'year']);
    $syn = $b['synonyms'] ?? [];
    if (is_string($syn)) $syn = preg_split('/\s*[,\n]\s*/u', $syn);
    $syn = array_values(array_filter(array_map(fn($x) => mb_substr(trim((string)$x), 0, 200), (array)$syn)));
    $f = [
        'slug' => unique_slug('anime', $slug, $id),
        'title_uz' => $title,
        'title_orig' => str_or_null($b['titleOrig'] ?? null),
        'title_romaji' => str_or_null($b['titleRomaji'] ?? null),
        'title_english' => str_or_null($b['titleEnglish'] ?? null),
        'synonyms' => $syn ? json_encode($syn, JSON_UNESCAPED_UNICODE) : null,
        'description' => str_or_null($b['description'] ?? null, 20000),
        'year' => $year,
        'type' => pick((string)($b['type'] ?? ''), ANIME_TYPES, 'serial'),
        'status' => pick((string)($b['status'] ?? ''), ANIME_STATUSES, 'ongoing'),
        'rating' => $rating,
        'poster' => str_or_null($b['poster'] ?? null),
        'backdrop' => str_or_null($b['backdrop'] ?? null),
        'is_published' => bool01($b['published'] ?? 1),
        'is_adult' => bool01($b['adult'] ?? 0),
        'audio_lang' => pick((string)($b['audio'] ?? ''), AUDIO_LANGS, 'sub'),
        'franchise_key' => ($fk = slugify((string)($b['franchise'] ?? ''))) !== '' ? $fk : null,
        'season_number' => int_or_null($b['season'] ?? null),
        'mal_id' => int_or_null($b['malId'] ?? null),
    ];
    if (has_column('anime', 'trailer_url')) $f['trailer_url'] = str_or_null($b['trailer'] ?? null, 500);
    if (has_column('anime', 'is_premium')) $f['is_premium'] = bool01($b['premium'] ?? 0);
    if (has_column('anime', 'is_featured')) $f['is_featured'] = bool01($b['featured'] ?? 0);
    return $f;
}

function admin_anime_links(int $id, array $b): void {
    if (isset($b['genreIds'])) {
        q('DELETE FROM anime_genres WHERE anime_id = ?', [$id]);
        foreach (array_unique(array_map('intval', (array)$b['genreIds'])) as $g) {
            if ($g > 0) q('INSERT IGNORE INTO anime_genres (anime_id, genre_id) SELECT ?, id FROM genres WHERE id = ?', [$id, $g]);
        }
    }
    if (isset($b['studioIds'])) {
        q('DELETE FROM anime_studios WHERE anime_id = ?', [$id]);
        foreach (array_values(array_unique(array_map('intval', (array)$b['studioIds']))) as $i => $s) {
            if ($s > 0) q('INSERT IGNORE INTO anime_studios (anime_id, studio_id, is_main) SELECT ?, id, ? FROM studios WHERE id = ?', [$id, $i === 0 ? 1 : 0, $s]);
        }
    }
}

function admin_anime_create(): never {
    require_admin();
    $b = body();
    $f = admin_anime_fields($b);
    db()->beginTransaction();
    $cols = array_keys($f);
    q('INSERT INTO anime (`' . implode('`, `', $cols) . '`) VALUES (' . implode(', ', array_fill(0, count($cols), '?')) . ')', array_values($f));
    $id = (int)db()->lastInsertId();
    admin_anime_links($id, $b);
    db()->commit();
    $_GET['id'] = $id;
    admin_anime_get();
}

function admin_anime_update(): never {
    require_admin();
    $id = id_param();
    if (!q_one('SELECT id FROM anime WHERE id = ?', [$id])) fail('Anime topilmadi', 404);
    $b = body();
    $f = admin_anime_fields($b, $id);
    db()->beginTransaction();
    q('UPDATE anime SET ' . implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($f))) . ' WHERE id = ?', [...array_values($f), $id]);
    admin_anime_links($id, $b);
    db()->commit();
    admin_anime_get();
}

/** Quick toggles from the list (published / featured / premium) without sending the whole form. */
function admin_anime_toggle(): never {
    require_admin();
    $id = id_param();
    $field = ['published' => 'is_published', 'featured' => 'is_featured', 'premium' => 'is_premium', 'adult' => 'is_adult'][body()['field'] ?? ''] ?? null;
    if (!$field || !has_column('anime', $field)) fail('Maydon noto‘g‘ri', 422);
    q("UPDATE anime SET `$field` = ? WHERE id = ?", [bool01(body()['value'] ?? 0), $id]);
    $a = q_one('SELECT * FROM anime WHERE id = ?', [$id]);
    if (!$a) fail('Anime topilmadi', 404);
    json_out(['anime' => admin_anime_row($a)]);
}

function admin_anime_delete(): never {
    require_admin();
    $id = id_param();
    // FK cascades remove episodes, sources, links, watchlists, history
    q('DELETE FROM anime WHERE id = ?', [$id]);
    json_out(['ok' => true]);
}

/* ---------- episodes ---------- */

function admin_episode_row(array $e): array {
    $now = time();
    $pub = $e['published_at'] ? strtotime($e['published_at'] . ' UTC') : null;
    return [
        'id' => (int)$e['id'], 'animeId' => (int)$e['anime_id'], 'number' => ep_number($e['number']), 'kind' => $e['kind'],
        'title' => $e['title'], 'description' => $e['description'] ?? null, 'thumbnail' => $e['thumbnail'] ?? null,
        'thumbnailUrl' => media_url($e['thumbnail'] ?? null), 'duration' => $e['duration_sec'] !== null ? (int)$e['duration_sec'] : null,
        'publishedAt' => iso($e['published_at']), 'state' => $pub === null ? 'draft' : ($pub > $now ? 'scheduled' : 'live'),
        'premium' => (bool)($e['is_premium'] ?? 0), 'sources' => (int)($e['sources'] ?? 0), 'subtitles' => (int)($e['subs'] ?? 0),
    ];
}

function admin_episodes(): never {
    require_admin();
    $animeId = id_param('anime_id');
    $a = q_one('SELECT * FROM anime WHERE id = ?', [$animeId]);
    if (!$a) fail('Anime topilmadi', 404);
    $subs = has_table('video_subtitles') ? '(SELECT COUNT(*) FROM video_subtitles s WHERE s.episode_id = e.id)' : '0';
    $rows = q_all("SELECT e.*, (SELECT COUNT(*) FROM video_sources v WHERE v.episode_id = e.id) AS sources, $subs AS subs
                     FROM episodes e WHERE e.anime_id = ? ORDER BY e.number", [$animeId]);
    json_out(['anime' => admin_anime_row($a), 'items' => array_map('admin_episode_row', $rows)]);
}

function admin_episode_fields(array $b): array {
    $num = $b['number'] ?? null;
    if (!is_numeric($num) || (float)$num < 0) fail('Qism raqami noto‘g‘ri', 422, ['field' => 'number']);
    $f = [
        'number' => round((float)$num, 1),
        'kind' => pick((string)($b['kind'] ?? ''), EPISODE_KINDS, 'episode'),
        'title' => str_or_null($b['title'] ?? null),
        'duration_sec' => ($d = int_or_null($b['duration'] ?? null)) !== null && $d > 0 ? $d : null,
        'published_at' => utc_datetime($b['publishedAt'] ?? null),
    ];
    if (has_column('episodes', 'description')) $f['description'] = str_or_null($b['description'] ?? null, 5000);
    if (has_column('episodes', 'thumbnail')) $f['thumbnail'] = str_or_null($b['thumbnail'] ?? null, 500);
    if (has_column('episodes', 'is_premium')) $f['is_premium'] = bool01($b['premium'] ?? 0);
    return $f;
}

function admin_episode_save(): never {
    require_admin();
    $b = body();
    $id = (int)($_GET['id'] ?? 0);
    $f = admin_episode_fields($b);
    if ($id) {
        $e = q_one('SELECT anime_id FROM episodes WHERE id = ?', [$id]);
        if (!$e) fail('Qism topilmadi', 404);
        if (q_one('SELECT 1 FROM episodes WHERE anime_id = ? AND number = ? AND id <> ?', [$e['anime_id'], $f['number'], $id])) fail('Bu raqamli qism allaqachon bor', 409, ['field' => 'number']);
        q('UPDATE episodes SET ' . implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($f))) . ' WHERE id = ?', [...array_values($f), $id]);
        recount_anime((int)$e['anime_id']);
    } else {
        $animeId = (int)($b['animeId'] ?? 0);
        if (!q_one('SELECT 1 FROM anime WHERE id = ?', [$animeId])) fail('Anime topilmadi', 404);
        if (q_one('SELECT 1 FROM episodes WHERE anime_id = ? AND number = ?', [$animeId, $f['number']])) fail('Bu raqamli qism allaqachon bor', 409, ['field' => 'number']);
        $f = ['anime_id' => $animeId] + $f;
        $cols = array_keys($f);
        q('INSERT INTO episodes (`' . implode('`, `', $cols) . '`) VALUES (' . implode(', ', array_fill(0, count($cols), '?')) . ')', array_values($f));
        $id = (int)db()->lastInsertId();
        recount_anime($animeId);
        // optional first video source in the same form
        if (!empty($b['videoUrl'])) {
            admin_insert_source($id, ['url' => $b['videoUrl'], 'provider' => $b['videoProvider'] ?? '', 'audio' => $b['videoAudio'] ?? '', 'quality' => $b['videoQuality'] ?? 'auto']);
        }
    }
    json_out(['episode' => admin_episode_row(q_one('SELECT * FROM episodes WHERE id = ?', [$id]))]);
}

/** Creates episodes from..to in one go, optionally with a video URL template ({n} = number, {nn} = 2-digit number). */
function admin_episodes_bulk(): never {
    require_admin();
    $b = body();
    $animeId = (int)($b['animeId'] ?? 0);
    if (!q_one('SELECT 1 FROM anime WHERE id = ?', [$animeId])) fail('Anime topilmadi', 404);
    $from = (int)($b['from'] ?? 1);
    $to = (int)($b['to'] ?? 0);
    if ($from < 0 || $to < $from || $to - $from > 500) fail('Oraliq noto‘g‘ri (ko‘pi bilan 500 ta)', 422);
    $start = utc_datetime($b['publishedAt'] ?? null);
    $everyDays = max(0, (int)($b['everyDays'] ?? 0));
    $dur = int_or_null($b['duration'] ?? null);
    $tpl = trim((string)($b['urlTemplate'] ?? ''));
    $made = 0;
    db()->beginTransaction();
    for ($n = $from; $n <= $to; $n++) {
        if (q_one('SELECT 1 FROM episodes WHERE anime_id = ? AND number = ?', [$animeId, $n])) continue;
        $pub = $start ? gmdate('Y-m-d H:i:s', strtotime($start . ' UTC') + ($n - $from) * $everyDays * 86400) : null;
        q('INSERT INTO episodes (anime_id, number, title, duration_sec, published_at) VALUES (?, ?, ?, ?, ?)',
            [$animeId, $n, "$n-qism", $dur && $dur > 0 ? $dur : null, $pub]);
        $eid = (int)db()->lastInsertId();
        if ($tpl !== '') {
            admin_insert_source($eid, ['url' => strtr($tpl, ['{n}' => (string)$n, '{nn}' => str_pad((string)$n, 2, '0', STR_PAD_LEFT), '{nnn}' => str_pad((string)$n, 3, '0', STR_PAD_LEFT)]),
                'provider' => $b['provider'] ?? '', 'audio' => $b['audio'] ?? '', 'quality' => $b['quality'] ?? 'auto']);
        }
        $made++;
    }
    db()->commit();
    recount_anime($animeId);
    json_out(['created' => $made]);
}

function admin_episode_delete(): never {
    require_admin();
    $e = q_one('SELECT anime_id FROM episodes WHERE id = ?', [id_param()]);
    if (!$e) fail('Qism topilmadi', 404);
    q('DELETE FROM episodes WHERE id = ?', [id_param()]);
    recount_anime((int)$e['anime_id']);
    json_out(['ok' => true]);
}

/* ---------- video sources & subtitles ---------- */

function guess_provider(string $url): string {
    if (preg_match('#^https://api\.telegram\.org/#i', $url)) return 'telegram';
    if (preg_match('#(youtube\.com|youtu\.be|/embed/|player\.|ok\.ru|vk\.com/video_ext)#i', $url) && !preg_match('#\.(m3u8|mp4|webm)(\?|$)#i', $url)) return 'embed';
    if (preg_match('#r2\.(dev|cloudflarestorage\.com)#i', $url)) return 'r2';
    if (preg_match('#amazonaws\.com#i', $url)) return 's3';
    return 'direct';
}

function admin_source_fields(array $b): array {
    $url = trim((string)($b['url'] ?? ''));
    if ($url === '' || mb_strlen($url) > 1000) fail('Video havolasi kiritilmagan', 422, ['field' => 'url']);
    if (!preg_match('#^(https?://|/|uploads/)#i', $url)) fail('Havola http(s):// bilan boshlanishi kerak', 422, ['field' => 'url']);
    $quality = preg_replace('/[^a-z0-9]/i', '', (string)($b['quality'] ?? 'auto')) ?: 'auto';
    return [
        'provider' => pick((string)($b['provider'] ?? ''), PROVIDERS, guess_provider($url)),
        'audio_lang' => pick((string)($b['audio'] ?? ''), AUDIO_LANGS, 'uzb'),
        'url' => $url,
        'quality' => substr($quality, 0, 10),
        'height' => ($h = int_or_null($b['height'] ?? null)) ?? (preg_match('/^(\d{3,4})p$/', $quality, $m) ? (int)$m[1] : null),
        'mime_type' => str_or_null($b['mime'] ?? null, 60),
        'is_active' => bool01($b['active'] ?? 1),
        'sort_order' => max(0, (int)($b['sort'] ?? 0)),
    ];
}

function admin_insert_source(int $episodeId, array $b): int {
    $f = admin_source_fields($b);
    $f = ['episode_id' => $episodeId] + $f;
    $cols = array_keys($f);
    try {
        q('INSERT INTO video_sources (`' . implode('`, `', $cols) . '`) VALUES (' . implode(', ', array_fill(0, count($cols), '?')) . ')', array_values($f));
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') fail('Bu qismda shu sifat va ovoz uchun manba allaqachon bor', 409);
        throw $e;
    }
    return (int)db()->lastInsertId();
}

function admin_source_row(array $s): array {
    return ['id' => (int)$s['id'], 'episodeId' => (int)$s['episode_id'], 'provider' => $s['provider'], 'audio' => $s['audio_lang'], 'url' => $s['url'],
        'quality' => $s['quality'], 'height' => $s['height'] !== null ? (int)$s['height'] : null, 'mime' => $s['mime_type'],
        'active' => (bool)$s['is_active'], 'sort' => (int)$s['sort_order']];
}

function admin_sources(): never {
    require_admin();
    $eid = id_param('episode_id');
    $e = q_one('SELECT e.*, a.title_uz FROM episodes e JOIN anime a ON a.id = e.anime_id WHERE e.id = ?', [$eid]);
    if (!$e) fail('Qism topilmadi', 404);
    $subs = has_table('video_subtitles') ? q_all('SELECT * FROM video_subtitles WHERE episode_id = ? ORDER BY sort_order, id', [$eid]) : [];
    json_out([
        'episode' => admin_episode_row($e) + ['anime' => $e['title_uz']],
        'sources' => array_map('admin_source_row', q_all('SELECT * FROM video_sources WHERE episode_id = ? ORDER BY sort_order, height DESC, id', [$eid])),
        'subtitles' => array_map(fn($s) => ['id' => (int)$s['id'], 'lang' => $s['lang'], 'label' => $s['label'], 'url' => $s['url'],
            'default' => (bool)$s['is_default']], $subs),
        'subtitlesEnabled' => has_table('video_subtitles'),
    ]);
}

function admin_source_save(): never {
    require_admin();
    $b = body();
    $id = (int)($_GET['id'] ?? 0);
    if ($id) {
        $f = admin_source_fields($b);
        try {
            q('UPDATE video_sources SET ' . implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($f))) . ' WHERE id = ?', [...array_values($f), $id]);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') fail('Bu qismda shu sifat va ovoz uchun manba allaqachon bor', 409);
            throw $e;
        }
    } else {
        $eid = (int)($b['episodeId'] ?? 0);
        if (!q_one('SELECT 1 FROM episodes WHERE id = ?', [$eid])) fail('Qism topilmadi', 404);
        $id = admin_insert_source($eid, $b);
    }
    json_out(['source' => admin_source_row(q_one('SELECT * FROM video_sources WHERE id = ?', [$id]))]);
}

function admin_source_delete(): never {
    require_admin();
    q('DELETE FROM video_sources WHERE id = ?', [id_param()]);
    json_out(['ok' => true]);
}

function admin_subtitle_save(): never {
    require_admin();
    if (!has_table('video_subtitles')) fail('Avval yani-baza-qoshimcha.sql ni import qiling', 503);
    $b = body();
    $eid = (int)($b['episodeId'] ?? 0);
    if (!q_one('SELECT 1 FROM episodes WHERE id = ?', [$eid])) fail('Qism topilmadi', 404);
    $url = trim((string)($b['url'] ?? ''));
    if ($url === '') fail('Subtitr havolasi kiritilmagan', 422, ['field' => 'url']);
    $lang = substr(preg_replace('/[^a-z-]/', '', strtolower((string)($b['lang'] ?? 'uz'))) ?: 'uz', 0, 10);
    $def = bool01($b['default'] ?? 0);
    if ($def) q('UPDATE video_subtitles SET is_default = 0 WHERE episode_id = ?', [$eid]);
    q('INSERT INTO video_subtitles (episode_id, lang, label, url, is_default) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE label = VALUES(label), url = VALUES(url), is_default = VALUES(is_default)',
        [$eid, $lang, mb_substr(trim((string)($b['label'] ?? '')) ?: strtoupper($lang), 0, 40), mb_substr($url, 0, 1000), $def]);
    json_out(['ok' => true]);
}

function admin_subtitle_delete(): never {
    require_admin();
    if (has_table('video_subtitles')) q('DELETE FROM video_subtitles WHERE id = ?', [id_param()]);
    json_out(['ok' => true]);
}

/* ---------- genres & studios ---------- */

function admin_genres(): never {
    require_admin();
    $rows = q_all('SELECT g.*, (SELECT COUNT(*) FROM anime_genres ag WHERE ag.genre_id = g.id) cnt FROM genres g ORDER BY COALESCE(g.name_uz, g.name)');
    json_out(['items' => array_map(fn($g) => ['id' => (int)$g['id'], 'slug' => $g['slug'], 'name' => $g['name'], 'nameUz' => $g['name_uz'], 'count' => (int)$g['cnt']], $rows)]);
}

function admin_genre_save(): never {
    require_admin();
    $b = body();
    $id = (int)($_GET['id'] ?? 0);
    $nameUz = str_or_null($b['nameUz'] ?? null, 100);
    $name = str_or_null($b['name'] ?? null, 100) ?? $nameUz;
    if (!$name) fail('Janr nomi kiritilmagan', 422, ['field' => 'name']);
    $slug = unique_slug('genres', slugify((string)($b['slug'] ?? '') ?: $name), $id);
    if ($id) q('UPDATE genres SET slug = ?, name = ?, name_uz = ? WHERE id = ?', [$slug, $name, $nameUz, $id]);
    else q('INSERT INTO genres (slug, name, name_uz) VALUES (?, ?, ?)', [$slug, $name, $nameUz]);
    json_out(['ok' => true]);
}

function admin_genre_delete(): never {
    require_admin();
    q('DELETE FROM genres WHERE id = ?', [id_param()]);
    json_out(['ok' => true]);
}

function admin_studios(): never {
    require_admin();
    $rows = q_all('SELECT s.*, (SELECT COUNT(*) FROM anime_studios x WHERE x.studio_id = s.id) cnt FROM studios s ORDER BY s.name');
    json_out(['items' => array_map(fn($s) => ['id' => (int)$s['id'], 'slug' => $s['slug'], 'name' => $s['name'], 'site' => $s['site_url'], 'count' => (int)$s['cnt']], $rows)]);
}

function admin_studio_save(): never {
    require_admin();
    $b = body();
    $id = (int)($_GET['id'] ?? 0);
    $name = str_or_null($b['name'] ?? null);
    if (!$name) fail('Studiya nomi kiritilmagan', 422, ['field' => 'name']);
    $slug = unique_slug('studios', slugify((string)($b['slug'] ?? '') ?: $name), $id);
    $site = str_or_null($b['site'] ?? null, 500);
    if ($id) {
        q('UPDATE studios SET slug = ?, name = ?, site_url = ? WHERE id = ?', [$slug, $name, $site, $id]);
    } else {
        // studios.anilist_id is NOT NULL + UNIQUE: studios added by hand get ids above AniList's range
        $next = max(3000000000, (int)(q_one('SELECT MAX(anilist_id) m FROM studios')['m'] ?? 0) + 1);
        q('INSERT INTO studios (anilist_id, slug, name, is_animation_studio, site_url) VALUES (?, ?, ?, 1, ?)', [$next, $slug, $name, $site]);
    }
    json_out(['ok' => true]);
}

function admin_studio_delete(): never {
    require_admin();
    q('DELETE FROM studios WHERE id = ?', [id_param()]);
    json_out(['ok' => true]);
}

/* ---------- users ---------- */

function admin_users(): never {
    require_admin();
    [$page, $per, $off] = paginate();
    $where = ' WHERE 1=1';
    $p = [];
    if (($s = trim((string)($_GET['q'] ?? ''))) !== '') {
        $where .= ' AND (u.display_name LIKE ? OR u.email LIKE ? OR u.telegram_username LIKE ? OR u.id = ?)';
        array_push($p, "%$s%", "%$s%", "%$s%", ctype_digit($s) ? (int)$s : 0);
    }
    $filter = $_GET['filter'] ?? '';
    if ($filter === 'admin') $where .= ' AND u.is_admin = 1';
    if ($filter === 'blocked') $where .= ' AND u.is_active = 0';
    $prem = has_table('subscriptions')
        ? "(SELECT MAX(COALESCE(s.expires_at, '2100-01-01')) FROM subscriptions s WHERE s.user_id = u.id AND s.status = 'active' AND (s.expires_at IS NULL OR s.expires_at > UTC_TIMESTAMP()))"
        : 'NULL';
    if ($filter === 'premium') $where .= " AND $prem IS NOT NULL";
    $total = (int)q_one("SELECT COUNT(*) c FROM users u $where", $p)['c'];
    $rows = q_all("SELECT u.id, u.display_name, u.email, u.telegram_username, u.is_active, u.is_admin, u.created_at, u.last_login_at,
                          $prem AS premium_until,
                          (SELECT COUNT(*) FROM watch_history h WHERE h.user_id = u.id) AS watched
                     FROM users u $where ORDER BY u.id DESC LIMIT $per OFFSET $off", $p);
    paged_out(array_map(fn($u) => [
        'id' => (int)$u['id'], 'name' => $u['display_name'], 'email' => $u['email'], 'telegram' => $u['telegram_username'],
        'active' => (bool)$u['is_active'], 'admin' => (bool)$u['is_admin'], 'createdAt' => iso($u['created_at']),
        'lastLogin' => iso($u['last_login_at']), 'premiumUntil' => iso($u['premium_until']), 'watched' => (int)$u['watched'],
    ], $rows), $total, $page, $per);
}

function admin_user_update(): never {
    $me = require_admin();
    $id = id_param();
    $b = body();
    $u = q_one('SELECT * FROM users WHERE id = ?', [$id]);
    if (!$u) fail('Foydalanuvchi topilmadi', 404);
    if ($id === (int)$me['id'] && ((isset($b['admin']) && !bool01($b['admin'])) || (isset($b['active']) && !bool01($b['active'])))) {
        fail('O‘zingizni bloklay yoki adminlikdan chiqara olmaysiz', 422);
    }
    if (isset($b['active'])) {
        q('UPDATE users SET is_active = ? WHERE id = ?', [bool01($b['active']), $id]);
        if (!bool01($b['active'])) q('UPDATE user_sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND revoked_at IS NULL', [$id]);
    }
    if (isset($b['admin'])) q('UPDATE users SET is_admin = ? WHERE id = ?', [bool01($b['admin']), $id]);
    if (isset($b['name'])) q('UPDATE users SET display_name = ? WHERE id = ?', [valid_name((string)$b['name']), $id]);
    if (isset($b['unlock'])) q('UPDATE users SET failed_login_count = 0, locked_until = NULL WHERE id = ?', [$id]);
    json_out(['ok' => true]);
}

/** Grants (days > 0) or revokes (days = 0) Premium by hand. */
function admin_user_premium(): never {
    require_admin();
    if (!has_table('subscriptions')) fail('Avval yani-baza-qoshimcha.sql ni import qiling', 503);
    $id = id_param();
    $days = (int)(body()['days'] ?? 30);
    if (!q_one('SELECT 1 FROM users WHERE id = ?', [$id])) fail('Foydalanuvchi topilmadi', 404);
    if ($days <= 0) {
        q("UPDATE subscriptions SET status = 'cancelled' WHERE user_id = ? AND status = 'active'", [$id]);
    } else {
        $cur = q_one("SELECT MAX(expires_at) m FROM subscriptions WHERE user_id = ? AND status = 'active' AND expires_at > UTC_TIMESTAMP()", [$id])['m'] ?? null;
        $from = $cur ? strtotime($cur . ' UTC') : time();
        q("INSERT INTO subscriptions (user_id, plan, status, amount, provider, starts_at, expires_at) VALUES (?, ?, 'active', 0, 'manual', UTC_TIMESTAMP(), ?)",
            [$id, $days >= 365 ? 'yearly' : 'monthly', gmdate('Y-m-d H:i:s', $from + $days * 86400)]);
    }
    json_out(['premium' => user_premium($id)]);
}

/* ---------- contact messages ---------- */

function admin_messages(): never {
    require_admin();
    if (!has_table('contact_messages')) json_out(['items' => [], 'total' => 0, 'page' => 1, 'pages' => 1]);
    [$page, $per, $off] = paginate();
    $where = ($_GET['filter'] ?? '') === 'unread' ? ' WHERE is_read = 0' : '';
    $total = (int)q_one("SELECT COUNT(*) c FROM contact_messages $where")['c'];
    $rows = q_all("SELECT * FROM contact_messages $where ORDER BY id DESC LIMIT $per OFFSET $off");
    paged_out(array_map(fn($m) => ['id' => (int)$m['id'], 'userId' => $m['user_id'] ? (int)$m['user_id'] : null, 'name' => $m['name'], 'email' => $m['email'],
        'topic' => $m['topic'], 'message' => $m['message'], 'read' => (bool)$m['is_read'], 'createdAt' => iso($m['created_at'])], $rows), $total, $page, $per);
}

function admin_message_update(): never {
    require_admin();
    q('UPDATE contact_messages SET is_read = ? WHERE id = ?', [bool01(body()['read'] ?? 1), id_param()]);
    json_out(['ok' => true]);
}

function admin_message_delete(): never {
    require_admin();
    q('DELETE FROM contact_messages WHERE id = ?', [id_param()]);
    json_out(['ok' => true]);
}

/* ---------- uploads ---------- */

/** Stores an image (poster/backdrop/thumb) or a .vtt subtitle in /uploads and returns its stored path. */
function admin_upload(): never {
    require_admin();
    $kind = (string)($_POST['kind'] ?? 'posters');
    if (!in_array($kind, ['posters', 'backdrops', 'thumbs', 'subtitles', 'avatars'], true)) fail('Fayl turi noto‘g‘ri', 422);
    $f = $_FILES['file'] ?? null;
    if (!$f || ($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        $code = $f['error'] ?? UPLOAD_ERR_NO_FILE;
        fail(in_array($code, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) ? 'Fayl juda katta' : 'Fayl yuklanmadi', 422);
    }
    $max = $kind === 'subtitles' ? 2 * 1024 * 1024 : 8 * 1024 * 1024;
    if ($f['size'] > $max) fail('Fayl juda katta (ko‘pi bilan ' . ($max >> 20) . ' MB)', 422);

    if ($kind === 'subtitles') {
        $head = (string)file_get_contents($f['tmp_name'], false, null, 0, 16);
        if (!str_starts_with(ltrim($head, "\xEF\xBB\xBF"), 'WEBVTT')) fail('Subtitr .vtt (WebVTT) formatida bo‘lishi kerak', 422);
        $ext = 'vtt';
    } else {
        $info = @getimagesize($f['tmp_name']);
        $ext = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'][$info['mime'] ?? ''] ?? null;
        if (!$ext) fail('Faqat JPG, PNG, WEBP yoki GIF rasm yuklash mumkin', 422);
    }
    $dir = UPLOAD_DIR . '/' . $kind;
    if (!is_dir($dir) && !@mkdir($dir, 0755, true)) fail('uploads papkasiga yozib bo‘lmadi (ruxsatlarni tekshiring)', 500);
    $name = gmdate('Ymd') . '-' . bin2hex(random_bytes(6)) . '.' . $ext;
    if (!move_uploaded_file($f['tmp_name'], "$dir/$name")) fail('Faylni saqlab bo‘lmadi', 500);
    @chmod("$dir/$name", 0644);
    $path = "uploads/$kind/$name";
    json_out(['path' => $path, 'url' => media_url($path)], 201);
}
