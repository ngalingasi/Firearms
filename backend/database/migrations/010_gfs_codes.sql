-- ============================================================
-- Migration 010: GFS codes (saved list, picked by dropdown)
-- ============================================================
-- For DATABASES ALREADY DEPLOYED before this change. Fresh installs don't
-- need this — database/schema.sql already includes it directly.
--
-- Run once:
--   mysql -u <user> -p <db_name> < database/migrations/010_gfs_codes.sql
--   or: npm run db:migrate -- 010_gfs_codes.sql
--
-- Before this, invoice_items.gfs_code / invoice_line_items.gfs_code (added
-- in migration 009) were free-text — easy to mistype. This adds a saved
-- list of codes (System setup-style) that the invoice-items catalog and
-- invoice line items now pick from with a dropdown instead of typing.
--
-- Safe to re-run: guarded by an information_schema check (same pattern as
-- 001-009), so it won't error if the table already exists.
-- ============================================================

CREATE TABLE IF NOT EXISTS `gfs_codes` (
  `gfs_id`       INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  `code`         VARCHAR(20)   NOT NULL COMMENT 'The GFS code exactly as GePG knows it, e.g. 140401',
  `description`  VARCHAR(255)  NOT NULL,
  `status`       ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `created_by`   INT UNSIGNED      NULL,
  `created_at`   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`gfs_id`),
  UNIQUE KEY `uq_gfs_code` (`code`),
  CONSTRAINT `fk_gfs_code_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
