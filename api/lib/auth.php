<?php
declare(strict_types=1);

/**
 * Email + password accounts on the `users` table, bearer-token sessions in
 * `user_sessions` (only the SHA-256 of the token is stored) and brute-force
 * protection with `login_attempts` + users.failed_login_count / locked_until.
 */

const SESSION_DAYS = 30;
const MAX_FAILS_PER_ACCOUNT = 5;   // then the account is locked for LOCK_MINUTES
const LOCK_MINUTES = 15;
const MAX_ATTEMPTS_PER_IP = 30;    // per 15 minutes

function user_premium(int $userId): array {
    if (!has_table('subscriptions')) return ['active' => false, 'plan' => null, 'expiresAt' => null];
    $s = q_one("SELECT plan, expires_at FROM subscriptions WHERE user_id = ? AND status = 'active' AND (expires_at IS NULL OR expires_at > UTC_TIMESTAMP())
                ORDER BY expires_at IS NULL DESC, expires_at DESC LIMIT 1", [$userId]);
    return [
        'active' => (bool)$s,
        'plan' => $s['plan'] ?? null,
        'expiresAt' => !empty($s['expires_at']) ? gmdate('c', strtotime($s['expires_at'] . ' UTC')) : null,
    ];
}

function public_user(array $u): array {
    return [
        'id' => (int)$u['id'],
        'name' => $u['display_name'],
        'email' => $u['email'],
        'avatar' => $u['avatar_key'] ?? 'crimson',
        'avatarUrl' => !empty($u['avatar_url']) ? media_url($u['avatar_url']) : null,
        'bio' => $u['bio'] ?? '',
        'country' => $u['country'] ?? '',
        'language' => $u['language'] ?? 'uz-UZ',
        'telegram' => $u['telegram_username'] ?? null,
        'hasPassword' => !empty($u['password_hash']),
        'emailVerified' => !empty($u['email_verified_at']),
        'createdAt' => gmdate('c', strtotime($u['created_at'] . ' UTC')),
        'premium' => user_premium((int)$u['id']),
        'isAdmin' => (bool)($u['is_admin'] ?? false),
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
    $row = q_one('SELECT u.*, s.id AS session_id, s.last_seen_at AS session_seen
                    FROM user_sessions s JOIN users u ON u.id = s.user_id
                   WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > UTC_TIMESTAMP() AND u.is_active = 1',
        [hash('sha256', $token)]);
    if (!$row) return null;
    if (!$row['session_seen'] || strtotime($row['session_seen'] . ' UTC') < time() - 300) {
        q('UPDATE user_sessions SET last_seen_at = UTC_TIMESTAMP() WHERE id = ?', [$row['session_id']]);
    }
    return $user = $row;
}

function require_user(): array {
    $u = current_user();
    if (!$u) fail('Avtorizatsiya talab qilinadi', 401);
    return $u;
}

function load_user(int $id): array {
    return q_one('SELECT * FROM users WHERE id = ?', [$id]);
}

function issue_session(int $userId, string $provider = 'password'): string {
    $token = bin2hex(random_bytes(32));
    q('INSERT INTO user_sessions (user_id, token_hash, auth_provider, ip_address, user_agent, last_seen_at, expires_at)
       VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(), ?)', [
        $userId, hash('sha256', $token), $provider, client_ip() ?: null,
        mb_substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255) ?: null,
        now_utc(SESSION_DAYS * 86400),
    ]);
    return $token;
}

function valid_name(string $name): string {
    $name = trim(preg_replace('/\s+/u', ' ', $name));
    if (mb_strlen($name) < 2 || mb_strlen($name) > 100) fail('Ism 2–100 belgidan iborat bo‘lishi kerak', 422, ['field' => 'name']);
    return $name;
}

function auth_register(): never {
    $b = body();
    $name = valid_name((string)($b['name'] ?? ''));
    $email = strtolower(trim((string)($b['email'] ?? '')));
    $pass = (string)($b['password'] ?? '');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) fail('Email manzili noto‘g‘ri', 422, ['field' => 'email']);
    if (strlen($pass) < 8) fail('Parol kamida 8 belgidan iborat bo‘lsin', 422, ['field' => 'password']);
    if (strlen($pass) > 200) fail('Parol juda uzun', 422, ['field' => 'password']);

    $existing = q_one('SELECT id, password_hash FROM users WHERE email = ?', [$email]);
    if ($existing) fail('Bu email bilan hisob allaqachon mavjud', 409, ['field' => 'email']);

    q('INSERT INTO users (display_name, email, password_hash, password_updated_at) VALUES (?, ?, ?, UTC_TIMESTAMP())',
        [$name, $email, password_hash($pass, PASSWORD_DEFAULT)]);
    $id = (int)db()->lastInsertId();
    if (env('REQUIRE_EMAIL_VERIFICATION') === '1') {
        json_out(['verify' => true, 'message' => 'Hisob yaratildi. Kirishdan oldin emailingizni tasdiqlang.'], 201);
    }
    q('UPDATE users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?', [$id]);
    json_out(['token' => issue_session($id), 'user' => public_user(load_user($id))], 201);
}

function auth_login(): never {
    $b = body();
    $email = strtolower(trim((string)($b['email'] ?? '')));
    $pass = (string)($b['password'] ?? '');
    $ip = client_ip();
    $window = now_utc(-15 * 60);

    if ((int)q_one('SELECT COUNT(*) AS c FROM login_attempts WHERE ip = ? AND created_at > ?', [$ip, $window])['c'] >= MAX_ATTEMPTS_PER_IP) {
        fail('Juda ko‘p urinish. 15 daqiqadan so‘ng qayta urinib ko‘ring.', 429);
    }

    $u = $email !== '' ? q_one('SELECT * FROM users WHERE email = ?', [$email]) : null;
    if ($u && $u['locked_until'] && strtotime($u['locked_until'] . ' UTC') > time()) {
        $min = (int)ceil((strtotime($u['locked_until'] . ' UTC') - time()) / 60);
        fail("Hisob vaqtincha bloklangan. $min daqiqadan so‘ng urinib ko‘ring.", 429);
    }

    $ok = $u && $u['password_hash'] && password_verify($pass, $u['password_hash']);
    if (!$ok) {
        q('INSERT INTO login_attempts (ip, email) VALUES (?, ?)', [$ip, mb_substr($email, 0, 190)]);
        if ($u) {
            // MySQL evaluates SET left to right: locked_until already sees the incremented counter
            q('UPDATE users SET failed_login_count = failed_login_count + 1,
                      locked_until = IF(failed_login_count >= ?, UTC_TIMESTAMP() + INTERVAL ? MINUTE, locked_until)
                WHERE id = ?', [MAX_FAILS_PER_ACCOUNT, LOCK_MINUTES, $u['id']]);
        }
        usleep(300000);
        if ($u && !$u['password_hash']) fail('Bu hisob Google yoki Telegram orqali ochilgan. O‘sha usul bilan kiring.', 401);
        fail('Email yoki parol noto‘g‘ri', 401);
    }
    if (!(int)$u['is_active']) fail('Hisob faol emas', 403);
    if (env('REQUIRE_EMAIL_VERIFICATION') === '1' && !$u['email_verified_at']) fail('Avval emailingizni tasdiqlang', 403, ['code' => 'email_unverified']);

    if (password_needs_rehash($u['password_hash'], PASSWORD_DEFAULT)) {
        q('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash($pass, PASSWORD_DEFAULT), $u['id']]);
    }
    q('UPDATE users SET failed_login_count = 0, locked_until = NULL, last_login_at = UTC_TIMESTAMP() WHERE id = ?', [$u['id']]);
    json_out(['token' => issue_session((int)$u['id']), 'user' => public_user(load_user((int)$u['id']))]);
}

function auth_logout(): never {
    $t = bearer_token();
    if ($t) q('UPDATE user_sessions SET revoked_at = UTC_TIMESTAMP() WHERE token_hash = ? AND revoked_at IS NULL', [hash('sha256', $t)]);
    json_out(['ok' => true]);
}

function profile_update(): never {
    $u = require_user();
    $b = body();
    $set = ['display_name = ?'];
    $params = [valid_name((string)($b['name'] ?? $u['display_name']))];
    if (has_column('users', 'avatar_key') && isset($b['avatar'])) {
        $set[] = 'avatar_key = ?';
        $params[] = substr(preg_replace('/[^a-z0-9-]/', '', (string)$b['avatar']), 0, 20) ?: 'crimson';
    }
    if (has_column('users', 'bio') && isset($b['bio'])) { $set[] = 'bio = ?'; $params[] = mb_substr(trim((string)$b['bio']), 0, 280); }
    if (has_column('users', 'country') && isset($b['country'])) { $set[] = 'country = ?'; $params[] = mb_substr(trim((string)$b['country']), 0, 80); }
    if (has_column('users', 'language') && isset($b['language']) && preg_match('/^[a-z]{2}-[A-Z]{2}$/', (string)$b['language'])) {
        $set[] = 'language = ?'; $params[] = $b['language'];
    }
    $params[] = $u['id'];
    q('UPDATE users SET ' . implode(', ', $set) . ' WHERE id = ?', $params);
    json_out(['user' => public_user(load_user((int)$u['id']))]);
}

function password_update(): never {
    $u = require_user();
    $b = body();
    if ($u['password_hash'] && !password_verify((string)($b['current'] ?? ''), $u['password_hash'])) fail('Joriy parol noto‘g‘ri', 422, ['field' => 'current']);
    $next = (string)($b['next'] ?? '');
    if (strlen($next) < 8) fail('Yangi parol kamida 8 belgidan iborat bo‘lsin', 422, ['field' => 'next']);
    if (!$u['email']) fail('Parol o‘rnatish uchun hisobda email bo‘lishi kerak', 422);
    q('UPDATE users SET password_hash = ?, password_updated_at = UTC_TIMESTAMP() WHERE id = ?', [password_hash($next, PASSWORD_DEFAULT), $u['id']]);
    // sign out every other session
    q('UPDATE user_sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND revoked_at IS NULL AND token_hash <> ?',
        [$u['id'], hash('sha256', (string)bearer_token())]);
    json_out(['ok' => true]);
}
