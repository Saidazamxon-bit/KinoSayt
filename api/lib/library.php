<?php
declare(strict_types=1);

/** Keep only the fields the UI needs to render a card. */
function media_payload($m): array {
    if (!is_array($m)) fail('media maydoni talab qilinadi', 422);
    $type = ($m['type'] ?? '') === 'tv' ? 'tv' : 'movie';
    $id = (int)($m['id'] ?? 0);
    if ($id <= 0) fail('media.id noto‘g‘ri', 422);
    $keep = ['id', 'type', 'title', 'poster', 'backdrop', 'rating', 'year', 'genreIds', 'overview'];
    $out = array_intersect_key($m, array_flip($keep));
    $out['id'] = $id; $out['type'] = $type;
    foreach (['title', 'poster', 'backdrop', 'overview'] as $k) {
        if (isset($out[$k])) $out[$k] = mb_substr((string)$out[$k], 0, $k === 'overview' ? 400 : 300);
    }
    return $out;
}

function library_get(): never {
    $u = require_user();
    $st = db()->prepare('SELECT list, payload, created_at FROM user_lists WHERE user_id = ? ORDER BY created_at DESC');
    $st->execute([$u['id']]);
    $out = ['favorites' => [], 'watchlist' => [], 'progress' => []];
    foreach ($st as $r) {
        $out[$r['list']][] = json_decode($r['payload'], true) + ['addedAt' => strtotime($r['created_at'] . ' UTC') * 1000];
    }
    $st = db()->prepare('SELECT * FROM watch_progress WHERE user_id = ? ORDER BY updated_at DESC LIMIT 200');
    $st->execute([$u['id']]);
    foreach ($st as $r) {
        $out['progress'][] = [
            'media' => json_decode($r['payload'], true),
            'season' => (int)$r['season'], 'episode' => (int)$r['episode'],
            'position' => (int)$r['position'], 'duration' => (int)$r['duration'],
            'updatedAt' => strtotime($r['updated_at'] . ' UTC') * 1000,
        ];
    }
    json_out($out);
}

function list_add(): never {
    $u = require_user();
    $b = body();
    $list = $b['list'] ?? '';
    if (!in_array($list, ['favorites', 'watchlist'], true)) fail('Ro‘yxat noto‘g‘ri', 422);
    $p = media_payload($b['media'] ?? null);
    $sql = upsert_sql('user_lists', ['user_id', 'list', 'media_type', 'media_id', 'payload'], ['user_id', 'list', 'media_type', 'media_id']);
    db()->prepare($sql)->execute([$u['id'], $list, $p['type'], $p['id'], json_encode($p, JSON_UNESCAPED_UNICODE)]);
    json_out(['ok' => true]);
}

function list_remove(): never {
    $u = require_user();
    db()->prepare('DELETE FROM user_lists WHERE user_id=? AND list=? AND media_type=? AND media_id=?')
        ->execute([$u['id'], $_GET['list'] ?? '', ($_GET['type'] ?? '') === 'tv' ? 'tv' : 'movie', (int)($_GET['id'] ?? 0)]);
    json_out(['ok' => true]);
}

function progress_save(): never {
    $u = require_user();
    $b = body();
    $p = media_payload($b['media'] ?? null);
    $sql = upsert_sql('watch_progress',
        ['user_id', 'media_type', 'media_id', 'season', 'episode', 'position', 'duration', 'payload', 'updated_at'],
        ['user_id', 'media_type', 'media_id']);
    db()->prepare($sql)->execute([
        $u['id'], $p['type'], $p['id'], max(0, (int)($b['season'] ?? 0)), max(0, (int)($b['episode'] ?? 0)),
        max(0, (int)($b['position'] ?? 0)), max(0, (int)($b['duration'] ?? 0)),
        json_encode($p, JSON_UNESCAPED_UNICODE), gmdate('Y-m-d H:i:s'),
    ]);
    json_out(['ok' => true]);
}

function progress_clear(): never {
    $u = require_user();
    if (isset($_GET['id'])) {
        db()->prepare('DELETE FROM watch_progress WHERE user_id=? AND media_type=? AND media_id=?')
            ->execute([$u['id'], ($_GET['type'] ?? '') === 'tv' ? 'tv' : 'movie', (int)$_GET['id']]);
    } else {
        db()->prepare('DELETE FROM watch_progress WHERE user_id=?')->execute([$u['id']]);
    }
    json_out(['ok' => true]);
}
