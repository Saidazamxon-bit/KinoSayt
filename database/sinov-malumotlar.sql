-- =====================================================================
-- sinov-malumotlar.sql — FAQAT lokal sinov uchun namunaviy yozuvlar.
-- Haqiqiy (production) bazaga import QILMANG: bu soxta anime va qismlar.
-- yani-baza.sql va yani-baza-qoshimcha.sql dan keyin ishlatiladi.
-- =====================================================================
SET NAMES utf8mb4;
SET time_zone = '+00:00';

INSERT INTO `studios` (`anilist_id`, `slug`, `name`, `is_animation_studio`) VALUES
  (900001, 'sinov-studiya', 'Sinov Studiya', 1);

INSERT INTO `anime` (`slug`, `title_uz`, `title_orig`, `title_romaji`, `description`, `year`, `type`, `status`, `rating`,
                     `views`, `audio_lang`, `franchise_key`, `season_number`, `is_featured`, `is_premium`, `trailer_url`) VALUES
  ('olov-qalbi',        'Olov qalbi',        '炎の心',   'Honoo no Kokoro',   'Yosh qilichboz oilasini qutqarish uchun yovuz ruhlarga qarshi yo''lga chiqadi.', 2024, 'serial', 'ongoing',   8.7, 5400, 'uzb',  'olov-qalbi', 1, 1, 0, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
  ('olov-qalbi-2-fasl', 'Olov qalbi 2-fasl', '炎の心 2', 'Honoo no Kokoro 2', 'Ikkinchi faslda qahramon yangi ittifoqchilar va kuchliroq dushmanlarga duch keladi.', 2025, 'serial', 'ongoing', 8.9, 4100, 'uzb', 'olov-qalbi', 2, 0, 1, NULL),
  ('yulduz-yoli',       'Yulduz yo''li',     '星の道',   'Hoshi no Michi',    'Kosmik kema ekipaji uzoq galaktikada yo''qolgan sayyorani izlaydi.', 2023, 'serial', 'completed', 8.2, 3200, 'sub', NULL, NULL, 1, 0, NULL),
  ('jim-orol',          'Jim orol',          '静かな島', 'Shizuka na Shima',  'Orolga ko''chib kelgan qiz qishloq sirlarini ochadi.', 2022, 'film', 'completed', 7.9, 2600, 'both', NULL, NULL, 1, 0, NULL),
  ('maktab-sehrgarlari','Maktab sehrgarlari','魔法学校', 'Mahou Gakkou',      'Sehr maktabidagi do''stlar kundalik hayoti va sarguzashtlari.', 2026, 'serial', 'ongoing', 7.4, 900, 'uzb', NULL, NULL, 0, 0, NULL);

INSERT INTO `anime_genres` (`anime_id`, `genre_id`)
SELECT a.id, g.id FROM anime a JOIN genres g ON
  (a.slug LIKE 'olov-qalbi%'     AND g.slug IN ('action','fantasy','drama')) OR
  (a.slug = 'yulduz-yoli'        AND g.slug IN ('sci-fi','adventure')) OR
  (a.slug = 'jim-orol'           AND g.slug IN ('mystery','drama')) OR
  (a.slug = 'maktab-sehrgarlari' AND g.slug IN ('comedy','fantasy','slice-of-life'));

INSERT INTO `anime_studios` (`anime_id`, `studio_id`, `is_main`)
SELECT a.id, s.id, 1 FROM anime a JOIN studios s ON s.slug = 'sinov-studiya';

-- Qismlar: e'lon qilingan + kelajakda chiqadigan (jadval sahifasi uchun).
-- Eslatma: episodes triggerlari anime jadvalini yangilaydi, shuning uchun
-- "INSERT INTO episodes ... SELECT ... FROM anime" ishlamaydi (MySQL 1442).
-- ID'lar avval vaqtinchalik jadvalga olinadi.
DROP TEMPORARY TABLE IF EXISTS `tmp_anime`;
CREATE TEMPORARY TABLE `tmp_anime` AS SELECT `id`, `slug`, `type` FROM `anime`;

INSERT INTO `episodes` (`anime_id`, `number`, `title`, `duration_sec`, `published_at`)
SELECT a.id, n.n, CONCAT(n.n, '-qism'), 1440, UTC_TIMESTAMP() - INTERVAL (20 - n.n) DAY
  FROM tmp_anime a
  JOIN (SELECT 1 n UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5 UNION SELECT 6) n
 WHERE a.type = 'serial';

INSERT INTO `episodes` (`anime_id`, `number`, `title`, `duration_sec`, `published_at`)
SELECT a.id, 7, '7-qism', 1440, UTC_TIMESTAMP() + INTERVAL 2 DAY FROM tmp_anime a WHERE a.slug IN ('olov-qalbi-2-fasl', 'maktab-sehrgarlari');

INSERT INTO `episodes` (`anime_id`, `number`, `title`, `duration_sec`, `published_at`)
SELECT a.id, 1, 'Film', 6300, UTC_TIMESTAMP() - INTERVAL 30 DAY FROM tmp_anime a WHERE a.type = 'film';

-- Ochiq sinov oqimi (HLS)
INSERT INTO `video_sources` (`episode_id`, `provider`, `audio_lang`, `url`, `quality`, `mime_type`)
SELECT e.id, 'direct', 'uzb', 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', 'auto', 'application/x-mpegURL'
  FROM episodes e WHERE e.published_at <= UTC_TIMESTAMP();

DROP TEMPORARY TABLE IF EXISTS `tmp_anime`;
