<?php
declare(strict_types=1);

const SESSION_DAYS = 30;

function public_user(array $u): array {
    return [
        'id' => (int)$u['id'], 'name' => $u['name'], 'email' => $u['email'],
        'avatar' => $u['avatar'], 'bio' => $u['bio'], 'country' => $u['country'],
        'language' => $u['language'], 'createdAt' => $u['created_at'],
    ];
}

function bearer_token(): ?string {
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (!$h && function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) if (strcasecmp($k, 'Authorization') === 0) $h = $v;
    }
    return preg_match('/^Bearer\s+([A-Za-z0-9]{40,})$/', $h, $m) ? $m[1] : null;
}

function current_user(): ?array {
    static $user = false;
    if ($user !== false) return $user;
    $user = null;
    $token = bearer_token();
    if (!$token) return null;
    $st = db()->prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?');
    $st->execute([hash('sha256', $token), gmdate('Y-m-d H:i:s')]);
    $user = $st->fetch() ?: null;
    return $user;
}

function require_user(): array {
    $u = current_user();
    if (!$u) fail('Avtorizatsiya talab qilinadi', 401);
    return $u;
}

function issue_session(int $userId): string {
    $token = bin2hex(random_bytes(32));
    $st = db()->prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)');
    $st->execute([hash('sha256', $token), $userId, gmdate('Y-m-d H:i:s', time() + SESSION_DAYS * 86400)]);
    return $token;
}

function auth_register(): never {
    $b = body();
    $name = trim((string)($b['name'] ?? ''));
    $email = strtolower(trim((string)($b['email'] ?? '')));
    $pass = (string)($b['password'] ?? '');
    if (mb_strlen($name) < 2 || mb_strlen($name) > 80) fail('Ism 2–80 belgidan iborat bo‘lishi kerak', 422, ['field' => 'name']);
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Email manzili noto‘g‘ri', 422, ['field' => 'email']);
    if (strlen($pass) < 8) fail('Parol kamida 8 belgidan iborat bo‘lsin', 422, ['field' => 'password']);
    $st = db()->prepare('SELECT id FROM users WHERE email = ?');
    $st->execute([$email]);
    if ($st->fetch()) fail('Bu email bilan hisob allaqachon mavjud', 409, ['field' => 'email']);
    $st = db()->prepare('INSERT INTO users (name, email, password_hash, language) VALUES (?, ?, ?, ?)');
    $st->execute([$name, $email, password_hash($pass, PASSWORD_DEFAULT), env('TMDB_LANGUAGE', 'en-US')]);
    $id = (int)db()->lastInsertId();
    $st = db()->prepare('SELECT * FROM users WHERE id = ?');
    $st->execute([$id]);
    json_out(['token' => issue_session($id), 'user' => public_user($st->fetch())], 201);
}

function auth_login(): never {
    $b = body();
    $email = strtolower(trim((string)($b['email'] ?? '')));
    $st = db()->prepare('SELECT * FROM users WHERE email = ?');
    $st->execute([$email]);
    $u = $st->fetch();
    if (!$u || !password_verify((string)($b['password'] ?? ''), $u['password_hash'])) {
        usleep(300000);
        fail('Email yoki parol noto‘g‘ri', 401);
    }
    json_out(['token' => issue_session((int)$u['id']), 'user' => public_user($u)]);
}

function auth_logout(): never {
    $t = bearer_token();
    if ($t) db()->prepare('DELETE FROM sessions WHERE token_hash = ?')->execute([hash('sha256', $t)]);
    json_out(['ok' => true]);
}

function profile_update(): never {
    $u = require_user();
    $b = body();
    $name = trim((string)($b['name'] ?? $u['name']));
    if (mb_strlen($name) < 2 || mb_strlen($name) > 80) fail('Ism 2–80 belgidan iborat bo‘lishi kerak', 422, ['field' => 'name']);
    $avatar = preg_replace('/[^a-z0-9-]/', '', (string)($b['avatar'] ?? $u['avatar']));
    $bio = mb_substr(trim((string)($b['bio'] ?? $u['bio'])), 0, 280);
    $country = mb_substr(trim((string)($b['country'] ?? $u['country'])), 0, 80);
    $lang = preg_match('/^[a-z]{2}-[A-Z]{2}$/', (string)($b['language'] ?? '')) ? $b['language'] : $u['language'];
    db()->prepare('UPDATE users SET name=?, avatar=?, bio=?, country=?, language=? WHERE id=?')
        ->execute([$name, $avatar ?: 'crimson', $bio, $country, $lang, $u['id']]);
    $st = db()->prepare('SELECT * FROM users WHERE id = ?');
    $st->execute([$u['id']]);
    json_out(['user' => public_user($st->fetch())]);
}

function password_update(): never {
    $u = require_user();
    $b = body();
    if (!password_verify((string)($b['current'] ?? ''), $u['password_hash'])) fail('Joriy parol noto‘g‘ri', 422, ['field' => 'current']);
    if (strlen((string)($b['next'] ?? '')) < 8) fail('Yangi parol kamida 8 belgidan iborat bo‘lsin', 422, ['field' => 'next']);
    db()->prepare('UPDATE users SET password_hash=? WHERE id=?')->execute([password_hash($b['next'], PASSWORD_DEFAULT), $u['id']]);
    json_out(['ok' => true]);
}
