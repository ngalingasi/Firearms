-- ============================================================
-- Migration 005: training_results.attendee_id (per-person results for
-- company enrollments)
-- ============================================================
-- For DATABASES ALREADY DEPLOYED before this change. Fresh installs don't
-- need this — database/schema.sql already includes it directly.
--
-- Run once:
--   mysql -u <user> -p <db_name> < database/migrations/005_add_result_attendee.sql
--   or: npm run db:migrate -- 005_add_result_attendee.sql
--
-- Safe to re-run: guarded by information_schema checks (same pattern as
-- 001/002/003).
--
-- ORDER MATTERS HERE: `uq_participant_module` is the only index covering
-- `participant_id`, and `fk_result_participant` (FK on participant_id)
-- depends on some index existing over that column. MySQL/MariaDB refuses to
-- drop an index a foreign key relies on, so the replacement index must be
-- added FIRST, and the old unique constraint dropped SECOND.
-- ============================================================

-- ── Step 1: add attendee_id column + FK + supporting indexes ───────────────
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME   = 'training_results'
    AND COLUMN_NAME  = 'attendee_id'
);

SET @sql := IF(@col_exists = 0,
  'ALTER TABLE `training_results`
     ADD COLUMN `attendee_id` INT UNSIGNED NULL AFTER `participant_id`,
     ADD CONSTRAINT `fk_result_attendee` FOREIGN KEY (`attendee_id`)
       REFERENCES `training_participant_attendees` (`attendee_id`) ON DELETE CASCADE,
     ADD INDEX `idx_result_attendee` (`attendee_id`),
     ADD INDEX `idx_result_participant_module` (`participant_id`, `module_id`)',
  'SELECT "training_results.attendee_id already exists — skipping" AS notice'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ── Step 2: drop the old UNIQUE(participant_id, module_id) constraint ──────
-- It would block multiple attendees under the same company participant from
-- each getting their own result. Now safe to drop — idx_result_participant_module
-- from Step 1 already covers participant_id for fk_result_participant. True
-- duplicate prevention now happens in trainingResult.model.js via a
-- NULL-safe (<=>) check on attendee_id.
SET @idx_exists := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME   = 'training_results'
    AND INDEX_NAME    = 'uq_participant_module'
);

SET @sql := IF(@idx_exists > 0,
  'ALTER TABLE `training_results` DROP INDEX `uq_participant_module`',
  'SELECT "uq_participant_module already absent — skipping" AS notice'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
