#!/usr/bin/env bash
# Hosting uchun paket: deploy-out/kino-backend.zip
#   kino/  -> hostingdagi  www/<domen>/kino/  papkasiga yuklanadi
#   sql/   -> phpMyAdmin orqali import (install.php ishlamasa)
# config.php bo'lsa (deploy/config.php, git'ga kirmaydi) paketga qo'shiladi.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=deploy-out
rm -rf "$OUT" && mkdir -p "$OUT/kino/api/storage/sql" "$OUT/kino/uploads" "$OUT/sql"
cp -r api/index.php api/install.php api/config.example.php api/.htaccess api/lib "$OUT/kino/api/"
cp api/storage/.htaccess "$OUT/kino/api/storage/"
cp -r uploads/demo uploads/.htaccess "$OUT/kino/uploads/"
cp deploy/root.htaccess "$OUT/kino/.htaccess"
for f in yani-baza yani-baza-qoshimcha test-anime; do cp "database/$f.sql" "$OUT/kino/api/storage/sql/"; cp "database/$f.sql" "$OUT/sql/"; done
[ -f deploy/config.php ] && cp deploy/config.php "$OUT/kino/api/config.php"
[ -f deploy/OQING.txt ] && cp deploy/OQING.txt "$OUT/"
(cd "$OUT" && zip -qr ../kino-backend.zip . -x '*.DS_Store')
echo "kino-backend.zip tayyor"
