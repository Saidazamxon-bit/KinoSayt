<?php
declare(strict_types=1);

/**
 * Server-side TMDB proxy. The API key never reaches the browser.
 * Only read-only catalogue endpoints are allowed; responses are cached on disk.
 */
function tmdb_proxy(): never {
    $path = (string)($_GET['path'] ?? '');
    $allowed = '#^/(trending/(all|movie|tv|person)/(day|week)|movie/(popular|top_rated|now_playing|upcoming|\d+(/(similar|recommendations|videos|credits))?)'
             . '|tv/(popular|top_rated|on_the_air|airing_today|\d+(/season/\d+)?(/(similar|recommendations|videos|credits))?)'
             . '|discover/(movie|tv)|search/(multi|movie|tv|person)|genre/(movie|tv)/list|person/\d+(/combined_credits)?'
             . '|configuration/countries)$#';
    if (!preg_match($allowed, $path)) fail('Ruxsat etilmagan TMDB yo‘li', 400);

    $token = env('TMDB_READ_TOKEN');
    $key = env('TMDB_API_KEY');
    if (!$token && !$key) fail('TMDB kaliti sozlanmagan', 503, ['code' => 'tmdb_not_configured']);

    $params = $_GET;
    unset($params['path']);
    $params = array_filter($params, fn($v, $k) => preg_match('/^[a-z_.]{1,40}$/', (string)$k) && is_scalar($v) && strlen((string)$v) < 200, ARRAY_FILTER_USE_BOTH);
    if (!isset($params['language'])) $params['language'] = env('TMDB_LANGUAGE', 'en-US');
    ksort($params);

    $cacheDir = STORAGE_DIR . '/cache';
    if (!is_dir($cacheDir)) @mkdir($cacheDir, 0775, true);
    $cacheFile = $cacheDir . '/' . sha1($path . '?' . http_build_query($params)) . '.json';
    $ttl = str_starts_with($path, '/search') ? 600 : 3600 * 3;
    if (is_file($cacheFile) && filemtime($cacheFile) > time() - $ttl) {
        header('X-Cache: HIT');
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: public, max-age=600');
        readfile($cacheFile);
        exit;
    }

    if (!$token) $params['api_key'] = $key;
    $url = 'https://api.themoviedb.org/3' . $path . '?' . http_build_query($params);
    $ch = curl_init($url);
    $headers = ['Accept: application/json'];
    if ($token) $headers[] = 'Authorization: Bearer ' . $token;
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 12, CURLOPT_CONNECTTIMEOUT => 6,
        CURLOPT_HTTPHEADER => $headers,
    ]);
    $res = curl_exec($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($res === false || $status === 0) fail('TMDB bilan aloqa yo‘q', 502, ['code' => 'tmdb_unreachable']);
    if ($status === 200) @file_put_contents($cacheFile, $res, LOCK_EX);
    http_response_code($status === 200 ? 200 : ($status === 404 ? 404 : 502));
    header('X-Cache: MISS');
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: public, max-age=600');
    echo $res;
    exit;
}
