-- ============================================================
-- Migration 001: Add regions (Tanzania) + training_centers.region_id
-- ============================================================
-- For DATABASES ALREADY DEPLOYED before this change. Fresh installs don't
-- need this — database/schema.sql already includes it directly.
--
-- Run once:
--   mysql -u <user> -p <db_name> < database/migrations/001_add_regions.sql
--
-- Safe to re-run: CREATE TABLE uses IF NOT EXISTS, the seed INSERTs use
-- IGNORE, and the training_centers ALTER is guarded by an
-- information_schema check so it won't error if region_id already exists.
-- ============================================================

CREATE TABLE IF NOT EXISTS `regions` (
  `region_id`   INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `name`        VARCHAR(100)   NOT NULL UNIQUE,
  `zone`        ENUM('mainland','zanzibar') NOT NULL DEFAULT 'mainland',
  `created_at`  DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`region_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tanzania regions — 26 mainland + 5 Zanzibar = 31 total (current as of the
-- 2016 creation of Songwe region, the most recent regional split)
INSERT IGNORE INTO `regions` (`name`, `zone`) VALUES
  ('Arusha',             'mainland'),
  ('Dar es Salaam',      'mainland'),
  ('Dodoma',             'mainland'),
  ('Geita',              'mainland'),
  ('Iringa',             'mainland'),
  ('Kagera',             'mainland'),
  ('Katavi',             'mainland'),
  ('Kigoma',             'mainland'),
  ('Kilimanjaro',        'mainland'),
  ('Lindi',              'mainland'),
  ('Manyara',            'mainland'),
  ('Mara',               'mainland'),
  ('Mbeya',              'mainland'),
  ('Morogoro',           'mainland'),
  ('Mtwara',             'mainland'),
  ('Mwanza',             'mainland'),
  ('Njombe',             'mainland'),
  ('Pwani',              'mainland'),
  ('Rukwa',              'mainland'),
  ('Ruvuma',             'mainland'),
  ('Shinyanga',          'mainland'),
  ('Simiyu',             'mainland'),
  ('Singida',            'mainland'),
  ('Songwe',             'mainland'),
  ('Tabora',             'mainland'),
  ('Tanga',              'mainland'),
  ('Kaskazini Unguja',   'zanzibar'),
  ('Kusini Unguja',      'zanzibar'),
  ('Mjini Magharibi',    'zanzibar'),
  ('Kaskazini Pemba',    'zanzibar'),
  ('Kusini Pemba',       'zanzibar');

-- Add region_id to training_centers only if it isn't already there —
-- portable across MySQL and MariaDB (unlike "ADD COLUMN IF NOT EXISTS",
-- which needs MySQL 8.0.29+ / MariaDB 10.0+; this works on older versions
-- of either).
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME   = 'training_centers'
    AND COLUMN_NAME  = 'region_id'
);

SET @sql := IF(@col_exists = 0,
  'ALTER TABLE `training_centers`
     ADD COLUMN `region_id` INT UNSIGNED NULL AFTER `name`,
     ADD CONSTRAINT `fk_center_region` FOREIGN KEY (`region_id`)
       REFERENCES `regions` (`region_id`) ON DELETE SET NULL,
     ADD INDEX `idx_center_region` (`region_id`)',
  'SELECT "training_centers.region_id already exists — skipping" AS notice'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
