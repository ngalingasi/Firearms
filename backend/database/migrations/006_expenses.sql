-- ============================================================
-- Migration 006 — Expenses
--
-- Mirrors the existing invoice_items / invoices / invoice_line_items
-- tables structurally, but deliberately simpler: Expenses here are
-- plain spend-tracking records (create / edit / delete), not billing
-- documents — no approve/cancel/paid workflow, no training_schedule
-- link, no payment evidence. This matches how the Expense module
-- works in the URA Security billing module this one is modeled on:
-- Invoices are the richer, customer-facing billing workflow; Expenses
-- are simple internal cost tracking.
-- ============================================================

-- ── Expense items catalog ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS `expense_items` (
  `item_id`       INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  `name`          VARCHAR(200)    NOT NULL,
  `description`   TEXT                NULL,
  `default_rate`  DECIMAL(15,2)  NOT NULL DEFAULT 0,
  `unit`          VARCHAR(50)    NOT NULL DEFAULT 'unit',
  `status`        ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `created_by`    INT UNSIGNED        NULL,
  `updated_by`    INT UNSIGNED        NULL,
  `created_at`    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`item_id`),
  CONSTRAINT `fk_expense_item_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Expenses ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `expenses` (
  `expense_id`      INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  `expense_number`  VARCHAR(30)     NOT NULL UNIQUE COMMENT 'DDMMYYYY-NN format',
  `customer_id`     INT UNSIGNED        NULL COMMENT 'Optional — some expenses are internal, not customer-billable',
  `expense_date`    DATE            NOT NULL,
  `notes`           TEXT                NULL,
  `total_amount`    DECIMAL(15,2)  NOT NULL DEFAULT 0,
  `created_by`      INT UNSIGNED        NULL,
  `updated_by`      INT UNSIGNED        NULL,
  `created_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`expense_id`),
  INDEX `idx_expense_customer` (`customer_id`),
  INDEX `idx_expense_date`     (`expense_date`),
  CONSTRAINT `fk_expense_customer`   FOREIGN KEY (`customer_id`) REFERENCES `customers` (`customer_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_expense_created_by` FOREIGN KEY (`created_by`)  REFERENCES `users` (`user_id`)          ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── Expense line items ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `expense_line_items` (
  `line_id`       INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  `expense_id`    INT UNSIGNED    NOT NULL,
  `item_id`       INT UNSIGNED        NULL COMMENT 'NULL = free-text line item',
  `description`   TEXT            NOT NULL,
  `unit`          VARCHAR(50)    NOT NULL DEFAULT 'unit',
  `quantity`      DECIMAL(10,2)  NOT NULL DEFAULT 1,
  `unit_price`    DECIMAL(15,2)  NOT NULL DEFAULT 0,
  `line_total`    DECIMAL(15,2)  NOT NULL DEFAULT 0,
  `sort_order`    SMALLINT       NOT NULL DEFAULT 0,
  `created_at`    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`line_id`),
  INDEX `idx_expense_line_expense` (`expense_id`),
  INDEX `idx_expense_line_item`    (`item_id`),
  CONSTRAINT `fk_expense_line_expense` FOREIGN KEY (`expense_id`) REFERENCES `expenses` (`expense_id`)         ON DELETE CASCADE,
  CONSTRAINT `fk_expense_line_item`    FOREIGN KEY (`item_id`)    REFERENCES `expense_items` (`item_id`)       ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
