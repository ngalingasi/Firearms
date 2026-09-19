-- ============================================================
-- Migration 007 — Invoice tax flexibility (WHT toggle + VAT)
--
-- Brings invoices up to the same tax model used in the URA Security
-- billing module this system is modeled on: both Withholding Tax and
-- VAT are now independently toggleable, each with its own adjustable
-- rate. The existing withholding_tax_rate / withholding_tax_amount
-- columns are left exactly as they are (no rename) — only new columns
-- are added, so nothing that already reads/writes those two columns
-- needs to change.
--
-- total_amount = subtotal + vat_amount - withholding_tax_amount
-- ============================================================

ALTER TABLE `invoices`
  ADD COLUMN `wht_enabled` TINYINT(1)   NOT NULL DEFAULT 1  AFTER `withholding_tax_rate`,
  ADD COLUMN `vat_enabled` TINYINT(1)   NOT NULL DEFAULT 1  AFTER `wht_enabled`,
  ADD COLUMN `vat_rate`    DECIMAL(5,2) NOT NULL DEFAULT 18.00 AFTER `vat_enabled`,
  ADD COLUMN `vat_amount`  DECIMAL(15,2) NOT NULL DEFAULT 0  AFTER `vat_rate`;
