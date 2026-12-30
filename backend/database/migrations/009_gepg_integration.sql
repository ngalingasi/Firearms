-- ============================================================
-- Migration 009: GePG Middleware integration
-- ============================================================
-- For DATABASES ALREADY DEPLOYED before this change. Fresh installs don't
-- need this — database/schema.sql already includes it directly.
--
-- Run once:
--   mysql -u <user> -p <db_name> < database/migrations/009_gepg_integration.sql
--   or: npm run db:migrate -- 009_gepg_integration.sql
--
-- Adds:
--   - invoice_items.gfs_code / invoice_line_items.gfs_code — the GePG
--     revenue code billed for each line (set once per catalog item; a
--     free-text line without a catalog item needs its own).
--   - invoices.* — control number lifecycle (control_number,
--     control_number_status, ...), the GePG bill reference (gepg_ref,
--     gepg_bill_id, ...), and pay_option/min_pay_amount for partial/
--     instalment bills (GePG pay options 1 full, 2 partial, 3 exact,
--     4 any, 5 limited).
--   - invoice_payments.source/gepg_* — the existing table already tracked
--     manual payment evidence/receipts; this lets the same table also hold
--     GePG-confirmed payment transactions (source='gepg'), deduplicated by
--     gepg_transaction_id. document_type becomes nullable because a
--     GePG-sourced row has no uploaded document.
--   - gepg_events — dedupes webhook events from the Middleware (it retries
--     an event until answered 2xx, so the same event_id may arrive twice).
--
-- Safe to re-run: guarded by information_schema checks (same pattern as
-- 001-008), so it won't error if already applied.
-- ============================================================

-- ── invoice_items.gfs_code ───────────────────────────────────
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoice_items' AND COLUMN_NAME = 'gfs_code'
);
SET @sql := IF(@col_exists = 0,
  'ALTER TABLE `invoice_items` ADD COLUMN `gfs_code` VARCHAR(20) NULL COMMENT ''GePG revenue code billed for this item'' AFTER `unit`',
  'SELECT "invoice_items.gfs_code already exists — skipping" AS notice');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── invoice_line_items.gfs_code ──────────────────────────────
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoice_line_items' AND COLUMN_NAME = 'gfs_code'
);
SET @sql := IF(@col_exists = 0,
  'ALTER TABLE `invoice_line_items` ADD COLUMN `gfs_code` VARCHAR(20) NULL COMMENT ''Copied from invoice_items.gfs_code at creation, editable per line'' AFTER `unit_price`',
  'SELECT "invoice_line_items.gfs_code already exists — skipping" AS notice');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── invoices.* (control number lifecycle + pay option) ───────
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices' AND COLUMN_NAME = 'control_number_status'
);
SET @sql := IF(@col_exists = 0,
  'ALTER TABLE `invoices`
     ADD COLUMN `pay_option` TINYINT UNSIGNED NOT NULL DEFAULT 1
       COMMENT ''GePG billPayOption: 1 full,2 partial,3 exact,4 any,5 limited'' AFTER `total_amount`,
     ADD COLUMN `min_pay_amount` DECIMAL(15,2) NULL
       COMMENT ''Smallest instalment; only meaningful for pay_option 2/4/5'' AFTER `pay_option`,
     ADD COLUMN `control_number` VARCHAR(20) NULL AFTER `min_pay_amount`,
     ADD COLUMN `control_number_status` ENUM(''none'',''requested'',''issued'',''failed'',''cancelled'',''expired'')
       NOT NULL DEFAULT ''none'' AFTER `control_number`,
     ADD COLUMN `control_number_requested_at` DATETIME NULL AFTER `control_number_status`,
     ADD COLUMN `control_number_requested_by` INT UNSIGNED NULL AFTER `control_number_requested_at`,
     ADD COLUMN `control_number_response` LONGTEXT NULL COMMENT ''Raw last response from the Middleware, for troubleshooting'' AFTER `control_number_requested_by`,
     ADD COLUMN `gepg_ref` VARCHAR(100) NULL COMMENT ''The billId sent to the Middleware (invoice_number, or -R1/-R2... after a refused retry)'' AFTER `control_number_response`,
     ADD COLUMN `gepg_bill_id` VARCHAR(100) NULL COMMENT ''The Middleware''''s own bill id'' AFTER `gepg_ref`,
     ADD COLUMN `gepg_sent_at` DATETIME NULL AFTER `gepg_bill_id`,
     ADD COLUMN `gepg_sent_amount` DECIMAL(15,2) NULL AFTER `gepg_sent_at`,
     ADD COLUMN `gepg_attempts` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT ''Refused attempts; each gets its own -R<n> reference'' AFTER `gepg_sent_amount`,
     ADD COLUMN `gepg_failure_code` VARCHAR(20) NULL AFTER `gepg_attempts`,
     ADD COLUMN `gepg_failure_reason` VARCHAR(500) NULL AFTER `gepg_failure_code`,
     ADD COLUMN `gepg_status_checked_at` DATETIME NULL AFTER `gepg_failure_reason`,
     ADD INDEX `idx_invoice_gepg_ref` (`gepg_ref`),
     ADD CONSTRAINT `fk_invoice_control_requested_by` FOREIGN KEY (`control_number_requested_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL',
  'SELECT "invoices GePG columns already exist — skipping" AS notice');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── invoice_payments.source/gepg_* (reuses the existing table) ───
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoice_payments' AND COLUMN_NAME = 'source'
);
SET @sql := IF(@col_exists = 0,
  'ALTER TABLE `invoice_payments`
     MODIFY COLUMN `document_type` ENUM(''evidence'',''receipt'') NULL DEFAULT NULL
       COMMENT ''NULL for a GePG-sourced payment row (source=gepg) — it has no uploaded document'',
     ADD COLUMN `source` ENUM(''manual'',''gepg'') NOT NULL DEFAULT ''manual'' AFTER `invoice_id`,
     ADD COLUMN `gepg_transaction_id` VARCHAR(100) NULL UNIQUE COMMENT ''Dedupes repeated payment.received events'' AFTER `payment_reference`,
     ADD COLUMN `gepg_receipt` VARCHAR(50) NULL AFTER `gepg_transaction_id`,
     ADD COLUMN `channel` VARCHAR(50) NULL COMMENT ''e.g. MB (mobile banking), PSP channel code'' AFTER `gepg_receipt`,
     ADD COLUMN `psp_name` VARCHAR(120) NULL AFTER `channel`',
  'SELECT "invoice_payments GePG columns already exist — skipping" AS notice');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── gepg_events (webhook dedup) ───────────────────────────────
CREATE TABLE IF NOT EXISTS `gepg_events` (
  `id`         BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  `event_id`   VARCHAR(64)      NOT NULL UNIQUE COMMENT 'From the Middleware; same event may be retried until acked 2xx',
  `type`       VARCHAR(40)      NOT NULL COMMENT 'bill.approved | bill.rejected | payment.received | bill.paid | bill.cancelled | bill.expired | system.test',
  `bill_ref`   VARCHAR(100)         NULL,
  `payload`    LONGTEXT         NOT NULL,
  `invoice_id` INT UNSIGNED         NULL,
  `outcome`    VARCHAR(255)         NULL,
  `created_at` DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_gepg_event_bill` (`bill_ref`),
  INDEX `idx_gepg_event_invoice` (`invoice_id`),
  CONSTRAINT `fk_gepg_event_invoice` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`invoice_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
