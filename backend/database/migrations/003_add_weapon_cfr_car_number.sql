-- ============================================================
-- Migration 003: Add weapons.cfr_car_number
-- ============================================================
-- For DATABASES ALREADY DEPLOYED before this change. Fresh installs don't
-- need this — database/schema.sql already includes it directly.
--
-- Run once:
--   mysql -u <user> -p <db_name> < database/migrations/003_add_weapon_cfr_car_number.sql
--   or: npm run db:migrate -- 003_add_weapon_cfr_car_number.sql
--
-- Safe to re-run: guarded by an information_schema check (same pattern as
-- 001/002) so it won't error if the column already exists.
-- ============================================================

SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME   = 'weapons'
    AND COLUMN_NAME  = 'cfr_car_number'
);

SET @sql := IF(@col_exists = 0,
  'ALTER TABLE `weapons`
     ADD COLUMN `cfr_car_number` VARCHAR(100) NULL UNIQUE AFTER `serial_number`',
  'SELECT "weapons.cfr_car_number already exists — skipping" AS notice'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
