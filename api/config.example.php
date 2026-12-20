<?php
/**
 * Hosting sozlamalari. Nusxa oling: config.example.php -> config.php va qiymatlarni to'ldiring.
 * (PHP fayl brauzerga matn sifatida chiqmaydi — .env dan xavfsizroq.)
 */
return [
    // MySQL — hosting panelidagi "Ma'lumotlar bazalari" bo'limidan
    'DB_HOST' => 'localhost',
    'DB_PORT' => '3306',
    'DB_NAME' => 'baza_nomi',
    'DB_USER' => 'foydalanuvchi',
    'DB_PASS' => 'parol',

    // Rasmlar manzili. '/' — sayt Vercel orqali ochilganda /uploads/... yo'li Vercel rewrite bilan shu serverga boradi.
    // To'liq domen ham yozish mumkin: 'https://domen.uz/kino'
    'MEDIA_BASE_URL' => '/',

    // API Vercel rewrite orqasida: haqiqiy IP X-Forwarded-For dan olinadi (login urinishlari cheklovi uchun)
    'TRUST_PROXY' => '1',

    // Frontend boshqa domendan to'g'ridan-to'g'ri murojaat qilsa (VITE_API_URL), shu domenlar ruxsat etiladi
    'CORS_ORIGINS' => '',

    // install.php uchun bir martalik kalit (uzun tasodifiy satr)
    'INSTALL_KEY' => 'shu-yerga-uzun-tasodifiy-kalit',

    'SHOW_ADULT' => '0',
    'REQUIRE_EMAIL_VERIFICATION' => '0',
];
