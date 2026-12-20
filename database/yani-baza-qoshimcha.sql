-- =====================================================================
-- yani-baza-qoshimcha.sql  —  c4304_mediayuifilm uchun qo'shimchalar
--
-- yani-baza.sql dan KEYIN import qiling. Hech narsa o'chirilmaydi,
-- mavjud ma'lumotlar saqlanadi; faylni qayta-qayta ishga tushirish xavfsiz.
--
-- Qo'shiladi:
--   1. users        — profil maydonlari (avatar, bio, mamlakat, til) va is_admin
--   2. anime        — treyler, premium, bosh sahifa slayderi belgisi
--   3. episodes     — tavsif, kadr rasmi, premium belgisi
--   4. video_subtitles  — qism subtitrlari (WebVTT)
--   5. contact_messages — "Aloqa" formasi xabarlari
--   6. subscriptions    — Premium obunalar
--   7. genres       — o'zbekcha janr nomlari (bo'sh bo'lsa to'ldiriladi)
--   8. trg_anime_bu — yangi ustunlar tahrirda ham updated_at ni yangilaydi
-- =====================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- ---------------------------------------------------------------------
-- Yordamchi: ustun/indeks yo'q bo'lsagina qo'shadi (MySQL 8 da
-- "ADD COLUMN IF NOT EXISTS" yo'q).
-- ---------------------------------------------------------------------
DROP PROCEDURE IF EXISTS `kn_add_column`;
DROP PROCEDURE IF EXISTS `kn_add_index`;

DELIMITER $$
CREATE PROCEDURE `kn_add_column`(IN p_table VARCHAR(64), IN p_column VARCHAR(64), IN p_ddl TEXT)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = p_table AND COLUMN_NAME = p_column
  ) THEN
    SET @kn_sql = CONCAT('ALTER TABLE `', p_table, '` ADD COLUMN ', p_ddl);
    PREPARE kn_stmt FROM @kn_sql;
    EXECUTE kn_stmt;
    DEALLOCATE PREPARE kn_stmt;
  END IF;
END$$

CREATE PROCEDURE `kn_add_index`(IN p_table VARCHAR(64), IN p_index VARCHAR(64), IN p_ddl TEXT)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = p_table AND INDEX_NAME = p_index
  ) THEN
    SET @kn_sql = CONCAT('ALTER TABLE `', p_table, '` ADD ', p_ddl);
    PREPARE kn_stmt FROM @kn_sql;
    EXECUTE kn_stmt;
    DEALLOCATE PREPARE kn_stmt;
  END IF;
END$$
DELIMITER ;

-- ---------------------------------------------------------------------
-- 1. users: sayt profil sahifasi ishlatadigan maydonlar
-- ---------------------------------------------------------------------
CALL kn_add_column('users', 'avatar_key', "`avatar_key` VARCHAR(20) NOT NULL DEFAULT 'crimson' COMMENT 'tayyor avatar rangi (avatar_url bo''lmasa)' AFTER `avatar_url`");
CALL kn_add_column('users', 'bio',        "`bio` VARCHAR(280) NOT NULL DEFAULT '' AFTER `avatar_key`");
CALL kn_add_column('users', 'country',    "`country` VARCHAR(80) NOT NULL DEFAULT '' AFTER `bio`");
CALL kn_add_column('users', 'language',   "`language` VARCHAR(10) NOT NULL DEFAULT 'uz-UZ' AFTER `country`");
CALL kn_add_column('users', 'is_admin',   "`is_admin` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 = admin panelga kira oladi' AFTER `is_active`");

-- ---------------------------------------------------------------------
-- 2. anime
-- ---------------------------------------------------------------------
CALL kn_add_column('anime', 'trailer_url', "`trailer_url` VARCHAR(500) NULL COMMENT 'YouTube havola yoki video ID' AFTER `backdrop`");
CALL kn_add_column('anime', 'is_premium',  "`is_premium` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 = faqat Premium obunachilar uchun' AFTER `is_adult`");
CALL kn_add_column('anime', 'is_featured', "`is_featured` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 = bosh sahifa slayderida' AFTER `is_premium`");
CALL kn_add_index('anime', 'idx_anime_pub_featured', "KEY `idx_anime_pub_featured` (`is_published`, `is_featured`, `views`)");

-- ---------------------------------------------------------------------
-- 3. episodes
-- ---------------------------------------------------------------------
CALL kn_add_column('episodes', 'description', "`description` TEXT NULL AFTER `title`");
CALL kn_add_column('episodes', 'thumbnail',   "`thumbnail` VARCHAR(500) NULL COMMENT 'qism kadri (rasm yo''li yoki URL)' AFTER `description`");
CALL kn_add_column('episodes', 'is_premium',  "`is_premium` TINYINT(1) NOT NULL DEFAULT 0 AFTER `duration_sec`");

-- ---------------------------------------------------------------------
-- 4. Subtitrlar (WebVTT). Bitta qismga bir nechta til.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `video_subtitles` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `episode_id` INT UNSIGNED NOT NULL,
  `lang`       VARCHAR(10)  NOT NULL DEFAULT 'uz' COMMENT 'uz, ru, en ...',
  `label`      VARCHAR(40)  NOT NULL DEFAULT 'O''zbekcha',
  `url`        VARCHAR(1000) NOT NULL COMMENT '.vtt fayl',
  `is_default` TINYINT(1)   NOT NULL DEFAULT 0,
  `sort_order` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_subs_episode_lang` (`episode_id`, `lang`),
  CONSTRAINT `fk_subs_episode` FOREIGN KEY (`episode_id`) REFERENCES `episodes` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 5. Aloqa formasi
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `contact_messages` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`    INT UNSIGNED NULL,
  `name`       VARCHAR(80)  NOT NULL,
  `email`      VARCHAR(190) NOT NULL,
  `topic`      VARCHAR(40)  NOT NULL DEFAULT 'general',
  `message`    TEXT         NOT NULL,
  `ip_address` VARCHAR(45)  NULL,
  `is_read`    TINYINT(1)   NOT NULL DEFAULT 0,
  `created_at` DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_contact_unread` (`is_read`, `created_at`),
  CONSTRAINT `fk_contact_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 6. Premium obunalar. To'lov tizimi (Payme, Click ...) callback'i
--    status='active' va expires_at ni yozadi.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `subscriptions` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`     INT UNSIGNED NOT NULL,
  `plan`        ENUM('monthly','yearly') NOT NULL DEFAULT 'monthly',
  `status`      ENUM('pending','active','expired','cancelled') NOT NULL DEFAULT 'pending',
  `amount`      INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'so''mda',
  `provider`    VARCHAR(30)  NULL COMMENT 'payme, click, manual ...',
  `external_id` VARCHAR(100) NULL COMMENT 'to''lov tizimidagi tranzaksiya ID',
  `starts_at`   DATETIME NULL,
  `expires_at`  DATETIME NULL,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_subs_provider_ext` (`provider`, `external_id`),
  KEY `idx_subs_user_active` (`user_id`, `status`, `expires_at`),
  CONSTRAINT `fk_subscriptions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 7. Janrlar (AniList nomlari bilan). Mavjud janr o'zgarmaydi,
--    faqat o'zbekcha nomi bo'sh bo'lsa to'ldiriladi.
-- ---------------------------------------------------------------------
INSERT INTO `genres` (`slug`, `name`, `name_uz`, `anilist_name`) VALUES
  ('action',        'Action',        'Jangari',          'Action'),
  ('adventure',     'Adventure',     'Sarguzasht',       'Adventure'),
  ('comedy',        'Comedy',        'Komediya',         'Comedy'),
  ('drama',         'Drama',         'Drama',            'Drama'),
  ('ecchi',         'Ecchi',         'Ecchi',            'Ecchi'),
  ('fantasy',       'Fantasy',       'Fantastika',       'Fantasy'),
  ('horror',        'Horror',        'Qo''rqinchli',     'Horror'),
  ('mahou-shoujo',  'Mahou Shoujo',  'Sehrgar qizlar',   'Mahou Shoujo'),
  ('mecha',         'Mecha',         'Mexa',             'Mecha'),
  ('music',         'Music',         'Musiqiy',          'Music'),
  ('mystery',       'Mystery',       'Detektiv',         'Mystery'),
  ('psychological', 'Psychological', 'Psixologik',       'Psychological'),
  ('romance',       'Romance',       'Romantik',         'Romance'),
  ('sci-fi',        'Sci-Fi',        'Ilmiy-fantastik',  'Sci-Fi'),
  ('slice-of-life', 'Slice of Life', 'Kundalik hayot',   'Slice of Life'),
  ('sports',        'Sports',        'Sport',            'Sports'),
  ('supernatural',  'Supernatural',  'G''ayritabiiy',    'Supernatural'),
  ('thriller',      'Thriller',      'Triller',          'Thriller')
ON DUPLICATE KEY UPDATE `name_uz` = COALESCE(`name_uz`, VALUES(`name_uz`));

-- ---------------------------------------------------------------------
-- 8. trg_anime_bu: yangi ustunlar ham "tahrir" hisoblanadi
-- ---------------------------------------------------------------------
DROP TRIGGER IF EXISTS `trg_anime_bu`;
DELIMITER $$
CREATE TRIGGER `trg_anime_bu` BEFORE UPDATE ON `anime` FOR EACH ROW
BEGIN
  IF NOT (
       OLD.`slug`           <=> NEW.`slug`
   AND OLD.`anilist_id`     <=> NEW.`anilist_id`
   AND OLD.`mal_id`         <=> NEW.`mal_id`
   AND OLD.`tensei_id`      <=> NEW.`tensei_id`
   AND OLD.`title_uz`       <=> NEW.`title_uz`
   AND OLD.`title_orig`     <=> NEW.`title_orig`
   AND OLD.`title_romaji`   <=> NEW.`title_romaji`
   AND OLD.`title_english`  <=> NEW.`title_english`
   AND OLD.`synonyms`       <=> NEW.`synonyms`
   AND OLD.`description`    <=> NEW.`description`
   AND OLD.`year`           <=> NEW.`year`
   AND OLD.`type`           <=> NEW.`type`
   AND OLD.`status`         <=> NEW.`status`
   AND OLD.`rating`         <=> NEW.`rating`
   AND OLD.`poster`         <=> NEW.`poster`
   AND OLD.`backdrop`       <=> NEW.`backdrop`
   AND OLD.`trailer_url`    <=> NEW.`trailer_url`
   AND OLD.`is_published`   <=> NEW.`is_published`
   AND OLD.`is_adult`       <=> NEW.`is_adult`
   AND OLD.`is_premium`     <=> NEW.`is_premium`
   AND OLD.`is_featured`    <=> NEW.`is_featured`
   AND OLD.`audio_lang`     <=> NEW.`audio_lang`
   AND OLD.`seasons_count`  <=> NEW.`seasons_count`
   AND OLD.`franchise_key`  <=> NEW.`franchise_key`
   AND OLD.`season_number`  <=> NEW.`season_number`
  ) THEN
    SET NEW.`updated_at` = UTC_TIMESTAMP();
  END IF;
END$$
DELIMITER ;

DROP PROCEDURE IF EXISTS `kn_add_column`;
DROP PROCEDURE IF EXISTS `kn_add_index`;

-- Tugadi.
