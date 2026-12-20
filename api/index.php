<?php
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';
require __DIR__ . '/lib/db.php';
require __DIR__ . '/lib/catalog.php';
require __DIR__ . '/lib/auth.php';
require __DIR__ . '/lib/library.php';
require __DIR__ . '/lib/tmdb.php';
require __DIR__ . '/lib/video.php';
require __DIR__ . '/lib/admin.php';

// When run by `php -S` as a router, let it serve real files outside /api.
$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
if (PHP_SAPI === 'cli-server' && !str_contains($uriPath, '/api') && !str_contains($uriPath, '/index.php')) return false;

cors();
header('X-Content-Type-Options: nosniff');

// Works as /api/x (rewrite), /api/index.php/x (PATH_INFO) and /api/index.php?r=/x (no rewrites at all)
if (isset($_GET['r'])) {
    $route = '/' . ltrim((string)$_GET['r'], '/');
} else {
    $route = preg_replace('#^.*?/api(?=/|$)#', '', $uriPath) ?: '/';
    $route = preg_replace('#^/index\.php#', '', $route) ?: '/';
}
$route = rtrim($route, '/') ?: '/';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

$routes = [
    'GET /health' => function () {
        $db = false;
        $catalog = false;
        $extras = false;
        $titles = 0;
        try {
            db()->query('SELECT 1');
            $db = true;
            $catalog = has_table('anime') && has_table('episodes');
            $extras = has_column('users', 'avatar_key') && has_table('contact_messages');
            if ($catalog) $titles = (int)q_one('SELECT COUNT(*) AS c FROM anime WHERE is_published = 1')['c'];
        } catch (Throwable $e) {
            error_log('[kinora] health: ' . $e->getMessage());
        }
        json_out([
            'ok' => true, 'db' => $db, 'catalog' => $catalog, 'titles' => $titles, 'extras' => $extras,
            'tmdb' => (bool)(env('TMDB_READ_TOKEN') || env('TMDB_API_KEY')),
        ]);
    },

    // catalogue (anime / episodes tables)
    'GET /catalog/genres' => 'catalog_genres',
    'GET /catalog/section' => 'catalog_section',
    'GET /catalog/discover' => 'catalog_discover',
    'GET /catalog/title' => 'catalog_details',
    'GET /catalog/episodes' => 'catalog_episodes',
    'GET /catalog/search' => 'catalog_search',
    'GET /catalog/schedule' => 'catalog_schedule',

    // player
    'GET /video' => 'video_sources',
    'GET /stream' => 'video_stream',

    // optional TMDB proxy (only when TMDB keys are set and the catalogue tables are absent)
    'GET /tmdb' => 'tmdb_proxy',

    // accounts
    'POST /auth/register' => 'auth_register',
    'POST /auth/login' => 'auth_login',
    'POST /auth/logout' => 'auth_logout',
    'GET /auth/me' => fn() => json_out(['user' => public_user(require_user())]),
    'PUT /user/profile' => 'profile_update',
    'PUT /user/password' => 'password_update',

    // library
    'GET /library' => 'library_get',
    'POST /library/list' => 'list_add',
    'DELETE /library/list' => 'list_remove',
    'POST /library/progress' => 'progress_save',
    'DELETE /library/progress' => 'progress_clear',

    // admin panel
    'GET /admin/stats' => 'admin_stats',
    'GET /admin/anime' => 'admin_anime_list',
    'GET /admin/anime/one' => 'admin_anime_get',
    'POST /admin/anime' => 'admin_anime_create',
    'PUT /admin/anime' => 'admin_anime_update',
    'POST /admin/anime/toggle' => 'admin_anime_toggle',
    'DELETE /admin/anime' => 'admin_anime_delete',
    'GET /admin/episodes' => 'admin_episodes',
    'POST /admin/episodes' => 'admin_episode_save',
    'PUT /admin/episodes' => 'admin_episode_save',
    'POST /admin/episodes/bulk' => 'admin_episodes_bulk',
    'DELETE /admin/episodes' => 'admin_episode_delete',
    'GET /admin/sources' => 'admin_sources',
    'POST /admin/sources' => 'admin_source_save',
    'PUT /admin/sources' => 'admin_source_save',
    'DELETE /admin/sources' => 'admin_source_delete',
    'POST /admin/subtitles' => 'admin_subtitle_save',
    'DELETE /admin/subtitles' => 'admin_subtitle_delete',
    'GET /admin/genres' => 'admin_genres',
    'POST /admin/genres' => 'admin_genre_save',
    'PUT /admin/genres' => 'admin_genre_save',
    'DELETE /admin/genres' => 'admin_genre_delete',
    'GET /admin/studios' => 'admin_studios',
    'POST /admin/studios' => 'admin_studio_save',
    'PUT /admin/studios' => 'admin_studio_save',
    'DELETE /admin/studios' => 'admin_studio_delete',
    'GET /admin/users' => 'admin_users',
    'PUT /admin/users' => 'admin_user_update',
    'POST /admin/users/premium' => 'admin_user_premium',
    'GET /admin/messages' => 'admin_messages',
    'PUT /admin/messages' => 'admin_message_update',
    'DELETE /admin/messages' => 'admin_message_delete',
    'POST /admin/upload' => 'admin_upload',

    'POST /contact' => function () {
        if (!has_table('contact_messages')) fail('Aloqa formasi hali sozlanmagan', 503);
        $b = body();
        $name = trim((string)($b['name'] ?? ''));
        $email = trim((string)($b['email'] ?? ''));
        $msg = trim((string)($b['message'] ?? ''));
        $topic = preg_replace('/[^a-z]/', '', (string)($b['topic'] ?? 'general')) ?: 'general';
        if (mb_strlen($name) < 2) fail('Ismingizni kiriting', 422, ['field' => 'name']);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Email manzili noto‘g‘ri', 422, ['field' => 'email']);
        if (mb_strlen($msg) < 10) fail('Xabar kamida 10 belgidan iborat bo‘lsin', 422, ['field' => 'message']);
        $recent = (int)q_one('SELECT COUNT(*) AS c FROM contact_messages WHERE ip_address = ? AND created_at > ?', [client_ip(), now_utc(-3600)])['c'];
        if ($recent >= 5) fail('Juda ko‘p xabar. Birozdan so‘ng urinib ko‘ring.', 429);
        q('INSERT INTO contact_messages (user_id, name, email, topic, message, ip_address) VALUES (?, ?, ?, ?, ?, ?)', [
            current_user()['id'] ?? null, mb_substr($name, 0, 80), mb_substr($email, 0, 190),
            substr($topic, 0, 40), mb_substr($msg, 0, 5000), client_ip() ?: null,
        ]);
        json_out(['ok' => true], 201);
    },
];

$handler = $routes["$method $route"] ?? null;
if (!$handler) fail('Topilmadi', 404);
try {
    $handler();
} catch (PDOException $e) {
    error_log('[kinora] DB: ' . $e->getMessage());
    fail('Ma’lumotlar bazasi xatosi', 500, ['code' => 'db_error']);
} catch (Throwable $e) {
    error_log('[kinora] ' . $e->getMessage());
    fail('Server xatosi', 500);
}
