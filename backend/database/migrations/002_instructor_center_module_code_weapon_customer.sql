-- ============================================================
-- Migration 002: instructor↔center, module code, weapon↔customer
-- ============================================================
-- For DATABASES ALREADY DEPLOYED before this change. Fresh installs don't
-- need this — database/schema.sql already includes it directly.
--
-- Run once:
--   mysql -u <user> -p <db_name> < database/migrations/002_instructor_center_module_code_weapon_customer.sql
--
-- Safe to re-run: each ALTER is guarded by an information_schema check
-- (same portable pattern as 001_add_regions.sql) so it won't error if the
-- column already exists.
-- ============================================================

-- ── instructors.center_id ────────────────────────────────────────────────────
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME   = 'instructors'
    AND COLUMN_NAME  = 'center_id'
);

SET @sql := IF(@col_exists = 0,
  'ALTER TABLE `instructors`
     ADD COLUMN `center_id` INT UNSIGNED NULL AFTER `user_id`,
     ADD CONSTRAINT `fk_instructor_center` FOREIGN KEY (`center_id`)
       REFERENCES `training_centers` (`center_id`) ON DELETE SET NULL,
     ADD INDEX `idx_instructor_center` (`center_id`)',
  'SELECT "instructors.center_id already exists — skipping" AS notice'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ── training_modules.code ────────────────────────────────────────────────────
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME   = 'training_modules'
    AND COLUMN_NAME  = 'code'
);

SET @sql := IF(@col_exists = 0,
  'ALTER TABLE `training_modules`
     ADD COLUMN `code` VARCHAR(50) NULL UNIQUE AFTER `module_id`',
  'SELECT "training_modules.code already exists — skipping" AS notice'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ── weapons.customer_id ──────────────────────────────────────────────────────
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME   = 'weapons'
    AND COLUMN_NAME  = 'customer_id'
);

SET @sql := IF(@col_exists = 0,
  'ALTER TABLE `weapons`
     ADD COLUMN `customer_id` INT UNSIGNED NULL AFTER `weapon_type_id`,
     ADD CONSTRAINT `fk_weapon_customer` FOREIGN KEY (`customer_id`)
       REFERENCES `customers` (`customer_id`) ON DELETE SET NULL,
     ADD INDEX `idx_weapon_customer` (`customer_id`)',
  'SELECT "weapons.customer_id already exists — skipping" AS notice'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
