<?php
declare(strict_types=1);

/** MySQL 8 connection (c4304_mediayuifilm / yani-baza.sql schema). All DATETIME values are UTC. */
function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        env('DB_HOST', '127.0.0.1'), env('DB_PORT', '3306'), env('DB_NAME', 'c4304_mediayuifilm'));
    $pdo = new PDO($dsn, env('DB_USER', 'root'), env('DB_PASS'), [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_STRINGIFY_FETCHES => false,
    ]);
    $pdo->exec("SET time_zone = '+00:00'");
    return $pdo;
}

function q(string $sql, array $params = []): PDOStatement {
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st;
}

function q_one(string $sql, array $params = []): ?array {
    $r = q($sql, $params)->fetch();
    return $r ?: null;
}

function q_all(string $sql, array $params = []): array {
    return q($sql, $params)->fetchAll();
}

function now_utc(int $offset = 0): string {
    return gmdate('Y-m-d H:i:s', time() + $offset);
}

/** Whether a table / column exists (cached per request). Lets the API run before yani-baza-qoshimcha.sql is imported. */
function has_table(string $table): bool {
    static $cache = [];
    if (!array_key_exists($table, $cache)) {
        $cache[$table] = (bool)q_one('SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', [$table]);
    }
    return $cache[$table];
}

function has_column(string $table, string $column): bool {
    static $cache = [];
    $k = "$table.$column";
    if (!array_key_exists($k, $cache)) {
        $cache[$k] = (bool)q_one('SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?', [$table, $column]);
    }
    return $cache[$k];
}

function client_ip(): string {
    return substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45);
}
