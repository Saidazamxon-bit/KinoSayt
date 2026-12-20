<?php
declare(strict_types=1);

/** Load KEY=VALUE pairs from the project .env into getenv(). */
function load_env(string $file): void {
    if (!is_file($file)) return;
    foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
        $line = trim($line);
        if ($line === '' || $line[0] === '#' || !str_contains($line, '=')) continue;
        [$k, $v] = array_map('trim', explode('=', $line, 2));
        $v = trim($v, "\"'");
        if (getenv($k) === false) putenv("$k=$v");
    }
}

function env(string $key, string $default = ''): string {
    $v = getenv($key);
    return ($v === false || $v === '') ? $default : $v;
}

define('ROOT_DIR', dirname(__DIR__, 2));
define('STORAGE_DIR', ROOT_DIR . '/api/storage');

// Hosting: settings live in api/config.php (a PHP file is never served as text, unlike .env on nginx).
// Local development: .env in the project root.
if (is_file(ROOT_DIR . '/api/config.php')) {
    $cfg = require ROOT_DIR . '/api/config.php';
    if (is_array($cfg)) foreach ($cfg as $k => $v) if (getenv((string)$k) === false) putenv("$k=" . (is_bool($v) ? ($v ? '1' : '0') : $v));
}
load_env(ROOT_DIR . '/.env');
define('UPLOAD_DIR', rtrim(env('UPLOAD_DIR', ROOT_DIR . '/uploads'), '/'));

function json_out($data, int $status = 200): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(string $message, int $status = 400, array $extra = []): never {
    json_out(['error' => $message] + $extra, $status);
}

function body(): array {
    static $data = null;
    if ($data === null) {
        $raw = file_get_contents('php://input') ?: '';
        $data = json_decode($raw, true);
        if (!is_array($data)) $data = [];
    }
    return $data;
}

function cors(): void {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $allowed = array_filter(array_map('trim', explode(',', env('CORS_ORIGINS'))));
    if ($origin && in_array($origin, $allowed, true)) {
        header("Access-Control-Allow-Origin: $origin");
        header('Vary: Origin');
        header('Access-Control-Allow-Headers: Content-Type, Authorization');
        header('Access-Control-Max-Age: 600');
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }
}
