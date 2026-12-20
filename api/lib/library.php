<?php
declare(strict_types=1);

/**
 * Favorites / watchlist on `watchlists` and continue-watching on `watch_history`.
 * The app's lists map to list_type: favorites → 'favorite', watchlist → 'plan_to_watch'.
 */

const LIST_TYPES = ['favorites' => 'favorite', 'watchlist' => 'plan_to_watch', 'completed' => 'completed'];

function library_get(): never {
    $u = require_user();
    $uid = (int)$u['id'];
    $out = ['favorites' => [], 'watchlist' => [], 'completed' => [], 'progress' => []];

    $rows = q_all('SELECT w.list_type, w.added_at, ' . card_columns() . ' FROM watchlists w JOIN anime a ON a.id = w.anime_id
                    WHERE w.user_id = ? AND a.is_published = 1 ORDER BY w.added_at DESC', [$uid]);
    $g = genre_ids_for(array_unique(array_map(fn($r) => (int)$r['id'], $rows)));
    $flip = array_flip(LIST_TYPES);
    foreach ($rows as $r) {
        $out[$flip[$r['list_type']]][] = card($r, $g[(int)$r['id']] ?? []) + ['addedAt' => strtotime($r['added_at'] . ' UTC') * 1000];
    }

    // newest history row per anime
    $rows = q_all('SELECT wh.last_position_sec, wh.is_completed, wh.last_watched_at, e.number, e.duration_sec, ' . card_columns() . '
                     FROM watch_history wh
                     JOIN episodes e ON e.id = wh.episode_id
                     JOIN anime a ON a.id = wh.anime_id
                    WHERE wh.user_id = ? AND a.is_published = 1
                    ORDER BY wh.last_watched_at DESC LIMIT 400', [$uid]);
    $seen = [];
    $rows = array_values(array_filter($rows, function ($r) use (&$seen) {
        if (isset($seen[$r['id']])) return false;
        return $seen[$r['id']] = true;
    }));
    $g = genre_ids_for(array_map(fn($r) => (int)$r['id'], $rows));
    foreach (array_slice($rows, 0, 200) as $r) {
        $duration = (int)($r['duration_sec'] ?? 0);
        $out['progress'][] = [
            'media' => card($r, $g[(int)$r['id']] ?? []),
            'season' => $r['type'] === 'film' ? 0 : ($r['season_number'] !== null ? (int)$r['season_number'] : 1),
            'episode' => $r['type'] === 'film' ? 0 : ep_number($r['number']),
            'position' => (int)$r['last_position_sec'],
            'duration' => $duration ?: (int)$r['last_position_sec'],
            'completed' => (bool)$r['is_completed'],
            'updatedAt' => strtotime($r['last_watched_at'] . ' UTC') * 1000,
        ];
    }
    json_out($out);
}

function anime_id_from_body(): int {
    $m = body()['media'] ?? null;
    $id = is_array($m) ? (int)($m['id'] ?? 0) : (int)(body()['animeId'] ?? 0);
    if ($id <= 0 || !q_one('SELECT id FROM anime WHERE id = ? AND is_published = 1', [$id])) fail('Anime topilmadi', 404);
    return $id;
}

function list_add(): never {
    $u = require_user();
    $type = LIST_TYPES[(string)(body()['list'] ?? '')] ?? fail('Ro‘yxat noto‘g‘ri', 422);
    $id = anime_id_from_body();
    q('INSERT IGNORE INTO watchlists (user_id, anime_id, list_type) VALUES (?, ?, ?)', [$u['id'], $id, $type]);
    json_out(['ok' => true]);
}

function list_remove(): never {
    $u = require_user();
    $type = LIST_TYPES[(string)($_GET['list'] ?? '')] ?? fail('Ro‘yxat noto‘g‘ri', 422);
    q('DELETE FROM watchlists WHERE user_id = ? AND anime_id = ? AND list_type = ?', [$u['id'], (int)($_GET['id'] ?? 0), $type]);
    json_out(['ok' => true]);
}

function progress_save(): never {
    $u = require_user();
    $b = body();
    $m = is_array($b['media'] ?? null) ? $b['media'] : [];
    $type = ($m['type'] ?? '') === 'movie' ? 'movie' : 'tv';
    $r = resolve_episode($type, (string)(int)($m['id'] ?? 0), (int)($b['season'] ?? 0), (string)($b['episode'] ?? ''));
    if (!$r) fail('Qism topilmadi', 404);
    $e = $r['episode'];
    $pos = max(0, (int)($b['position'] ?? 0));
    $dur = max(0, (int)($b['duration'] ?? 0));
    if ($dur > 0 && !$e['duration_sec']) q('UPDATE episodes SET duration_sec = ? WHERE id = ? AND duration_sec IS NULL', [$dur, $e['id']]);

    // Completion (>= 90% of duration_sec) is also set by trg_watch_history_*; it is computed here too
    // so the site behaves the same on hosting where the triggers could not be created.
    $len = (int)($e['duration_sec'] ?: $dur);
    if ($len > 0) $pos = min($pos, $len);
    $completed = $len > 0 && $pos >= $len * 0.9 ? 1 : 0;
    q('INSERT INTO watch_history (user_id, episode_id, anime_id, last_position_sec, watched_sec, is_completed) VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE last_position_sec = VALUES(last_position_sec),
                               watched_sec = GREATEST(watched_sec, VALUES(watched_sec)),
                               is_completed = GREATEST(is_completed, VALUES(is_completed)),
                               last_watched_at = UTC_TIMESTAMP()',
        [$u['id'], $e['id'], $e['anime_id'], $pos, $pos, $completed]);
    if ($completed) q('CALL sp_sync_watchlist_completed(?, ?)', [$u['id'], $e['anime_id']]);

    // optional seek report: { skip: { from, to } }
    $skip = $b['skip'] ?? null;
    if (is_array($skip) && isset($skip['from'], $skip['to'])) {
        $h = q_one('SELECT id FROM watch_history WHERE user_id = ? AND episode_id = ?', [$u['id'], $e['id']]);
        if ($h) q('INSERT INTO watch_skips (history_id, from_sec, to_sec) VALUES (?, ?, ?)', [$h['id'], max(0, (int)$skip['from']), max(0, (int)$skip['to'])]);
    }
    json_out(['ok' => true]);
}

function progress_clear(): never {
    $u = require_user();
    if (isset($_GET['id'])) q('DELETE FROM watch_history WHERE user_id = ? AND anime_id = ?', [$u['id'], (int)$_GET['id']]);
    else q('DELETE FROM watch_history WHERE user_id = ?', [$u['id']]);
    json_out(['ok' => true]);
}
