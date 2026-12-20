<?php
declare(strict_types=1);

/**
 * Catalogue read API over the `anime` / `episodes` / `genres` tables.
 * Every item is returned in the shape the React app already uses:
 *   { id, type: 'movie'|'tv', title, poster, backdrop, rating, year, genreIds, ... }
 * `type` is 'movie' for anime.type = 'film', otherwise 'tv' (serial, ona, ova, special).
 */

const PAGE_SIZE = 24;
const TYPE_LABELS = ['serial' => 'Serial', 'film' => 'Film', 'ona' => 'ONA', 'ova' => 'OVA', 'special' => 'Maxsus'];
const STATUS_LABELS = ['ongoing' => 'Davom etmoqda', 'completed' => 'Tugallangan', 'upcoming' => 'Tez kunda'];
const AUDIO_LABELS = ['sub' => 'Subtitr', 'uzb' => 'O‘zbekcha ovoz', 'both' => 'Ovoz + subtitr'];

/** Turns a stored image path into an absolute URL the browser can load. */
function media_url(?string $path): ?string {
    $path = trim((string)$path);
    if ($path === '') return null;
    if (preg_match('#^(https?:)?//#i', $path) || str_starts_with($path, 'data:')) return $path;
    $base = rtrim(env('MEDIA_BASE_URL'), '/');
    // MEDIA_BASE_URL=/ : root-relative links ("/uploads/x.jpg"), served through the frontend's /uploads rewrite
    if (env('MEDIA_BASE_URL') === '/') return '/' . ltrim($path, '/');
    if ($base === '') {
        $https = ($_SERVER['HTTPS'] ?? '') === 'on' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
        $host = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? 'localhost';
        $base = ($https ? 'https' : 'http') . '://' . $host;
    }
    return $base . '/' . ltrim($path, '/');
}

/** 12.0 -> 12, 12.5 -> 12.5 */
function ep_number($n): float|int {
    $f = (float)$n;
    return floor($f) == $f ? (int)$f : $f;
}

function youtube_key(?string $v): ?string {
    $v = trim((string)$v);
    if ($v === '') return null;
    if (preg_match('/^[A-Za-z0-9_-]{11}$/', $v)) return $v;
    if (preg_match('#(?:youtu\.be/|v=|/embed/|/shorts/)([A-Za-z0-9_-]{11})#', $v, $m)) return $m[1];
    return null;
}

function adult_sql(string $alias = 'a'): string {
    return env('SHOW_ADULT') === '1' ? '' : " AND $alias.is_adult = 0";
}

/** Columns needed to build a card. Optional columns from yani-baza-qoshimcha.sql are read only if present. */
function card_columns(string $a = 'a'): string {
    $cols = "$a.id, $a.slug, $a.title_uz, $a.title_orig, $a.title_romaji, $a.title_english, $a.description, $a.year,
             $a.type, $a.status, $a.rating, $a.poster, $a.backdrop, $a.views, $a.audio_lang, $a.episodes_count,
             $a.season_number, $a.franchise_key, $a.content_updated_at, $a.created_at";
    $cols .= has_column('anime', 'is_premium') ? ", $a.is_premium" : ', 0 AS is_premium';
    $cols .= has_column('anime', 'trailer_url') ? ", $a.trailer_url" : ', NULL AS trailer_url';
    return $cols;
}

/** genre ids for many anime in one query */
function genre_ids_for(array $ids): array {
    if (!$ids) return [];
    $in = implode(',', array_fill(0, count($ids), '?'));
    $out = [];
    foreach (q_all("SELECT anime_id, genre_id FROM anime_genres WHERE anime_id IN ($in) ORDER BY genre_id", array_values($ids)) as $r) {
        $out[(int)$r['anime_id']][] = (int)$r['genre_id'];
    }
    return $out;
}

function card(array $a, array $genreIds = []): array {
    $year = $a['year'] ? (int)$a['year'] : null;
    return [
        'id' => (int)$a['id'],
        'type' => $a['type'] === 'film' ? 'movie' : 'tv',
        'kind' => $a['type'],
        'kindLabel' => TYPE_LABELS[$a['type']] ?? 'Serial',
        'slug' => $a['slug'],
        'title' => $a['title_uz'],
        'originalTitle' => $a['title_orig'] ?: ($a['title_romaji'] ?: ($a['title_english'] ?: '')),
        'overview' => trim(strip_tags((string)$a['description'])),
        'poster' => media_url($a['poster']),
        'backdrop' => media_url($a['backdrop']) ?: media_url($a['poster']),
        'rating' => $a['rating'] !== null ? round((float)$a['rating'], 1) : 0,
        'votes' => 0,
        'date' => $year ? "$year-01-01" : '',
        'year' => $year,
        'genreIds' => $genreIds,
        'originalLanguage' => 'ja',
        'countries' => [],
        'popularity' => (int)$a['views'],
        'views' => (int)$a['views'],
        'anime' => true,
        'status' => $a['status'],
        'statusLabel' => STATUS_LABELS[$a['status']] ?? '',
        'audio' => $a['audio_lang'],
        'audioLabel' => AUDIO_LABELS[$a['audio_lang']] ?? '',
        'episodes' => (int)$a['episodes_count'],
        'premium' => (bool)($a['is_premium'] ?? false),
        'updatedAt' => $a['content_updated_at'] ? gmdate('c', strtotime($a['content_updated_at'] . ' UTC')) : null,
    ];
}

function cards(array $rows): array {
    $g = genre_ids_for(array_map(fn($r) => (int)$r['id'], $rows));
    return array_map(fn($r) => card($r, $g[(int)$r['id']] ?? []), $rows);
}

function list_query(string $where, array $params, string $order, int $limit, int $offset = 0): array {
    $sql = 'SELECT ' . card_columns() . " FROM anime a WHERE a.is_published = 1" . adult_sql() . " $where ORDER BY $order LIMIT $limit OFFSET $offset";
    return cards(q_all($sql, $params));
}

/** Finds a published anime by numeric id or slug (old slugs follow slug_redirects). */
function find_anime(string $idOrSlug): ?array {
    $cols = card_columns();
    if (ctype_digit($idOrSlug)) return q_one("SELECT $cols FROM anime a WHERE a.id = ? AND a.is_published = 1", [(int)$idOrSlug]);
    $a = q_one("SELECT $cols FROM anime a WHERE a.slug = ? AND a.is_published = 1", [$idOrSlug]);
    if ($a) return $a;
    $r = q_one("SELECT anime_id FROM slug_redirects WHERE entity_type = 'anime' AND old_slug = ?", [$idOrSlug]);
    return $r ? q_one("SELECT $cols FROM anime a WHERE a.id = ? AND a.is_published = 1", [(int)$r['anime_id']]) : null;
}

/**
 * Seasons of a franchise: each anime row is one season (yani-baza.sql rule).
 * Returns [['number' => int, 'anime' => row], ...] in watching order.
 */
function franchise_seasons(array $a): array {
    $rows = [$a];
    if ($a['franchise_key']) {
        $rows = q_all('SELECT ' . card_columns() . ' FROM anime a WHERE a.franchise_key = ? AND a.is_published = 1
                        ORDER BY a.season_number IS NULL, a.season_number, a.year, a.id', [$a['franchise_key']]);
    }
    $nums = array_map(fn($r) => $r['season_number'] !== null ? (int)$r['season_number'] : null, $rows);
    $unique = !in_array(null, $nums, true) && count(array_unique($nums)) === count($nums) && min($nums) > 0;
    $out = [];
    foreach ($rows as $i => $r) $out[] = ['number' => $unique ? $nums[$i] : $i + 1, 'anime' => $r];
    return $out;
}

/** The anime row that holds season $season of $a's franchise (falls back to $a itself). */
function season_anime(array $a, int $season): array {
    foreach (franchise_seasons($a) as $s) if ($s['number'] === $season) return $s['anime'];
    return $a;
}

function own_season_number(array $a): int {
    foreach (franchise_seasons($a) as $s) if ((int)$s['anime']['id'] === (int)$a['id']) return $s['number'];
    return 1;
}

/**
 * Stand-in for the ev_recount_scheduled / cleanup EVENTs, which shared hosting often refuses:
 * at most every 5 minutes, anime whose scheduled episodes have come out since the last run are recounted.
 */
function maybe_housekeeping(): void {
    $file = STORAGE_DIR . '/housekeeping.ts';
    $last = is_file($file) ? (int)@file_get_contents($file) : 0;
    if ($last > time() - 300) return;
    if (@file_put_contents($file, (string)time(), LOCK_EX) === false) return;
    try {
        $since = gmdate('Y-m-d H:i:s', $last ?: time() - 86400);
        foreach (q_all('SELECT DISTINCT anime_id FROM episodes WHERE published_at > ? AND published_at <= UTC_TIMESTAMP()', [$since]) as $r) {
            q("UPDATE anime SET episodes_count = (SELECT COUNT(*) FROM episodes WHERE anime_id = ? AND published_at IS NOT NULL AND published_at <= UTC_TIMESTAMP()),
                                content_updated_at = UTC_TIMESTAMP() WHERE id = ?", [$r['anime_id'], $r['anime_id']]);
        }
        q('DELETE FROM login_attempts WHERE created_at < ?', [now_utc(-86400)]);
        q('DELETE FROM user_sessions WHERE expires_at < ? OR (revoked_at IS NOT NULL AND revoked_at < ?)', [now_utc(), now_utc(-30 * 86400)]);
    } catch (Throwable $e) {
        error_log('[kinora] housekeeping: ' . $e->getMessage());
    }
}

/* ------------------------------------------------------------------ */
/* Endpoints                                                            */
/* ------------------------------------------------------------------ */

function catalog_genres(): never {
    $rows = q_all('SELECT g.id, g.slug, COALESCE(g.name_uz, g.name) AS name,
                          (SELECT COUNT(*) FROM anime_genres ag JOIN anime a ON a.id = ag.anime_id AND a.is_published = 1 WHERE ag.genre_id = g.id) AS cnt
                     FROM genres g ORDER BY cnt DESC, name');
    json_out(['genres' => array_map(fn($g) => ['id' => (int)$g['id'], 'slug' => $g['slug'], 'name' => $g['name'], 'count' => (int)$g['cnt']], $rows)]);
}

function catalog_section(): never {
    $key = (string)($_GET['key'] ?? '');
    $film = "AND a.type = 'film'";
    $series = "AND a.type <> 'film'";
    $featuredOrder = has_column('anime', 'is_featured') ? 'a.is_featured DESC, a.views DESC' : 'a.views DESC';
    $map = [
        'featured' => ['', $featuredOrder],
        'trending' => ['', 'a.content_updated_at DESC, a.views DESC'],
        'latest' => ['', 'a.created_at DESC'],
        'updated' => ['', 'a.content_updated_at DESC'],
        'popular' => ['', 'a.views DESC'],
        'anime' => ['', 'a.views DESC'],
        'topRated' => ['AND a.rating IS NOT NULL', 'a.rating DESC, a.views DESC'],
        'trendingMovies' => [$film, 'a.content_updated_at DESC'],
        'popularMovies' => [$film, 'a.views DESC'],
        'tv' => [$series, 'a.views DESC'],
        'topTv' => ["$series AND a.rating IS NOT NULL", 'a.rating DESC'],
        'ongoing' => ["AND a.status = 'ongoing'", 'a.content_updated_at DESC'],
    ];
    if (!isset($map[$key])) fail('Bo‘lim topilmadi', 404);
    maybe_housekeeping();
    [$where, $order] = $map[$key];
    $limit = min(40, max(1, (int)($_GET['limit'] ?? 20)));
    header('Cache-Control: public, max-age=60');
    json_out(['results' => list_query($where, [], $order, $limit)]);
}

function catalog_discover(): never {
    $kind = (string)($_GET['kind'] ?? 'anime');
    $where = '';
    $params = [];
    if ($kind === 'movie') $where .= " AND a.type = 'film'";
    elseif ($kind === 'tv') $where .= " AND a.type <> 'film'";
    if (!empty($_GET['type']) && isset(TYPE_LABELS[$_GET['type']])) { $where .= ' AND a.type = ?'; $params[] = $_GET['type']; }
    if (!empty($_GET['status']) && isset(STATUS_LABELS[$_GET['status']])) { $where .= ' AND a.status = ?'; $params[] = $_GET['status']; }
    if (!empty($_GET['audio']) && in_array($_GET['audio'], ['sub', 'uzb'], true)) { $where .= " AND a.audio_lang IN (?, 'both')"; $params[] = $_GET['audio']; }
    $genre = (string)($_GET['genre'] ?? '');
    if ($genre !== '') {
        $where .= ' AND EXISTS (SELECT 1 FROM anime_genres ag JOIN genres g ON g.id = ag.genre_id WHERE ag.anime_id = a.id AND (g.id = ? OR g.slug = ?))';
        $params[] = ctype_digit($genre) ? (int)$genre : 0;
        $params[] = $genre;
    }
    $year = (string)($_GET['year'] ?? '');
    if (preg_match('/^(\d{4})s$/', $year, $m)) { $where .= ' AND a.year BETWEEN ? AND ?'; $params[] = (int)$m[1]; $params[] = (int)$m[1] + 9; }
    elseif (preg_match('/^\d{4}$/', $year)) { $where .= ' AND a.year = ?'; $params[] = (int)$year; }

    $order = match ((string)($_GET['sort'] ?? 'popular')) {
        'rating' => 'a.rating IS NULL, a.rating DESC, a.views DESC',
        'new' => 'a.created_at DESC',
        'trending' => 'a.content_updated_at DESC',
        'year' => 'a.year IS NULL, a.year DESC, a.id DESC',
        'title' => 'a.title_uz ASC',
        default => 'a.views DESC, a.id DESC',
    };
    $page = max(1, (int)($_GET['page'] ?? 1));
    $total = (int)q_one('SELECT COUNT(*) AS c FROM anime a WHERE a.is_published = 1' . adult_sql() . " $where", $params)['c'];
    json_out([
        'results' => list_query($where, $params, $order, PAGE_SIZE, ($page - 1) * PAGE_SIZE),
        'page' => $page,
        'total' => $total,
        'totalPages' => max(1, (int)ceil($total / PAGE_SIZE)),
    ]);
}

function catalog_details(): never {
    $a = find_anime((string)($_GET['id'] ?? ''));
    if (!$a) fail('Topilmadi', 404);
    $id = (int)$a['id'];
    $base = card($a, genre_ids_for([$id])[$id] ?? []);

    $genres = q_all('SELECT g.id, g.slug, COALESCE(g.name_uz, g.name) AS name FROM anime_genres ag JOIN genres g ON g.id = ag.genre_id WHERE ag.anime_id = ? ORDER BY g.id', [$id]);
    $studios = q_all('SELECT s.id, s.slug, s.name, ans.is_main FROM anime_studios ans JOIN studios s ON s.id = ans.studio_id WHERE ans.anime_id = ? ORDER BY ans.is_main DESC, s.name', [$id]);
    $chars = q_all('SELECT c.id, c.name, c.name_native, c.image_local, c.image_url, c.voice_actors, ac.role
                      FROM anime_characters ac JOIN characters c ON c.id = ac.character_id
                     WHERE ac.anime_id = ? ORDER BY ac.sort_order, FIELD(ac.role, "main", "supporting", "background") LIMIT 24', [$id]);
    $staff = q_all('SELECT st.id, st.name_full, st.image_large, st.image_local, ast.role
                      FROM anime_staff ast JOIN staff st ON st.id = ast.staff_id WHERE ast.anime_id = ? ORDER BY ast.sort_order LIMIT 12', [$id]);
    $runtime = q_one('SELECT ROUND(AVG(duration_sec) / 60) AS m FROM episodes WHERE anime_id = ? AND duration_sec > 0', [$id])['m'] ?? null;
    $seo = q_one('SELECT seo_title, meta_description, og_image, is_indexable FROM seo_meta WHERE anime_id = ?', [$id]);

    $seasons = [];
    foreach (franchise_seasons($a) as $s) {
        $sa = $s['anime'];
        $seasons[] = [
            'number' => $s['number'],
            'name' => $sa['title_uz'],
            'animeId' => (int)$sa['id'],
            'episodeCount' => (int)$sa['episodes_count'],
            'poster' => media_url($sa['poster']),
            'airDate' => $sa['year'] ? $sa['year'] . '-01-01' : null,
        ];
    }
    // a season with no released episodes yet still appears, but at least one entry must exist
    if (!$seasons) $seasons[] = ['number' => 1, 'name' => $a['title_uz'], 'animeId' => $id, 'episodeCount' => (int)$a['episodes_count'], 'poster' => $base['poster'], 'airDate' => null];

    // similar: shares the most genres, other franchises first
    $similar = [];
    if ($genres) {
        $gids = array_map(fn($g) => (int)$g['id'], $genres);
        $in = implode(',', array_fill(0, count($gids), '?'));
        $rows = q_all('SELECT ' . card_columns() . ", COUNT(*) AS shared FROM anime a JOIN anime_genres ag ON ag.anime_id = a.id
                        WHERE a.is_published = 1" . adult_sql() . " AND a.id <> ? AND ag.genre_id IN ($in)
                          AND (a.franchise_key IS NULL OR a.franchise_key <> ?)
                        GROUP BY a.id ORDER BY shared DESC, a.views DESC LIMIT 18",
            array_merge([$id], $gids, [(string)$a['franchise_key']]));
        $similar = cards($rows);
    }

    json_out($base + [
        'genres' => array_map(fn($g) => ['id' => (int)$g['id'], 'slug' => $g['slug'], 'name' => $g['name']], $genres),
        'runtime' => $runtime ? (int)$runtime : null,
        'tagline' => '',
        'statusLabel' => STATUS_LABELS[$a['status']] ?? '',
        'director' => implode(', ', array_map(fn($s) => $s['name'], $studios)),
        'studios' => array_map(fn($s) => ['id' => (int)$s['id'], 'slug' => $s['slug'], 'name' => $s['name'], 'main' => (bool)$s['is_main']], $studios),
        'cast' => array_map(function ($c) {
            $va = json_decode((string)$c['voice_actors'], true);
            $vaName = is_array($va) && $va ? (is_array($va[0]) ? ($va[0]['name'] ?? '') : (string)$va[0]) : '';
            return [
                'id' => (int)$c['id'], 'name' => $c['name'],
                'character' => $vaName ?: ['main' => 'Bosh qahramon', 'supporting' => 'Ikkinchi darajali', 'background' => 'Epizodik'][$c['role']] ?? '',
                'profile' => media_url($c['image_local'] ?: $c['image_url']),
            ];
        }, $chars),
        'staff' => array_map(fn($s) => ['id' => (int)$s['id'], 'name' => $s['name_full'], 'role' => $s['role'], 'profile' => media_url($s['image_local'] ?: $s['image_large'])], $staff),
        'trailerKey' => youtube_key($a['trailer_url'] ?? null),
        'seasons' => $seasons,
        'currentSeason' => own_season_number($a),
        'similar' => $similar,
        'seo' => $seo ? ['title' => $seo['seo_title'], 'description' => $seo['meta_description'], 'image' => media_url($seo['og_image']), 'index' => (bool)$seo['is_indexable']] : null,
    ]);
}

/** Released episodes of one season (= one anime row of the franchise). */
function catalog_episodes(): never {
    $a = find_anime((string)($_GET['id'] ?? ''));
    if (!$a) fail('Topilmadi', 404);
    $season = (int)($_GET['season'] ?? 0);
    $sa = $season > 0 ? season_anime($a, $season) : $a;
    $seasonNo = $season > 0 ? $season : own_season_number($a);
    $extra = (has_column('episodes', 'description') ? ', e.description, e.thumbnail' : ', NULL AS description, NULL AS thumbnail')
           . (has_column('episodes', 'is_premium') ? ', e.is_premium' : ', 0 AS is_premium');
    $rows = q_all("SELECT e.id, e.number, e.kind, e.title, e.duration_sec, e.published_at $extra
                     FROM episodes e WHERE e.anime_id = ? AND e.published_at IS NOT NULL AND e.published_at <= UTC_TIMESTAMP()
                    ORDER BY e.number", [(int)$sa['id']]);
    $kindLabel = ['part' => 'Qism', 'special' => 'Maxsus', 'ova' => 'OVA', 'recap' => 'Takror'];
    json_out(['animeId' => (int)$sa['id'], 'season' => $seasonNo, 'episodes' => array_map(function ($e) use ($seasonNo, $kindLabel, $sa) {
        $n = ep_number($e['number']);
        $label = $kindLabel[$e['kind']] ?? null;
        return [
            'id' => (int)$e['id'],
            'number' => $n,
            'name' => $e['title'] ?: ($label ? "$label $n" : "$n-qism"),
            'overview' => (string)$e['description'],
            'still' => media_url($e['thumbnail']) ?: media_url($sa['backdrop']),
            'runtime' => $e['duration_sec'] ? (int)round($e['duration_sec'] / 60) : null,
            'airDate' => substr((string)$e['published_at'], 0, 10),
            'code' => sprintf('S%02dE%s', $seasonNo, str_pad((string)$n, 2, '0', STR_PAD_LEFT)),
            'kind' => $e['kind'],
            'premium' => (bool)$e['is_premium'],
        ];
    }, $rows)]);
}

function catalog_search(): never {
    $q = trim((string)($_GET['q'] ?? $_GET['query'] ?? ''));
    if ($q === '') json_out(['results' => [], 'people' => []]);
    $q = mb_substr($q, 0, 80);
    $like = '%' . addcslashes($q, '%_\\') . '%';
    $cols = card_columns();
    $params = [$like, $like, $like, $like, $q];
    $ft = '';
    $words = array_filter(preg_split('/[^\p{L}\p{N}]+/u', $q), fn($w) => mb_strlen($w) >= 3);
    if ($words) {
        $ft = ' OR MATCH(a.title_uz, a.title_orig, a.title_romaji, a.title_english) AGAINST (? IN BOOLEAN MODE)';
        $params[] = implode(' ', array_map(fn($w) => '+' . $w . '*', $words));
    }
    $rows = q_all("SELECT $cols FROM anime a WHERE a.is_published = 1" . adult_sql() . "
                     AND (a.title_uz LIKE ? OR a.title_orig LIKE ? OR a.title_romaji LIKE ? OR a.title_english LIKE ?
                          OR JSON_SEARCH(a.synonyms, 'one', ?) IS NOT NULL $ft)
                   ORDER BY (a.title_uz LIKE ?) DESC, a.views DESC LIMIT 40", array_merge($params, [$q . '%']));
    $results = cards($rows);

    // genre name match → titles of that genre
    if (count($results) < 8) {
        $g = q_one('SELECT id FROM genres WHERE name_uz LIKE ? OR name LIKE ? ORDER BY id LIMIT 1', [$q . '%', $q . '%']);
        if ($g) {
            $seen = array_column($results, 'id');
            foreach (list_query('AND EXISTS (SELECT 1 FROM anime_genres ag WHERE ag.anime_id = a.id AND ag.genre_id = ?)', [(int)$g['id']], 'a.views DESC', 20) as $c) {
                if (!in_array($c['id'], $seen, true)) $results[] = $c;
            }
        }
    }

    // characters → their anime
    $people = [];
    foreach (q_all('SELECT c.id, c.name, c.image_local, c.image_url,
                           (SELECT GROUP_CONCAT(a.title_uz SEPARATOR ", ") FROM anime_characters ac JOIN anime a ON a.id = ac.anime_id
                             WHERE ac.character_id = c.id AND a.is_published = 1) AS known
                      FROM characters c WHERE c.name LIKE ? OR c.name_native LIKE ? ORDER BY c.favourites DESC LIMIT 6', [$like, $like]) as $c) {
        $people[] = ['id' => (int)$c['id'], 'name' => $c['name'], 'profile' => media_url($c['image_local'] ?: $c['image_url']), 'knownFor' => (string)$c['known']];
    }
    json_out(['results' => $results, 'people' => $people]);
}

/** Episodes released from today 00:00 UTC through the next 7 days. The client groups them by local date. */
function catalog_schedule(): never {
    $from = gmdate('Y-m-d 00:00:00', time() - 86400);
    $to = gmdate('Y-m-d H:i:s', time() + 8 * 86400);
    $rows = q_all('SELECT e.id AS episode_id, e.number, e.title AS ep_title, e.published_at, ' . card_columns() . '
                     FROM episodes e JOIN anime a ON a.id = e.anime_id
                    WHERE a.is_published = 1' . adult_sql() . ' AND e.published_at BETWEEN ? AND ?
                    ORDER BY e.published_at, a.views DESC', [$from, $to]);
    $g = genre_ids_for(array_unique(array_map(fn($r) => (int)$r['id'], $rows)));
    $items = [];
    foreach ($rows as $r) {
        $n = ep_number($r['number']);
        $items[] = [
            'media' => card($r, $g[(int)$r['id']] ?? []),
            'season' => $r['season_number'] !== null ? (int)$r['season_number'] : 1,
            'episode' => $n,
            'name' => $r['ep_title'] && !preg_match('/^\d+(\.\d+)?-qism$/u', $r['ep_title']) ? $r['ep_title'] : '',
            'at' => gmdate('c', strtotime($r['published_at'] . ' UTC')),
            'released' => strtotime($r['published_at'] . ' UTC') <= time(),
        ];
    }
    json_out(['items' => $items]);
}
