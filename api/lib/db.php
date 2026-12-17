<?php
declare(strict_types=1);

function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $driver = env('DB_DRIVER', 'mysql');
    $opts = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];
    if ($driver === 'sqlite') {
        $path = env('DB_SQLITE_PATH', 'api/storage/kinora.sqlite');
        if ($path[0] !== '/') $path = ROOT_DIR . '/' . $path;
        $fresh = !is_file($path);
        $pdo = new PDO('sqlite:' . $path, null, null, $opts);
        $pdo->exec('PRAGMA foreign_keys = ON');
        if ($fresh) sqlite_schema($pdo);
    } else {
        $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
            env('DB_HOST', '127.0.0.1'), env('DB_PORT', '3306'), env('DB_NAME', 'kinora'));
        $pdo = new PDO($dsn, env('DB_USER', 'root'), env('DB_PASS'), $opts);
    }
    return $pdo;
}

function is_sqlite(): bool { return env('DB_DRIVER', 'mysql') === 'sqlite'; }

/** Upsert helper that works on both MySQL and SQLite. */
function upsert_sql(string $table, array $cols, array $keys): string {
    $place = implode(',', array_fill(0, count($cols), '?'));
    $list = implode(',', $cols);
    $upd = array_diff($cols, $keys);
    if (is_sqlite()) {
        $set = implode(',', array_map(fn($c) => "$c=excluded.$c", $upd));
        return "INSERT INTO $table ($list) VALUES ($place) ON CONFLICT(" . implode(',', $keys) . ") DO UPDATE SET $set";
    }
    $set = implode(',', array_map(fn($c) => "$c=VALUES($c)", $upd));
    return "INSERT INTO $table ($list) VALUES ($place) ON DUPLICATE KEY UPDATE $set";
}

function sqlite_schema(PDO $pdo): void {
    $pdo->exec(<<<SQL
    CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL, avatar TEXT NOT NULL DEFAULT 'crimson', bio TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '', language TEXT NOT NULL DEFAULT 'en-US', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE user_lists (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, list TEXT NOT NULL,
      media_type TEXT NOT NULL, media_id INTEGER NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, list, media_type, media_id));
    CREATE TABLE watch_progress (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, media_type TEXT NOT NULL,
      media_id INTEGER NOT NULL, season INTEGER NOT NULL DEFAULT 0, episode INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0, duration INTEGER NOT NULL DEFAULT 0, payload TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (user_id, media_type, media_id));
    CREATE TABLE video_sources (id INTEGER PRIMARY KEY AUTOINCREMENT, media_type TEXT NOT NULL, media_id INTEGER NOT NULL,
      season INTEGER NOT NULL DEFAULT 0, episode INTEGER NOT NULL DEFAULT 0, quality TEXT NOT NULL DEFAULT 'auto',
      url TEXT NOT NULL, mime TEXT NOT NULL DEFAULT 'video/mp4');
    CREATE TABLE video_subtitles (id INTEGER PRIMARY KEY AUTOINCREMENT, media_type TEXT NOT NULL, media_id INTEGER NOT NULL,
      season INTEGER NOT NULL DEFAULT 0, episode INTEGER NOT NULL DEFAULT 0, lang TEXT NOT NULL, label TEXT NOT NULL, url TEXT NOT NULL);
    CREATE TABLE contact_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL,
      topic TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    SQL);
}
