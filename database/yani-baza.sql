-- =====================================================================
-- yani-baza.sql  —  c4304_mediayuifilm (YuiFilm)
-- MySQL 8.0.16+ (CHECK va multi-valued index uchun 8.0.17+ tavsiya)
-- Engine: InnoDB, charset: utf8mb4, collation: utf8mb4_unicode_ci
-- Vaqt: barcha DATETIME qiymatlari UTC. Har bir PHP ulanishida:
--       SET time_zone = '+00:00';
--
-- DIQQAT: bu fayl mavjud jadvallarni O'CHIRADI (DROP). Ishga tushirishdan
--         oldin bazaning backup nusxasini oling. Bo'sh bazaga import qiling.
-- =====================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';
SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';

-- ---------------------------------------------------------------------
-- 0. Eski obyektlarni tozalash (idempotent)
-- ---------------------------------------------------------------------
DROP EVENT IF EXISTS `ev_recount_scheduled`;
DROP EVENT IF EXISTS `ev_cleanup_login_attempts`;
DROP EVENT IF EXISTS `ev_cleanup_sessions`;

DROP VIEW IF EXISTS `v_video_sources_full`;
DROP VIEW IF EXISTS `v_sitemap_episodes`;
DROP VIEW IF EXISTS `v_sitemap_anime`;
DROP VIEW IF EXISTS `v_episodes_full`;
DROP VIEW IF EXISTS `v_api_episode_play`;
DROP VIEW IF EXISTS `v_api_episodes`;
DROP VIEW IF EXISTS `v_api_anime_detail`;
DROP VIEW IF EXISTS `v_api_anime_card`;
DROP VIEW IF EXISTS `v_anime_catalog`;

DROP PROCEDURE IF EXISTS `sp_recount_anime`;
DROP PROCEDURE IF EXISTS `sp_sync_watchlist_completed`;

DROP TABLE IF EXISTS `watch_skips`;
DROP TABLE IF EXISTS `watch_history`;
DROP TABLE IF EXISTS `watchlists`;
DROP TABLE IF EXISTS `video_sources`;
DROP TABLE IF EXISTS `user_sessions`;
DROP TABLE IF EXISTS `login_attempts`;
DROP TABLE IF EXISTS `slug_redirects`;
DROP TABLE IF EXISTS `seo_meta`;
DROP TABLE IF EXISTS `anime_characters`;
DROP TABLE IF EXISTS `anime_staff`;
DROP TABLE IF EXISTS `anime_studios`;
DROP TABLE IF EXISTS `anime_genres`;
DROP TABLE IF EXISTS `episodes`;
DROP TABLE IF EXISTS `anime`;
DROP TABLE IF EXISTS `characters`;
DROP TABLE IF EXISTS `staff`;
DROP TABLE IF EXISTS `studios`;
DROP TABLE IF EXISTS `genres`;
DROP TABLE IF EXISTS `users`;

-- ---------------------------------------------------------------------
-- 1. Lug'at jadvallari
-- ---------------------------------------------------------------------

CREATE TABLE `genres` (
  `id`           SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug`         VARCHAR(60)  NOT NULL,
  `name`         VARCHAR(100) NOT NULL,
  `name_uz`      VARCHAR(100) NULL,
  `anilist_name` VARCHAR(100) NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_genres_slug` (`slug`),
  UNIQUE KEY `uk_genres_anilist_name` (`anilist_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `studios` (
  `id`                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `anilist_id`          INT UNSIGNED NOT NULL,
  `slug`                VARCHAR(190) NOT NULL COMMENT 'studio sahifasi URL i',
  `name`                VARCHAR(255) NOT NULL,
  `is_animation_studio` TINYINT(1) NOT NULL DEFAULT 0,
  `favourites`          INT UNSIGNED NULL,
  `site_url`            VARCHAR(500) NULL,
  `created_at`          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_studios_anilist` (`anilist_id`),
  UNIQUE KEY `uk_studios_slug` (`slug`),
  KEY `idx_studios_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `staff` (
  `id`                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `anilist_id`         INT UNSIGNED NOT NULL,
  `name_full`          VARCHAR(255) NOT NULL,
  `name_first`         VARCHAR(150) NULL,
  `name_middle`        VARCHAR(150) NULL,
  `name_last`          VARCHAR(150) NULL,
  `name_native`        VARCHAR(255) NULL,
  `name_alternative`   JSON NULL,
  `language`           VARCHAR(30) NULL COMMENT 'asosiy til: JAPANESE, ENGLISH ...',
  `image_large`        VARCHAR(500) NULL,
  `image_medium`       VARCHAR(500) NULL,
  `image_local`        VARCHAR(255) NULL COMMENT 'serverga yuklab olingan nusxa yo''li',
  `description`        MEDIUMTEXT NULL,
  `primary_occupations` JSON NULL,
  `gender`             VARCHAR(30) NULL,
  `birth_year`         SMALLINT UNSIGNED NULL,
  `birth_month`        TINYINT UNSIGNED NULL,
  `birth_day`          TINYINT UNSIGNED NULL,
  `death_year`         SMALLINT UNSIGNED NULL,
  `death_month`        TINYINT UNSIGNED NULL,
  `death_day`          TINYINT UNSIGNED NULL,
  `age`                TINYINT UNSIGNED NULL,
  `years_active_start` SMALLINT UNSIGNED NULL,
  `years_active_end`   SMALLINT UNSIGNED NULL,
  `home_town`          VARCHAR(255) NULL,
  `blood_type`         VARCHAR(10) NULL,
  `favourites`         INT UNSIGNED NULL,
  `site_url`           VARCHAR(500) NULL,
  `synced_at`          TIMESTAMP NULL DEFAULT NULL,
  `created_at`         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_staff_anilist` (`anilist_id`),
  KEY `idx_staff_name` (`name_full`),
  KEY `idx_staff_favourites` (`favourites`),
  KEY `idx_staff_occupations` ((CAST(`primary_occupations` AS CHAR(100) ARRAY))),
  KEY `idx_staff_alt_names` ((CAST(`name_alternative` AS CHAR(255) ARRAY))),
  CONSTRAINT `chk_staff_alt_names` CHECK (`name_alternative` IS NULL OR JSON_TYPE(`name_alternative`) = 'ARRAY'),
  CONSTRAINT `chk_staff_occupations` CHECK (`primary_occupations` IS NULL OR JSON_TYPE(`primary_occupations`) = 'ARRAY')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `characters` (
  `id`               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `anilist_id`       INT UNSIGNED NULL,
  `tensei_id`        VARCHAR(64) NULL COMMENT 'Tensei character id',
  `name`             VARCHAR(255) NOT NULL COMMENT 'Asosiy ism (lotin/o''zbek)',
  `name_native`      VARCHAR(255) NULL COMMENT 'Yaponcha asl ism',
  `name_alternative` JSON NULL,
  `description`      TEXT NULL COMMENT 'Qisqa tavsif / epithet',
  `age`              VARCHAR(40) NULL,
  `gender`           VARCHAR(30) NULL,
  `image_url`        VARCHAR(500) NULL COMMENT 'Manba URL (referens)',
  `image_local`      VARCHAR(500) NOT NULL COMMENT 'Hostingdagi yo''l — majburiy',
  `voice_actors`     JSON NULL,
  `favourites`       INT UNSIGNED NULL,
  `created_at`       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_characters_anilist` (`anilist_id`),
  UNIQUE KEY `uk_characters_tensei` (`tensei_id`),
  KEY `idx_characters_name` (`name`),
  CONSTRAINT `chk_characters_alt` CHECK (`name_alternative` IS NULL OR JSON_TYPE(`name_alternative`) = 'ARRAY'),
  CONSTRAINT `chk_characters_va`  CHECK (`voice_actors` IS NULL OR JSON_TYPE(`voice_actors`) = 'ARRAY')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. Foydalanuvchilar
--    Parol: password_hash() (bcrypt/argon2id) natijasi — tuz (salt) uning
--    ichida saqlanadi, alohida salt ustuni kerak emas.
--    Kirish usullari: Google (google_sub), Telegram (telegram_id), parol.
-- ---------------------------------------------------------------------
CREATE TABLE `users` (
  `id`                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `google_sub`          VARCHAR(255) NULL COMMENT 'Google OIDC "sub" (barqaror ID)',
  `telegram_id`         BIGINT UNSIGNED NULL,
  `telegram_username`   VARCHAR(64) NULL,
  `email`               VARCHAR(190) NULL,
  `password_hash`       VARCHAR(255) NULL COMMENT 'password_hash() natijasi; NULL = parol yo''q',
  `password_updated_at` DATETIME NULL,
  `email_verified_at`   DATETIME NULL COMMENT 'parol bilan kirishdan oldin email tasdiqlangan bo''lishi kerak',
  `failed_login_count`  SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'ketma-ket xato parollar; muvaffaqiyatda 0',
  `locked_until`        DATETIME NULL COMMENT 'brute-force qulfi: shu vaqtgacha kirish taqiqlangan',
  `display_name`        VARCHAR(100) NOT NULL,
  `avatar_url`          VARCHAR(500) NULL,
  `is_active`           TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `last_login_at`       DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_users_google_sub` (`google_sub`),
  UNIQUE KEY `uk_users_telegram_id` (`telegram_id`),
  UNIQUE KEY `uk_users_email` (`email`),
  KEY `idx_users_last_login` (`last_login_at`),
  CONSTRAINT `chk_users_has_auth` CHECK (
    `google_sub` IS NOT NULL OR `telegram_id` IS NOT NULL OR `password_hash` IS NOT NULL
  ),
  CONSTRAINT `chk_users_pwd_needs_email` CHECK (`password_hash` IS NULL OR `email` IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 3. Anime (har bir fasl = alohida anime yozuvi; seasons jadvali yo'q)
-- ---------------------------------------------------------------------
CREATE TABLE `anime` (
  `id`                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug`               VARCHAR(190) NOT NULL,
  `anilist_id`         INT UNSIGNED NULL,
  `mal_id`             INT UNSIGNED NULL,
  `tensei_id`          VARCHAR(64) NULL COMMENT 'Tensei anime id',
  `title_uz`           VARCHAR(255) NOT NULL,
  `title_orig`         VARCHAR(255) NULL,
  `title_romaji`       VARCHAR(255) NULL,
  `title_english`      VARCHAR(255) NULL,
  `synonyms`           JSON NULL COMMENT 'muqobil nomlar: JSON massiv',
  `description`        TEXT NULL,
  `year`               SMALLINT UNSIGNED NULL COMMENT 'birinchi chiqqan yil',
  `type`               ENUM('serial','film','ona','ova','special') NOT NULL DEFAULT 'serial',
  `status`             ENUM('ongoing','completed','upcoming') NOT NULL DEFAULT 'ongoing',
  `rating`             DECIMAL(3,1) NULL,
  `poster`             VARCHAR(255) NULL,
  `backdrop`           VARCHAR(255) NULL,
  `views`              INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'views++ har so''rovda emas: PHP da buferlab batch yangilang',
  `is_published`       TINYINT(1) NOT NULL DEFAULT 1,
  `is_adult`           TINYINT(1) NOT NULL DEFAULT 0 COMMENT '18+ kontent',
  `audio_lang`         ENUM('sub','uzb','both') NOT NULL DEFAULT 'sub' COMMENT 'sub = subtitr, uzb = o''zbekcha ovoz, both = ikkalasi',
  `seasons_count`      SMALLINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'doim 1: har bir anime yozuvi = alohida fasl',
  `episodes_count`     INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'FAQAT e''lon qilingan qismlar (sp_recount_anime yuritadi)',
  `content_updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'qism/fasl qo''shilgan, o''zgargan yoki chiqqan oxirgi vaqt',
  `created_at`         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'tahrirda yangilanadi (trg_anime_bu); views/count bump qilmaydi',
  `franchise_key`      VARCHAR(190) NULL,
  `season_number`      SMALLINT UNSIGNED NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_anime_slug` (`slug`),
  UNIQUE KEY `uk_anime_anilist` (`anilist_id`),
  UNIQUE KEY `uk_anime_tensei` (`tensei_id`),
  KEY `idx_anime_mal` (`mal_id`),
  KEY `idx_anime_pub_year` (`is_published`, `year`),
  KEY `idx_anime_pub_views` (`is_published`, `views`),
  KEY `idx_anime_pub_rating` (`is_published`, `rating`),
  KEY `idx_anime_pub_created` (`is_published`, `created_at`),
  KEY `idx_anime_pub_content_updated` (`is_published`, `content_updated_at`),
  KEY `idx_anime_pub_status_content_updated` (`is_published`, `status`, `content_updated_at`),
  KEY `idx_anime_pub_type_views` (`is_published`, `type`, `views`),
  KEY `idx_anime_pub_adult_views` (`is_published`, `is_adult`, `views`),
  KEY `idx_anime_pub_adult_year` (`is_published`, `is_adult`, `year`),
  KEY `idx_anime_franchise` (`franchise_key`),
  KEY `idx_anime_synonyms` ((CAST(`synonyms` AS CHAR(255) ARRAY))),
  FULLTEXT KEY `ft_anime_titles` (`title_uz`, `title_orig`, `title_romaji`, `title_english`),
  CONSTRAINT `chk_anime_rating`   CHECK (`rating` IS NULL OR `rating` BETWEEN 0 AND 10),
  CONSTRAINT `chk_anime_year`     CHECK (`year` IS NULL OR `year` BETWEEN 1900 AND 2100),
  CONSTRAINT `chk_anime_seasons`  CHECK (`seasons_count` >= 1),
  CONSTRAINT `chk_anime_synonyms` CHECK (`synonyms` IS NULL OR JSON_TYPE(`synonyms`) = 'ARRAY')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 4. Qismlar
--    published_at: NULL = draft; kelajak sana = rejalashtirilgan.
--    UNIQUE (id, anime_id) — watch_history uchun composite FK (yaxlitlik).
-- ---------------------------------------------------------------------
CREATE TABLE `episodes` (
  `id`           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `anime_id`     INT UNSIGNED NOT NULL,
  `number`       DECIMAL(6,1) NOT NULL COMMENT 'anime ichidagi tartib raqami (12.5 = recap)',
  `kind`         ENUM('episode','part','special','ova','recap') NOT NULL DEFAULT 'episode',
  `title`        VARCHAR(255) NULL,
  `duration_sec` INT UNSIGNED NULL COMMENT 'yagona manba',
  `published_at` DATETIME NULL COMMENT 'NULL = draft; kelajak = rejalashtirilgan',
  `updated_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_episodes_anime_number` (`anime_id`, `number`),
  UNIQUE KEY `uk_episodes_id_anime` (`id`, `anime_id`),
  KEY `idx_episodes_published` (`published_at`),
  KEY `idx_episodes_anime_published` (`anime_id`, `published_at`),
  CONSTRAINT `fk_episodes_anime` FOREIGN KEY (`anime_id`) REFERENCES `anime` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_episodes_number` CHECK (`number` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 5. Bog'lovchi jadvallar
-- ---------------------------------------------------------------------
CREATE TABLE `anime_genres` (
  `anime_id` INT UNSIGNED NOT NULL,
  `genre_id` SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (`anime_id`, `genre_id`),
  KEY `idx_anime_genres_genre` (`genre_id`),
  CONSTRAINT `fk_anime_genres_anime` FOREIGN KEY (`anime_id`) REFERENCES `anime` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_anime_genres_genre` FOREIGN KEY (`genre_id`) REFERENCES `genres` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `anime_studios` (
  `id`        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `anime_id`  INT UNSIGNED NOT NULL,
  `studio_id` INT UNSIGNED NOT NULL,
  `is_main`   TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_anime_studio` (`anime_id`, `studio_id`),
  KEY `idx_anime_studios_studio` (`studio_id`),
  CONSTRAINT `fk_anime_studios_anime`  FOREIGN KEY (`anime_id`)  REFERENCES `anime` (`id`)   ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_anime_studios_studio` FOREIGN KEY (`studio_id`) REFERENCES `studios` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `anime_staff` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `anime_id`   INT UNSIGNED NOT NULL,
  `staff_id`   INT UNSIGNED NOT NULL,
  `role`       VARCHAR(190) NOT NULL,
  `sort_order` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_anime_staff_role` (`anime_id`, `staff_id`, `role`),
  KEY `idx_anime_staff_staff` (`staff_id`),
  KEY `idx_anime_staff_sort` (`anime_id`, `sort_order`),
  CONSTRAINT `fk_anime_staff_anime` FOREIGN KEY (`anime_id`) REFERENCES `anime` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_anime_staff_staff` FOREIGN KEY (`staff_id`) REFERENCES `staff` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `anime_characters` (
  `id`           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `anime_id`     INT UNSIGNED NOT NULL,
  `character_id` INT UNSIGNED NOT NULL,
  `role`         ENUM('main','supporting','background') NOT NULL DEFAULT 'supporting',
  `sort_order`   SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '0 = eng muhim',
  `created_at`   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_anime_character` (`anime_id`, `character_id`),
  KEY `idx_ac_anime_sort` (`anime_id`, `sort_order`),
  KEY `idx_ac_character` (`character_id`),
  CONSTRAINT `fk_ac_anime`     FOREIGN KEY (`anime_id`)     REFERENCES `anime` (`id`)      ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_ac_character` FOREIGN KEY (`character_id`) REFERENCES `characters` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 6. SEO
--    Har bir yozuv FAQAT BITTA entitiga tegishli (anime/episode/genre/studio).
-- ---------------------------------------------------------------------
CREATE TABLE `seo_meta` (
  `id`               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `anime_id`         INT UNSIGNED NULL,
  `episode_id`       INT UNSIGNED NULL,
  `genre_id`         SMALLINT UNSIGNED NULL,
  `studio_id`        INT UNSIGNED NULL,
  `seo_title`        VARCHAR(120) NULL COMMENT 'NULL = shablon asosida',
  `meta_description` VARCHAR(200) NULL COMMENT 'NULL = shablon asosida',
  `keywords_json`    JSON NULL COMMENT 'JSON massiv: ["isekai","magic"]',
  `canonical_url`    VARCHAR(500) NULL COMMENT 'NULL = sahifaning o''zi',
  `og_title`         VARCHAR(120) NULL,
  `og_description`   VARCHAR(300) NULL,
  `og_image`         VARCHAR(500) NULL,
  `twitter_card`     ENUM('summary','summary_large_image') NULL,
  `is_indexable`     TINYINT(1) NOT NULL DEFAULT 1 COMMENT '0 = noindex (sitemap dan chiqadi)',
  `is_followable`    TINYINT(1) NOT NULL DEFAULT 1 COMMENT '0 = nofollow',
  `kw_count`         SMALLINT UNSIGNED GENERATED ALWAYS AS (IFNULL(JSON_LENGTH(`keywords_json`), 0)) VIRTUAL,
  `kw_primary`       VARCHAR(190) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(`keywords_json`, '$[0]'))) VIRTUAL,
  `created_at`       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_seo_anime` (`anime_id`),
  UNIQUE KEY `uk_seo_episode` (`episode_id`),
  UNIQUE KEY `uk_seo_genre` (`genre_id`),
  UNIQUE KEY `uk_seo_studio` (`studio_id`),
  KEY `idx_seo_kw_count` (`kw_count`),
  KEY `idx_seo_kw_primary` (`kw_primary`),
  KEY `idx_seo_keywords` ((CAST(`keywords_json` AS CHAR(190) ARRAY))),
  CONSTRAINT `fk_seo_anime`   FOREIGN KEY (`anime_id`)   REFERENCES `anime` (`id`)    ON DELETE CASCADE,
  CONSTRAINT `fk_seo_episode` FOREIGN KEY (`episode_id`) REFERENCES `episodes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_seo_genre`   FOREIGN KEY (`genre_id`)   REFERENCES `genres` (`id`)   ON DELETE CASCADE,
  CONSTRAINT `fk_seo_studio`  FOREIGN KEY (`studio_id`)  REFERENCES `studios` (`id`)  ON DELETE CASCADE,
  CONSTRAINT `chk_seo_single_target` CHECK (
    (`anime_id` IS NOT NULL) + (`episode_id` IS NOT NULL) + (`genre_id` IS NOT NULL) + (`studio_id` IS NOT NULL) = 1
  ),
  CONSTRAINT `chk_seo_keywords_array` CHECK (`keywords_json` IS NULL OR JSON_TYPE(`keywords_json`) = 'ARRAY'),
  CONSTRAINT `chk_seo_indexable`  CHECK (`is_indexable` IN (0, 1)),
  CONSTRAINT `chk_seo_followable` CHECK (`is_followable` IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 7. Slug redirect (301). Aylanma redirect: trg_slug_redirects_bi
--    yangi slug ni o'zi uchun redirect qilishga yo'l qo'ymaydi.
-- ---------------------------------------------------------------------
CREATE TABLE `slug_redirects` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `entity_type` ENUM('anime','genre','studio') NOT NULL,
  `anime_id`    INT UNSIGNED NULL,
  `genre_id`    SMALLINT UNSIGNED NULL,
  `studio_id`   INT UNSIGNED NULL,
  `old_slug`    VARCHAR(190) NOT NULL,
  `http_status` SMALLINT UNSIGNED NOT NULL DEFAULT 301,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_redirect_type_slug` (`entity_type`, `old_slug`),
  KEY `idx_redirect_anime` (`anime_id`),
  KEY `idx_redirect_genre` (`genre_id`),
  KEY `idx_redirect_studio` (`studio_id`),
  CONSTRAINT `fk_redirect_anime`  FOREIGN KEY (`anime_id`)  REFERENCES `anime` (`id`)   ON DELETE CASCADE,
  CONSTRAINT `fk_redirect_genre`  FOREIGN KEY (`genre_id`)  REFERENCES `genres` (`id`)  ON DELETE CASCADE,
  CONSTRAINT `fk_redirect_studio` FOREIGN KEY (`studio_id`) REFERENCES `studios` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_redirect_target` CHECK (
    (`entity_type` = 'anime'  AND `anime_id`  IS NOT NULL AND `genre_id` IS NULL     AND `studio_id` IS NULL) OR
    (`entity_type` = 'genre'  AND `genre_id`  IS NOT NULL AND `anime_id` IS NULL     AND `studio_id` IS NULL) OR
    (`entity_type` = 'studio' AND `studio_id` IS NOT NULL AND `anime_id` IS NULL     AND `genre_id` IS NULL)
  ),
  CONSTRAINT `chk_redirect_status` CHECK (`http_status` IN (301, 302, 307, 308))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 8. Video manbalari
--    audio_lang: sub (subtitr) / uzb (o'zbekcha ovoz) / both
--    Bitta qism uchun ham subtitr, ham dublyaj versiyasi bo'lishi mumkin.
-- ---------------------------------------------------------------------
CREATE TABLE `video_sources` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `episode_id` INT UNSIGNED NOT NULL,
  `provider`   ENUM('telegram','r2','s3','direct','embed') NOT NULL DEFAULT 'telegram',
  `audio_lang` ENUM('sub','uzb','both') NOT NULL DEFAULT 'sub',
  `url`        VARCHAR(1000) NOT NULL,
  `r2_path`    VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NULL COMMENT 'anime/<slug>/e{number}/',
  `quality`    VARCHAR(10) NOT NULL DEFAULT 'auto' COMMENT '1080p, 720p, 480p ...',
  `width`      SMALLINT UNSIGNED NULL,
  `height`     SMALLINT UNSIGNED NULL,
  `mime_type`  VARCHAR(60) NULL,
  `size_bytes` BIGINT UNSIGNED NULL,
  `file_name`  VARCHAR(255) NULL,
  `is_active`  TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'kichik = oldin (asosiy manba)',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_vs_episode_provider_quality_audio` (`episode_id`, `provider`, `quality`, `audio_lang`),
  UNIQUE KEY `uk_vs_r2_path_quality_audio` (`r2_path`, `quality`, `audio_lang`),
  KEY `idx_vs_episode_play` (`episode_id`, `is_active`, `audio_lang`, `sort_order`, `height` DESC),
  CONSTRAINT `fk_vs_episode` FOREIGN KEY (`episode_id`) REFERENCES `episodes` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_vs_is_active` CHECK (`is_active` IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 9. Watchlist (favorite / plan_to_watch / completed)
-- ---------------------------------------------------------------------
CREATE TABLE `watchlists` (
  `user_id`   INT UNSIGNED NOT NULL,
  `anime_id`  INT UNSIGNED NOT NULL,
  `list_type` ENUM('favorite','plan_to_watch','completed') NOT NULL,
  `added_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `anime_id`, `list_type`),
  KEY `idx_wl_user_list_added` (`user_id`, `list_type`, `added_at`),
  KEY `idx_wl_anime_list` (`anime_id`, `list_type`),
  CONSTRAINT `fk_wl_user`  FOREIGN KEY (`user_id`)  REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_wl_anime` FOREIGN KEY (`anime_id`) REFERENCES `anime` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 10. Ko'rish tarixi
--     anime_id composite FK orqali episodes(id, anime_id) bilan majburan mos.
-- ---------------------------------------------------------------------
CREATE TABLE `watch_history` (
  `id`                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`            INT UNSIGNED NOT NULL,
  `episode_id`         INT UNSIGNED NOT NULL,
  `anime_id`           INT UNSIGNED NOT NULL COMMENT 'trigger episodes.anime_id dan to''ldiradi',
  `last_position_sec`  INT UNSIGNED NOT NULL DEFAULT 0,
  `watched_sec`        INT UNSIGNED NOT NULL DEFAULT 0,
  `skipped_sec_total`  INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'trigger: watch_skips yig''indisi',
  `is_completed`       TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'trigger: position >= 90% bo''lsa 1',
  `first_watched_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_watched_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_wh_user_episode` (`user_id`, `episode_id`),
  KEY `idx_wh_user_recent` (`user_id`, `last_watched_at`),
  KEY `idx_wh_user_anime` (`user_id`, `anime_id`),
  KEY `idx_wh_episode_anime` (`episode_id`, `anime_id`),
  CONSTRAINT `fk_wh_user`    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_wh_episode` FOREIGN KEY (`episode_id`, `anime_id`) REFERENCES `episodes` (`id`, `anime_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_wh_completed` CHECK (`is_completed` IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 11. Tashlab o'tilgan joylar (seek / skip)
--     Ortga qaytarish (to < from) manfiy emas: GREATEST(0, ...) bilan 0 bo'ladi.
--     from/to >= 0 CHECK bilan kafolatlanadi.
-- ---------------------------------------------------------------------
CREATE TABLE `watch_skips` (
  `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `history_id`  BIGINT UNSIGNED NOT NULL,
  `from_sec`    INT NOT NULL COMMENT 'sakrash boshlangan joy',
  `to_sec`      INT NOT NULL COMMENT 'sakrash tugagan joy',
  `skipped_sec` INT UNSIGNED GENERATED ALWAYS AS (GREATEST(0, `to_sec` - `from_sec`)) STORED,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_skips_history_from` (`history_id`, `from_sec`),
  CONSTRAINT `fk_skips_history` FOREIGN KEY (`history_id`) REFERENCES `watch_history` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_skips_non_negative` CHECK (`from_sec` >= 0 AND `to_sec` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 12. Sessiyalar (token o'zi saqlanmaydi, faqat SHA-256 hash)
-- ---------------------------------------------------------------------
CREATE TABLE `user_sessions` (
  `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`       INT UNSIGNED NOT NULL,
  `token_hash`    CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `auth_provider` ENUM('google','telegram','password') NOT NULL,
  `ip_address`    VARCHAR(45) NULL,
  `user_agent`    VARCHAR(255) NULL,
  `created_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_seen_at`  DATETIME NULL,
  `expires_at`    DATETIME NOT NULL,
  `revoked_at`    DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_sessions_token_hash` (`token_hash`),
  KEY `idx_sessions_user_active` (`user_id`, `revoked_at`, `expires_at`),
  KEY `idx_sessions_expires` (`expires_at`),
  CONSTRAINT `fk_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 13. Kirish urinishlari (brute-force himoyasi)
-- ---------------------------------------------------------------------
CREATE TABLE `login_attempts` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ip`         VARCHAR(45) NOT NULL,
  `email`      VARCHAR(190) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_attempt_ip` (`ip`, `created_at`),
  KEY `idx_attempt_email` (`email`, `created_at`),
  KEY `idx_attempt_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 14. Protseduralar
-- ---------------------------------------------------------------------
DELIMITER $$

-- Anime uchun e'lon qilingan (published_at <= hozir) qismlar sonini qayta hisoblaydi.
-- p_bump = 1 bo'lsa content_updated_at majburan yangilanadi (sitemap lastmod uchun).
-- Eslatma: SET ro'yxatida content_updated_at birinchi turadi — MySQL chapdan
-- o'ngga baholaydi, shuning uchun CASE eski episodes_count ni ko'radi.
CREATE PROCEDURE `sp_recount_anime`(IN p_anime INT UNSIGNED, IN p_bump TINYINT)
BEGIN
  DECLARE v_cnt INT UNSIGNED DEFAULT 0;
  SELECT COUNT(*) INTO v_cnt
    FROM `episodes`
   WHERE `anime_id` = p_anime
     AND `published_at` IS NOT NULL
     AND `published_at` <= UTC_TIMESTAMP();
  UPDATE `anime`
     SET `content_updated_at` = CASE
           WHEN p_bump = 1 OR `episodes_count` <> v_cnt THEN UTC_TIMESTAMP()
           ELSE `content_updated_at`
         END,
         `episodes_count` = v_cnt
   WHERE `id` = p_anime;
END$$

-- Foydalanuvchi anime ni tugatganmi?
--  * film: kamida bitta qism tugatilgan bo'lsa;
--  * serial/boshqa: e'lon qilingan BARCHA qismlar tugatilgan bo'lsa.
-- Faqat shu holatda watchlists ga 'completed' qo'yiladi va 'plan_to_watch' o'chiriladi.
-- Bitta qism tugagani uchun butun anime tugatilgan deb belgilanmaydi.
CREATE PROCEDURE `sp_sync_watchlist_completed`(IN p_user INT UNSIGNED, IN p_anime INT UNSIGNED)
BEGIN
  DECLARE v_type  VARCHAR(10) DEFAULT NULL;
  DECLARE v_total INT UNSIGNED DEFAULT 0;
  DECLARE v_done  INT UNSIGNED DEFAULT 0;

  SELECT `type` INTO v_type FROM `anime` WHERE `id` = p_anime;

  SELECT COUNT(*) INTO v_total
    FROM `episodes`
   WHERE `anime_id` = p_anime
     AND `published_at` IS NOT NULL
     AND `published_at` <= UTC_TIMESTAMP();

  SELECT COUNT(*) INTO v_done
    FROM `watch_history` wh
    JOIN `episodes` e ON e.`id` = wh.`episode_id` AND e.`anime_id` = wh.`anime_id`
   WHERE wh.`user_id` = p_user
     AND wh.`anime_id` = p_anime
     AND wh.`is_completed` = 1
     AND e.`published_at` IS NOT NULL
     AND e.`published_at` <= UTC_TIMESTAMP();

  IF (v_type = 'film' AND v_done > 0) OR (v_total > 0 AND v_done >= v_total) THEN
    INSERT IGNORE INTO `watchlists` (`user_id`, `anime_id`, `list_type`)
      VALUES (p_user, p_anime, 'completed');
    DELETE FROM `watchlists`
     WHERE `user_id` = p_user AND `anime_id` = p_anime AND `list_type` = 'plan_to_watch';
  END IF;
END$$

DELIMITER ;

-- ---------------------------------------------------------------------
-- 15. Triggerlar
-- ---------------------------------------------------------------------
DELIMITER $$

-- ---- anime: updated_at faqat tahrirda yangilanadi -------------------
-- tensei_id, seasons_count, franchise_key, season_number qo'shildi.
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
   AND OLD.`is_published`   <=> NEW.`is_published`
   AND OLD.`is_adult`       <=> NEW.`is_adult`
   AND OLD.`audio_lang`     <=> NEW.`audio_lang`
   AND OLD.`seasons_count`  <=> NEW.`seasons_count`
   AND OLD.`franchise_key`  <=> NEW.`franchise_key`
   AND OLD.`season_number`  <=> NEW.`season_number`
  ) THEN
    SET NEW.`updated_at` = UTC_TIMESTAMP();
  END IF;
END$$

-- Slug o'zgarganda eski slug uchun 301 redirect. Yangi slug ga oid eski
-- redirect o'chiriladi (A -> B -> A aylanmasini oldini oladi).
CREATE TRIGGER `trg_anime_slug_au` AFTER UPDATE ON `anime` FOR EACH ROW
BEGIN
  IF NOT (OLD.`slug` <=> NEW.`slug`) THEN
    DELETE FROM `slug_redirects`
     WHERE `entity_type` = 'anime' AND `old_slug` = NEW.`slug`;
    INSERT INTO `slug_redirects` (`entity_type`, `anime_id`, `old_slug`, `http_status`)
      VALUES ('anime', NEW.`id`, OLD.`slug`, 301)
      ON DUPLICATE KEY UPDATE `anime_id` = VALUES(`anime_id`), `created_at` = UTC_TIMESTAMP();
  END IF;
END$$

-- ---- slug_redirects: aylanma redirect taqiqi ------------------------
CREATE TRIGGER `trg_slug_redirects_bi` BEFORE INSERT ON `slug_redirects` FOR EACH ROW
BEGIN
  DECLARE v_current VARCHAR(190) DEFAULT NULL;
  IF NEW.`entity_type` = 'anime' THEN
    SELECT `slug` INTO v_current FROM `anime` WHERE `id` = NEW.`anime_id`;
  ELSEIF NEW.`entity_type` = 'genre' THEN
    SELECT `slug` INTO v_current FROM `genres` WHERE `id` = NEW.`genre_id`;
  ELSE
    SELECT `slug` INTO v_current FROM `studios` WHERE `id` = NEW.`studio_id`;
  END IF;
  IF v_current IS NOT NULL AND v_current = NEW.`old_slug` THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'slug_redirects: aylanma redirect (old_slug joriy slug bilan bir xil)';
  END IF;
END$$

-- ---- episodes: faqat e'lon qilingan qismlar hisoblanadi -------------
CREATE TRIGGER `trg_episodes_ai` AFTER INSERT ON `episodes` FOR EACH ROW
BEGIN
  CALL `sp_recount_anime`(NEW.`anime_id`, 1);
END$$

CREATE TRIGGER `trg_episodes_au` AFTER UPDATE ON `episodes` FOR EACH ROW
BEGIN
  IF OLD.`anime_id` <> NEW.`anime_id` THEN
    CALL `sp_recount_anime`(OLD.`anime_id`, 1);
    CALL `sp_recount_anime`(NEW.`anime_id`, 1);
  ELSEIF NOT (OLD.`published_at` <=> NEW.`published_at`) OR OLD.`number` <> NEW.`number` THEN
    CALL `sp_recount_anime`(NEW.`anime_id`, 1);
  END IF;
END$$

CREATE TRIGGER `trg_episodes_ad` AFTER DELETE ON `episodes` FOR EACH ROW
BEGIN
  CALL `sp_recount_anime`(OLD.`anime_id`, 1);
END$$

-- ---- genres / studios: slug o'zgarishida redirect -------------------
CREATE TRIGGER `trg_genres_slug_au` AFTER UPDATE ON `genres` FOR EACH ROW
BEGIN
  IF NOT (OLD.`slug` <=> NEW.`slug`) THEN
    DELETE FROM `slug_redirects`
     WHERE `entity_type` = 'genre' AND `old_slug` = NEW.`slug`;
    INSERT INTO `slug_redirects` (`entity_type`, `genre_id`, `old_slug`, `http_status`)
      VALUES ('genre', NEW.`id`, OLD.`slug`, 301)
      ON DUPLICATE KEY UPDATE `genre_id` = VALUES(`genre_id`), `created_at` = UTC_TIMESTAMP();
  END IF;
END$$

CREATE TRIGGER `trg_studios_slug_au` AFTER UPDATE ON `studios` FOR EACH ROW
BEGIN
  IF NOT (OLD.`slug` <=> NEW.`slug`) THEN
    DELETE FROM `slug_redirects`
     WHERE `entity_type` = 'studio' AND `old_slug` = NEW.`slug`;
    INSERT INTO `slug_redirects` (`entity_type`, `studio_id`, `old_slug`, `http_status`)
      VALUES ('studio', NEW.`id`, OLD.`slug`, 301)
      ON DUPLICATE KEY UPDATE `studio_id` = VALUES(`studio_id`), `created_at` = UTC_TIMESTAMP();
  END IF;
END$$

-- ---- watch_history --------------------------------------------------
-- anime_id HAR DOIM episodes dan olinadi (episode_id o'zgarmagan bo'lsa ham).
-- Composite FK ham yaxlitlikni ta'minlaydi; bu trigger uni avtomatik to'g'rilaydi.
CREATE TRIGGER `trg_watch_history_bi` BEFORE INSERT ON `watch_history` FOR EACH ROW
BEGIN
  DECLARE v_anime    INT UNSIGNED DEFAULT NULL;
  DECLARE v_duration INT UNSIGNED DEFAULT NULL;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_anime = NULL;

  SELECT `anime_id`, `duration_sec` INTO v_anime, v_duration
    FROM `episodes` WHERE `id` = NEW.`episode_id`;

  IF v_anime IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'watch_history: episode_id mavjud emas';
  END IF;

  SET NEW.`anime_id` = v_anime;

  IF v_duration IS NOT NULL AND v_duration > 0 THEN
    IF NEW.`last_position_sec` > v_duration THEN
      SET NEW.`last_position_sec` = v_duration;
    END IF;
    IF NEW.`last_position_sec` >= v_duration * 0.9 THEN
      SET NEW.`is_completed` = 1;
    END IF;
  END IF;
END$$

CREATE TRIGGER `trg_watch_history_bu` BEFORE UPDATE ON `watch_history` FOR EACH ROW
BEGIN
  DECLARE v_anime    INT UNSIGNED DEFAULT NULL;
  DECLARE v_duration INT UNSIGNED DEFAULT NULL;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_anime = NULL;

  -- episode_id o'zgarganmi yoki yo'qmi — anime_id doim episodes bilan solishtiriladi
  SELECT `anime_id`, `duration_sec` INTO v_anime, v_duration
    FROM `episodes` WHERE `id` = NEW.`episode_id`;

  IF v_anime IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'watch_history: episode_id mavjud emas';
  END IF;

  SET NEW.`anime_id` = v_anime;

  IF v_duration IS NOT NULL AND v_duration > 0 THEN
    IF NEW.`last_position_sec` > v_duration THEN
      SET NEW.`last_position_sec` = v_duration;
    END IF;
    IF NEW.`last_position_sec` >= v_duration * 0.9 THEN
      SET NEW.`is_completed` = 1;
    END IF;
  END IF;
END$$

CREATE TRIGGER `trg_watch_history_ai` AFTER INSERT ON `watch_history` FOR EACH ROW
BEGIN
  IF NEW.`is_completed` = 1 THEN
    CALL `sp_sync_watchlist_completed`(NEW.`user_id`, NEW.`anime_id`);
  END IF;
END$$

CREATE TRIGGER `trg_watch_history_au` AFTER UPDATE ON `watch_history` FOR EACH ROW
BEGIN
  IF NEW.`is_completed` = 1 AND (OLD.`is_completed` = 0 OR OLD.`anime_id` <> NEW.`anime_id`) THEN
    CALL `sp_sync_watchlist_completed`(NEW.`user_id`, NEW.`anime_id`);
  END IF;
END$$

-- ---- watch_skips: skipped_sec_total ni qayta hisoblaydi -------------
CREATE TRIGGER `trg_watch_skips_ai` AFTER INSERT ON `watch_skips` FOR EACH ROW
BEGIN
  UPDATE `watch_history`
     SET `skipped_sec_total` = (
           SELECT COALESCE(SUM(`skipped_sec`), 0)
             FROM `watch_skips` WHERE `history_id` = NEW.`history_id`)
   WHERE `id` = NEW.`history_id`;
END$$

CREATE TRIGGER `trg_watch_skips_au` AFTER UPDATE ON `watch_skips` FOR EACH ROW
BEGIN
  UPDATE `watch_history`
     SET `skipped_sec_total` = (
           SELECT COALESCE(SUM(`skipped_sec`), 0)
             FROM `watch_skips` WHERE `history_id` = NEW.`history_id`)
   WHERE `id` = NEW.`history_id`;
  IF OLD.`history_id` <> NEW.`history_id` THEN
    UPDATE `watch_history`
       SET `skipped_sec_total` = (
             SELECT COALESCE(SUM(`skipped_sec`), 0)
               FROM `watch_skips` WHERE `history_id` = OLD.`history_id`)
     WHERE `id` = OLD.`history_id`;
  END IF;
END$$

CREATE TRIGGER `trg_watch_skips_ad` AFTER DELETE ON `watch_skips` FOR EACH ROW
BEGIN
  UPDATE `watch_history`
     SET `skipped_sec_total` = (
           SELECT COALESCE(SUM(`skipped_sec`), 0)
             FROM `watch_skips` WHERE `history_id` = OLD.`history_id`)
   WHERE `id` = OLD.`history_id`;
END$$

DELIMITER ;

-- ---------------------------------------------------------------------
-- 16. Ko'rinishlar (views). DEFINER yo'q, SQL SECURITY INVOKER —
--     dump ni boshqa hostga ko'chirganda ishlashi uchun.
--     Vaqt: UTC_TIMESTAMP() (NOW() o'rniga, session TZ ga bog'liq emas).
--     Eslatma: JSON_ARRAYAGG tartibi MySQL tomonidan kafolatlanmaydi —
--     sources / genres / studios ni PHP da sort_order / height bo'yicha saralang.
-- ---------------------------------------------------------------------

CREATE OR REPLACE ALGORITHM=UNDEFINED SQL SECURITY INVOKER VIEW `v_anime_catalog` AS
SELECT
  a.id, a.slug, a.title_uz, a.title_orig, a.title_romaji, a.title_english, a.synonyms,
  a.description, a.year, a.type, a.status, a.rating, a.poster, a.backdrop, a.views,
  a.is_published, a.is_adult, a.audio_lang, a.seasons_count, a.episodes_count,
  a.content_updated_at, a.created_at, a.updated_at,
  sa.seo_title, sa.meta_description, sa.keywords_json, sa.canonical_url,
  sa.og_title, sa.og_description, sa.og_image, sa.twitter_card,
  COALESCE(sa.is_indexable, 1)  AS is_indexable,
  COALESCE(sa.is_followable, 1) AS is_followable
FROM anime a
LEFT JOIN seo_meta sa ON sa.anime_id = a.id;

CREATE OR REPLACE ALGORITHM=UNDEFINED SQL SECURITY INVOKER VIEW `v_api_anime_card` AS
SELECT
  a.id, a.slug, a.type, a.status, a.year, a.views, a.rating,
  a.created_at, a.content_updated_at, a.is_adult,
  JSON_OBJECT(
    'id', a.id,
    'slug', a.slug,
    'title', JSON_OBJECT('uz', a.title_uz, 'original', a.title_orig,
                         'romaji', a.title_romaji, 'english', a.title_english),
    'type', a.type,
    'status', a.status,
    'year', a.year,
    'rating', a.rating,
    'poster', a.poster,
    'backdrop', a.backdrop,
    'views', a.views,
    'seasons', a.seasons_count,
    'episodes', a.episodes_count,
    'audio', a.audio_lang,
    'adult', (a.is_adult = 1),
    'updated_at', DATE_FORMAT(a.content_updated_at, '%Y-%m-%dT%H:%i:%sZ')
  ) AS doc
FROM anime a
WHERE a.is_published = 1;

CREATE OR REPLACE ALGORITHM=UNDEFINED SQL SECURITY INVOKER VIEW `v_api_anime_detail` AS
SELECT
  a.id, a.slug,
  JSON_OBJECT(
    'id', a.id,
    'slug', a.slug,
    'title', JSON_OBJECT('uz', a.title_uz, 'original', a.title_orig,
                         'romaji', a.title_romaji, 'english', a.title_english),
    'synonyms', COALESCE(a.synonyms, JSON_ARRAY()),
    'description', a.description,
    'type', a.type,
    'status', a.status,
    'year', a.year,
    'rating', a.rating,
    'views', a.views,
    'poster', a.poster,
    'backdrop', a.backdrop,
    'audio', a.audio_lang,
    'adult', (a.is_adult = 1),
    'counts', JSON_OBJECT('seasons', a.seasons_count, 'episodes', a.episodes_count),
    'updated_at', DATE_FORMAT(a.content_updated_at, '%Y-%m-%dT%H:%i:%sZ'),
    'genres', COALESCE((
        SELECT JSON_ARRAYAGG(JSON_OBJECT('id', g.id, 'slug', g.slug,
                                         'name', COALESCE(g.name_uz, g.name)))
          FROM anime_genres ag
          JOIN genres g ON g.id = ag.genre_id
         WHERE ag.anime_id = a.id), JSON_ARRAY()),
    'studios', COALESCE((
        SELECT JSON_ARRAYAGG(JSON_OBJECT('id', st.id, 'slug', st.slug,
                                         'name', st.name, 'main', (ans.is_main = 1)))
          FROM anime_studios ans
          JOIN studios st ON st.id = ans.studio_id
         WHERE ans.anime_id = a.id), JSON_ARRAY()),
    'seo', JSON_OBJECT(
        'title', COALESCE(sa.seo_title, a.title_uz),
        'description', COALESCE(sa.meta_description, LEFT(a.description, 160)),
        'keywords', COALESCE(sa.keywords_json, JSON_ARRAY()),
        'canonical', sa.canonical_url,
        'robots', CONCAT(IF(COALESCE(sa.is_indexable, 1) = 1, 'index', 'noindex'), ',',
                         IF(COALESCE(sa.is_followable, 1) = 1, 'follow', 'nofollow')),
        'og', JSON_OBJECT(
            'title', COALESCE(sa.og_title, sa.seo_title, a.title_uz),
            'description', COALESCE(sa.og_description, sa.meta_description, LEFT(a.description, 160)),
            'image', COALESCE(sa.og_image, a.poster)),
        'twitter_card', COALESCE(sa.twitter_card, 'summary_large_image'))
  ) AS doc
FROM anime a
LEFT JOIN seo_meta sa ON sa.anime_id = a.id
WHERE a.is_published = 1;

CREATE OR REPLACE ALGORITHM=UNDEFINED SQL SECURITY INVOKER VIEW `v_api_episodes` AS
SELECT
  e.id AS episode_id,
  a.id AS anime_id,
  a.slug AS anime_slug,
  e.number AS episode_number,
  e.published_at,
  JSON_OBJECT(
    'id', e.id,
    'anime_id', a.id,
    'anime_slug', a.slug,
    'number', e.number,
    'kind', e.kind,
    'title', e.title,
    'duration_sec', e.duration_sec,
    'published_at', DATE_FORMAT(e.published_at, '%Y-%m-%dT%H:%i:%sZ'),
    'seo', JSON_OBJECT(
        'title', COALESCE(em.seo_title, CONCAT(a.title_uz, ' - ', CAST(e.number AS DOUBLE), '-qism')),
        'description', COALESCE(em.meta_description, LEFT(a.description, 160)),
        'canonical', em.canonical_url,
        'robots', CONCAT(
            IF(COALESCE(sa.is_indexable, 1) = 1 AND COALESCE(em.is_indexable, 1) = 1, 'index', 'noindex'), ',',
            IF(COALESCE(sa.is_followable, 1) = 1 AND COALESCE(em.is_followable, 1) = 1, 'follow', 'nofollow')),
        'og_image', COALESCE(em.og_image, a.poster))
  ) AS doc
FROM episodes e
JOIN anime a ON a.id = e.anime_id
LEFT JOIN seo_meta sa ON sa.anime_id = a.id
LEFT JOIN seo_meta em ON em.episode_id = e.id
WHERE a.is_published = 1
  AND e.published_at IS NOT NULL
  AND e.published_at <= UTC_TIMESTAMP();

-- Pleer uchun: faqat faol manbalar. audio_lang ham qaytadi.
CREATE OR REPLACE ALGORITHM=UNDEFINED SQL SECURITY INVOKER VIEW `v_api_episode_play` AS
SELECT
  e.id AS episode_id,
  a.id AS anime_id,
  a.slug AS anime_slug,
  JSON_OBJECT(
    'id', e.id,
    'anime_slug', a.slug,
    'number', e.number,
    'title', e.title,
    'duration_sec', e.duration_sec,
    'sources', COALESCE((
        SELECT JSON_ARRAYAGG(JSON_OBJECT(
                 'id', x.id, 'provider', x.provider, 'quality', x.quality,
                 'audio', x.audio_lang, 'url', x.url, 'width', x.width,
                 'height', x.height, 'mime', x.mime_type, 'size_bytes', x.size_bytes))
          FROM (
            SELECT vs.id, vs.provider, vs.quality, vs.audio_lang, vs.url,
                   vs.width, vs.height, vs.mime_type, vs.size_bytes
              FROM video_sources vs
             WHERE vs.episode_id = e.id AND vs.is_active = 1
             ORDER BY vs.sort_order, vs.height DESC
             LIMIT 50
          ) x), JSON_ARRAY())
  ) AS doc
FROM episodes e
JOIN anime a ON a.id = e.anime_id
WHERE a.is_published = 1
  AND e.published_at IS NOT NULL
  AND e.published_at <= UTC_TIMESTAMP();

CREATE OR REPLACE ALGORITHM=UNDEFINED SQL SECURITY INVOKER VIEW `v_episodes_full` AS
SELECT
  e.id AS episode_id,
  a.id AS anime_id,
  a.slug AS anime_slug,
  a.title_uz AS anime_title,
  e.number AS episode_number,
  e.kind,
  e.title AS episode_title,
  e.duration_sec,
  e.published_at,
  e.updated_at,
  (e.published_at IS NOT NULL AND e.published_at <= UTC_TIMESTAMP()) AS is_released,
  (a.is_published = 1 AND e.published_at IS NOT NULL AND e.published_at <= UTC_TIMESTAMP()) AS is_visible,
  em.seo_title, em.meta_description, em.canonical_url, em.og_title,
  em.og_description, em.og_image, em.twitter_card,
  COALESCE(em.is_indexable, 1)  AS is_indexable,
  COALESCE(em.is_followable, 1) AS is_followable
FROM episodes e
JOIN anime a ON a.id = e.anime_id
LEFT JOIN seo_meta em ON em.episode_id = e.id;

CREATE OR REPLACE ALGORITHM=UNDEFINED SQL SECURITY INVOKER VIEW `v_sitemap_anime` AS
SELECT
  a.id AS anime_id,
  a.slug AS anime_slug,
  sa.canonical_url,
  GREATEST(a.updated_at, a.content_updated_at, COALESCE(sa.updated_at, a.updated_at)) AS lastmod
FROM anime a
LEFT JOIN seo_meta sa ON sa.anime_id = a.id
WHERE a.is_published = 1
  AND COALESCE(sa.is_indexable, 1) = 1;

CREATE OR REPLACE ALGORITHM=UNDEFINED SQL SECURITY INVOKER VIEW `v_sitemap_episodes` AS
SELECT
  e.id AS episode_id,
  a.id AS anime_id,
  a.slug AS anime_slug,
  e.number AS episode_number,
  em.canonical_url,
  GREATEST(e.updated_at, COALESCE(em.updated_at, e.updated_at)) AS lastmod
FROM episodes e
JOIN anime a ON a.id = e.anime_id
LEFT JOIN seo_meta sa ON sa.anime_id = a.id
LEFT JOIN seo_meta em ON em.episode_id = e.id
WHERE a.is_published = 1
  AND e.published_at IS NOT NULL
  AND e.published_at <= UTC_TIMESTAMP()
  AND COALESCE(sa.is_indexable, 1) = 1
  AND COALESCE(em.is_indexable, 1) = 1;

CREATE OR REPLACE ALGORITHM=UNDEFINED SQL SECURITY INVOKER VIEW `v_video_sources_full` AS
SELECT
  vs.id AS source_id,
  vs.episode_id,
  e.anime_id,
  a.slug AS anime_slug,
  e.number AS episode_number,
  vs.provider,
  vs.audio_lang,
  vs.url,
  vs.r2_path,
  vs.quality,
  vs.width,
  vs.height,
  vs.mime_type,
  vs.size_bytes,
  e.duration_sec,
  vs.file_name,
  vs.is_active,
  vs.sort_order,
  (a.is_published = 1 AND e.published_at IS NOT NULL AND e.published_at <= UTC_TIMESTAMP()) AS is_visible
FROM video_sources vs
JOIN episodes e ON e.id = vs.episode_id
JOIN anime a ON a.id = e.anime_id;

-- ---------------------------------------------------------------------
-- 17. Eskirgan ma'lumotlarni avtomatik tozalash (MySQL Event Scheduler)
--     Eslatma: event_scheduler yoqilgan bo'lishi kerak:
--       SET GLOBAL event_scheduler = ON;   (yoki hosting panelidan)
--     Hosting EVENT huquqini bermasa, shu uchta DELETE ni PHP cron orqali
--     kuniga bir marta bajaring.
-- ---------------------------------------------------------------------
DELIMITER $$

-- Rejalashtirilgan qismlar chiqqanda content_updated_at va episodes_count
-- ni yangilaydi (trigger bunday vaqtda ishga tushmaydi, chunki vaqt o'tadi).
CREATE EVENT `ev_recount_scheduled`
  ON SCHEDULE EVERY 5 MINUTE
  STARTS CURRENT_TIMESTAMP
  ON COMPLETION PRESERVE
  ENABLE
  DO
BEGIN
  UPDATE `anime` a
    JOIN (
      SELECT DISTINCT `anime_id`
        FROM `episodes`
       WHERE `published_at` BETWEEN UTC_TIMESTAMP() - INTERVAL 10 MINUTE AND UTC_TIMESTAMP()
    ) x ON x.`anime_id` = a.`id`
     SET a.`content_updated_at` = UTC_TIMESTAMP(),
         a.`episodes_count` = (
           SELECT COUNT(*) FROM `episodes` e
            WHERE e.`anime_id` = a.`id`
              AND e.`published_at` IS NOT NULL
              AND e.`published_at` <= UTC_TIMESTAMP());
END$$

CREATE EVENT `ev_cleanup_login_attempts`
  ON SCHEDULE EVERY 1 HOUR
  STARTS CURRENT_TIMESTAMP
  ON COMPLETION PRESERVE
  ENABLE
  DO
  DELETE FROM `login_attempts`
   WHERE `created_at` < UTC_TIMESTAMP() - INTERVAL 1 DAY
   LIMIT 10000$$

-- Muddati o'tgan yoki bekor qilingan sessiyalar: 30 kundan keyin o'chiriladi
CREATE EVENT `ev_cleanup_sessions`
  ON SCHEDULE EVERY 1 DAY
  STARTS CURRENT_TIMESTAMP
  ON COMPLETION PRESERVE
  ENABLE
  DO
  DELETE FROM `user_sessions`
   WHERE (`expires_at` < UTC_TIMESTAMP() - INTERVAL 30 DAY)
      OR (`revoked_at` IS NOT NULL AND `revoked_at` < UTC_TIMESTAMP() - INTERVAL 30 DAY)
   LIMIT 10000$$

DELIMITER ;

-- ---------------------------------------------------------------------
SET FOREIGN_KEY_CHECKS = 1;
COMMIT;
-- =====================================================================
-- Tugadi. Bazada qiymatlar (genres, studios va h.k.) yo'q — toza sxema.
-- =====================================================================
