<?php
/**
 * Bir martalik o'rnatuvchi: bazani yaratadi (yani-baza.sql + yani-baza-qoshimcha.sql),
 * ixtiyoriy 40 ta sinov anime qo'shadi va admin hisobini ochadi.
 *
 * Himoya: api/config.php dagi INSTALL_KEY kerak. Muvaffaqiyatli o'rnatishdan keyin
 * api/storage/installed.lock yoziladi va o'rnatuvchi qayta ishlamaydi.
 * O'rnatib bo'lgach bu faylni (api/install.php) serverdan O'CHIRING.
 */
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';
require __DIR__ . '/lib/db.php';

header('Content-Type: text/html; charset=utf-8');
header('X-Robots-Tag: noindex');
header('Cache-Control: no-store');

const SQL_DIR = __DIR__ . '/storage/sql';
const LOCK = STORAGE_DIR . '/installed.lock';

function h($s): string { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }

/** Splits a mysqldump/phpMyAdmin style file into statements, honouring DELIMITER lines. */
function sql_statements(string $sql): array {
    $out = [];
    $delim = ';';
    $buf = '';
    foreach (preg_split('/\r\n|\n|\r/', $sql) as $line) { // not \R: without /u it also splits on byte 0x85 inside UTF-8
        $t = trim($line);
        if ($buf === '' && ($t === '' || str_starts_with($t, '--') || str_starts_with($t, '#'))) continue;
        if (preg_match('/^DELIMITER\s+(\S+)$/i', $t, $m)) { $delim = $m[1]; continue; }
        $buf .= $line . "\n";
        if (str_ends_with(rtrim($line), $delim)) {
            $stmt = trim(substr(rtrim($buf), 0, -strlen($delim)));
            if ($stmt !== '') $out[] = $stmt;
            $buf = '';
        }
    }
    if (trim($buf) !== '') $out[] = trim($buf);
    return $out;
}

/** Runs a file; EVENT statements may fail on shared hosting (no EVENT privilege) and are only reported. */
function run_file(PDO $pdo, string $file, array &$log): bool {
    $sql = file_get_contents($file);
    if ($sql === false) { $log[] = ['err', basename($file) . ': fayl topilmadi']; return false; }
    // MariaDB has no multi-valued JSON indexes (MySQL 8.0.17+): drop just those index lines.
    if (stripos((string)$pdo->query('SELECT VERSION()')->fetchColumn(), 'mariadb') !== false) {
        $sql = preg_replace('/,\s*KEY\s+`\w+`\s*\(\(CAST\([^;]*?ARRAY\)\)\)/i', '', $sql, -1, $n);
        if ($n) $log[] = ['warn', basename($file) . ": MariaDB — $n ta JSON indeksi (CAST … ARRAY) o‘tkazib yuborildi, sayt ishiga ta’sir qilmaydi."];
    }
    $ok = 0;
    $skipped = [];
    foreach (sql_statements($sql) as $stmt) {
        try {
            $pdo->exec($stmt);
            $ok++;
        } catch (PDOException $e) {
            if (preg_match('/^\s*CREATE\s+(DEFINER\s*=\s*\S+\s+)?TRIGGER\s+`?(\w+)/i', $stmt, $m) && str_contains($e->getMessage(), '1419')) {
                $skipped[] = $m[2];
                continue;
            }
            // EVENTs need the EVENT privilege; TRIGGERs fail with 1419 when binary logging is on and
            // log_bin_trust_function_creators = 0. The PHP API does the same work itself, so both are optional.
            // VIEWs are reporting helpers the API never reads; some use MySQL-only syntax that MariaDB rejects.
            $optional = (bool)preg_match('/^\s*(CREATE|DROP)\s+(OR\s+REPLACE\s+)?(ALGORITHM\s*=\s*\w+\s+)?(DEFINER\s*=\s*\S+\s+)?(SQL\s+SECURITY\s+\w+\s+)?(EVENT|TRIGGER|VIEW)/i', $stmt);
            $log[] = [$optional ? 'warn' : 'err', basename($file) . ': ' . $e->getMessage() . ' — ' . mb_substr(preg_replace('/\s+/', ' ', $stmt), 0, 140)];
            if (!$optional) return false;
        }
    }
    if ($skipped) {
        $log[] = ['warn', basename($file) . ': hosting ' . count($skipped) . ' ta trigger yaratishga ruxsat bermadi (SUPER huquqi yo‘q). '
            . 'Sayt ularsiz ham ishlaydi — kerakli hisob-kitoblarni PHP o‘zi bajaradi.'];
    }
    $log[] = ['ok', basename($file) . ": $ok ta buyruq bajarildi"];
    return true;
}

$key = env('INSTALL_KEY');
$log = [];
$done = false;
$locked = is_file(LOCK);
$dbInfo = null;
try {
    $v = db()->query('SELECT VERSION() v, DATABASE() d')->fetch();
    $dbInfo = ['ok' => true, 'version' => $v['v'], 'name' => $v['d'], 'tables' => (int)q_one('SELECT COUNT(*) c FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()')['c']];
} catch (Throwable $e) {
    $dbInfo = ['ok' => false, 'error' => $e->getMessage()];
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && !$locked) {
    $given = (string)($_POST['key'] ?? '');
    if ($key === '' || !hash_equals($key, $given)) {
        $log[] = ['err', 'O‘rnatish kaliti noto‘g‘ri (api/config.php dagi INSTALL_KEY).'];
    } elseif (!$dbInfo['ok']) {
        $log[] = ['err', 'Bazaga ulanib bo‘lmadi: ' . $dbInfo['error']];
    } else {
        @set_time_limit(300);
        $pdo = db();
        $pdo->setAttribute(PDO::ATTR_EMULATE_PREPARES, true);
        $ok = true;
        if (!empty($_POST['schema'])) $ok = run_file($pdo, SQL_DIR . '/yani-baza.sql', $log);
        if ($ok) $ok = run_file($pdo, SQL_DIR . '/yani-baza-qoshimcha.sql', $log);
        if ($ok && !empty($_POST['demo'])) $ok = run_file($pdo, SQL_DIR . '/test-anime.sql', $log);

        $email = strtolower(trim((string)($_POST['email'] ?? '')));
        $pass = (string)($_POST['password'] ?? '');
        $name = trim((string)($_POST['name'] ?? 'Admin')) ?: 'Admin';
        if ($ok && $email !== '') {
            if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($pass) < 8) {
                $log[] = ['err', 'Admin email noto‘g‘ri yoki parol 8 belgidan qisqa.'];
                $ok = false;
            } else {
                $hash = password_hash($pass, PASSWORD_DEFAULT);
                $u = q_one('SELECT id FROM users WHERE email = ?', [$email]);
                if ($u) q('UPDATE users SET is_admin = 1, is_active = 1, password_hash = ?, password_updated_at = UTC_TIMESTAMP() WHERE id = ?', [$hash, $u['id']]);
                else q('INSERT INTO users (display_name, email, password_hash, password_updated_at, email_verified_at, is_admin) VALUES (?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP(), 1)', [mb_substr($name, 0, 100), $email, $hash]);
                $log[] = ['ok', "Admin hisobi tayyor: $email"];
            }
        }
        if ($ok) {
            @mkdir(STORAGE_DIR, 0755, true);
            @file_put_contents(LOCK, gmdate('c'));
            $done = true;
            $locked = true;
        }
    }
}
?><!doctype html>
<html lang="uz">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Kinora — o‘rnatish</title>
<style>
body{margin:0;background:#0b1014;color:#f3efe9;font:15px/1.55 system-ui,-apple-system,Segoe UI,sans-serif}
main{max-width:720px;margin:40px auto;padding:0 20px}
h1{font-size:26px}.card{background:#121a20;border:1px solid rgba(243,239,233,.1);border-radius:10px;padding:20px;margin:16px 0}
label{display:block;margin:12px 0 6px;color:#a9adab;font-size:14px}
input[type=text],input[type=email],input[type=password]{width:100%;box-sizing:border-box;height:40px;padding:0 12px;border-radius:6px;border:1px solid rgba(243,239,233,.15);background:#0e151a;color:#f3efe9}
.check{display:flex;gap:10px;align-items:flex-start;margin:10px 0;color:#f3efe9}.check input{margin-top:4px}
button{margin-top:18px;height:44px;padding:0 22px;border:0;border-radius:6px;background:#f2792b;color:#160c04;font-weight:700;cursor:pointer}
.ok{color:#3ddc97}.err{color:#ff7b7b}.warn{color:#f6b942}small{color:#6d7476}code{background:#18222a;padding:1px 6px;border-radius:4px}
li{margin:4px 0;word-break:break-word}
</style>
</head>
<body><main>
<h1>Kinora — o‘rnatish</h1>

<div class="card">
  <strong>Ma’lumotlar bazasi:</strong>
  <?php if ($dbInfo['ok']): ?>
    <span class="ok">ulandi</span> — <?= h($dbInfo['name']) ?> (MySQL <?= h($dbInfo['version']) ?>), jadvallar: <?= (int)$dbInfo['tables'] ?>
    <?php if (stripos($dbInfo['version'], 'mariadb') === false && version_compare(preg_replace('/[^0-9.].*$/', '', $dbInfo['version']), '8.0.17', '<')): ?>
      <p class="warn">Diqqat: yani-baza.sql MySQL 8.0.17+ talab qiladi (CHECK, multi-valued index). Bu serverda xato berishi mumkin.</p>
    <?php endif; ?>
  <?php else: ?>
    <span class="err">ulanmadi</span><br><small><?= h($dbInfo['error']) ?></small>
    <p>api/config.php dagi DB_NAME, DB_USER, DB_PASS, DB_HOST qiymatlarini hosting panelidagi bilan solishtiring.</p>
  <?php endif; ?>
</div>

<?php if ($log): ?>
<div class="card"><ul>
  <?php foreach ($log as [$t, $m]): ?><li class="<?= h($t) ?>"><?= h($m) ?></li><?php endforeach; ?>
</ul></div>
<?php endif; ?>

<?php if ($done): ?>
  <div class="card"><p class="ok"><strong>Tayyor!</strong></p>
  <p>Endi <code>api/install.php</code> faylini serverdan o‘chiring. Saytga admin email va parol bilan kiring — profil menyusida “Admin panel” paydo bo‘ladi.</p></div>
<?php elseif ($locked): ?>
  <div class="card"><p class="warn">O‘rnatish allaqachon bajarilgan. Qayta o‘rnatish uchun <code>api/storage/installed.lock</code> faylini o‘chiring. Ishingiz bo‘lmasa <code>api/install.php</code> ni o‘chiring.</p></div>
<?php else: ?>
<form method="post" class="card" autocomplete="off">
  <label>O‘rnatish kaliti (api/config.php → INSTALL_KEY)</label>
  <input type="password" name="key" required>

  <div class="check"><input type="checkbox" name="schema" value="1" id="s" <?= ($dbInfo['tables'] ?? 0) ? '' : 'checked' ?>>
    <label for="s" style="margin:0;color:inherit">Asosiy sxema — <code>yani-baza.sql</code><br><small class="warn">Mavjud jadvallarni O‘CHIRIB qayta yaratadi. Baza bo‘sh bo‘lsa belgilang.</small></label></div>
  <div class="check"><input type="checkbox" checked disabled id="q"><label for="q" style="margin:0;color:inherit">Qo‘shimchalar — <code>yani-baza-qoshimcha.sql</code> <small>(har doim, xavfsiz)</small></label></div>
  <div class="check"><input type="checkbox" name="demo" value="1" id="d" checked>
    <label for="d" style="margin:0;color:inherit">40 ta sinov anime — <code>test-anime.sql</code><br><small>Keyin admin paneldan o‘chirish yoki tahrirlash mumkin.</small></label></div>

  <label>Admin ismi</label><input type="text" name="name" value="Admin">
  <label>Admin email</label><input type="email" name="email" required>
  <label>Admin paroli (kamida 8 belgi)</label><input type="password" name="password" minlength="8" required>
  <button>O‘rnatish</button>
</form>
<?php endif; ?>
</main></body></html>
