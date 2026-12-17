-- Kinora database schema (MySQL 8 / MariaDB 10.5+)
CREATE DATABASE IF NOT EXISTS kinora CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE kinora;

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(80)  NOT NULL,
  email         VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  avatar        VARCHAR(40)  NOT NULL DEFAULT 'crimson',
  bio           VARCHAR(280) NOT NULL DEFAULT '',
  country       VARCHAR(80)  NOT NULL DEFAULT '',
  language      VARCHAR(10)  NOT NULL DEFAULT 'en-US',
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64)     NOT NULL PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  expires_at DATETIME     NOT NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- favorites / watchlist
CREATE TABLE IF NOT EXISTS user_lists (
  user_id    INT UNSIGNED NOT NULL,
  list       ENUM('favorites','watchlist') NOT NULL,
  media_type ENUM('movie','tv') NOT NULL,
  media_id   INT UNSIGNED NOT NULL,
  payload    JSON         NOT NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, list, media_type, media_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- continue watching + viewing history
CREATE TABLE IF NOT EXISTS watch_progress (
  user_id    INT UNSIGNED NOT NULL,
  media_type ENUM('movie','tv') NOT NULL,
  media_id   INT UNSIGNED NOT NULL,
  season     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  episode    SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  position   INT UNSIGNED NOT NULL DEFAULT 0,
  duration   INT UNSIGNED NOT NULL DEFAULT 0,
  payload    JSON         NOT NULL,
  updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, media_type, media_id),
  INDEX (user_id, updated_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Playable streams you are licensed to serve. season/episode = 0 for movies.
CREATE TABLE IF NOT EXISTS video_sources (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  media_type ENUM('movie','tv') NOT NULL,
  media_id   INT UNSIGNED NOT NULL,
  season     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  episode    SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  quality    VARCHAR(16)  NOT NULL DEFAULT 'auto',
  url        VARCHAR(1000) NOT NULL,
  mime       VARCHAR(60)  NOT NULL DEFAULT 'video/mp4',
  INDEX (media_type, media_id, season, episode)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS video_subtitles (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  media_type ENUM('movie','tv') NOT NULL,
  media_id   INT UNSIGNED NOT NULL,
  season     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  episode    SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  lang       VARCHAR(10)  NOT NULL,
  label      VARCHAR(40)  NOT NULL,
  url        VARCHAR(1000) NOT NULL,
  INDEX (media_type, media_id, season, episode)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS contact_messages (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(80)  NOT NULL,
  email      VARCHAR(190) NOT NULL,
  topic      VARCHAR(40)  NOT NULL,
  message    TEXT         NOT NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
