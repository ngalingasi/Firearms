-- ============================================================
-- Migration 004: Add training_participant_attendees
-- ============================================================
-- For DATABASES ALREADY DEPLOYED before this change. Fresh installs don't
-- need this — database/schema.sql already includes it directly.
--
-- Run once:
--   mysql -u <user> -p <db_name> < database/migrations/004_add_participant_attendees.sql
--   or: npm run db:migrate -- 004_add_participant_attendees.sql
--
-- Safe to re-run: CREATE TABLE uses IF NOT EXISTS.
-- ============================================================

CREATE TABLE IF NOT EXISTS `training_participant_attendees` (
  `attendee_id`     INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `participant_id`  INT UNSIGNED   NOT NULL,
  `full_name`       VARCHAR(200)   NOT NULL,
  `mobile`          VARCHAR(30)        NULL,
  `created_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`attendee_id`),
  INDEX `idx_attendee_participant` (`participant_id`),
  CONSTRAINT `fk_attendee_participant` FOREIGN KEY (`participant_id`)
    REFERENCES `training_participants` (`participant_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
