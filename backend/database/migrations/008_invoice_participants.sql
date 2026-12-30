-- ============================================================
-- Migration 008 — Invoice participants (company invoices)
--
-- When the billed customer is a company, an invoice can list the named
-- individuals being billed for (full name, mobile, amount). These amounts
-- are ADDITIVE to invoice_line_items: subtotal = Σ line_total + Σ amount.
-- attendee_id optionally links back to the enrolled attendee the row was
-- imported from (training_participant_attendees).
-- ============================================================

CREATE TABLE IF NOT EXISTS `invoice_participants` (
  `invoice_participant_id` INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `invoice_id`             INT UNSIGNED   NOT NULL,
  `attendee_id`            INT UNSIGNED       NULL,
  `full_name`              VARCHAR(200)   NOT NULL,
  `mobile`                 VARCHAR(30)    NOT NULL,
  `amount`                 DECIMAL(15,2)  NOT NULL DEFAULT 0,
  `sort_order`             SMALLINT       NOT NULL DEFAULT 0,
  `created_at`             DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`invoice_participant_id`),
  INDEX `idx_invpart_invoice` (`invoice_id`),
  CONSTRAINT `fk_invpart_invoice`  FOREIGN KEY (`invoice_id`)  REFERENCES `invoices` (`invoice_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_invpart_attendee` FOREIGN KEY (`attendee_id`) REFERENCES `training_participant_attendees` (`attendee_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
