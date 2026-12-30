-- ============================================================
-- Firearm Training Management System — Full Database Schema
-- ============================================================
-- Single consolidated schema for a FRESH, DEDICATED database
-- (this system is a separate repo/deployment from ICDV and does
-- NOT share the ICDV database — no icdv_id / multi-tenant
-- columns anywhere in this file).
--
-- Run this once against an empty database, e.g.:
--   mysql -u root -p -e "CREATE DATABASE firearms_training
--     CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
--   mysql -u root -p firearms_training < database/schema.sql
--
-- Sections:
--   1. Auth & platform         (users, tokens, otp_verifications, system_settings, audit_logs)
--   2. Firearm training domain (customers, syllabuses, topics, weapon_types, weapons,
--                                training_centers, training_modules, instructors,
--                                training_schedules, training_participants, training_results)
--   3. Invoicing & payments    (invoice_items, invoices, invoice_line_items, invoice_payments)
--   4. Seed data
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;

-- ============================================================
-- SECTION 1 — Auth & platform
-- ============================================================

-- ── 1.1 Users ────────────────────────────────────────────────
-- Roles enforced at application level via config/roles.js:
--   training_system_admin, training_admin, instructor,
--   finance_officer, data_entry_officer, management_reporting
CREATE TABLE IF NOT EXISTS `users` (
  `user_id`                 INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `full_name`                VARCHAR(200)   NOT NULL,
  `username`                 VARCHAR(100)   NOT NULL UNIQUE,
  `email`                    VARCHAR(150)       NULL UNIQUE,
  `mobile`                   VARCHAR(30)        NULL,
  `gender`                   ENUM('male','female') NOT NULL DEFAULT 'male',
  `avatar`                   VARCHAR(500)       NULL,
  `password_hash`            VARCHAR(255)   NOT NULL,
  `role`                     ENUM('training_system_admin','training_admin','instructor',
                                    'finance_officer','data_entry_officer','management_reporting')
                                             NOT NULL DEFAULT 'data_entry_officer',
  `status`                   ENUM('active','inactive','suspended') NOT NULL DEFAULT 'active',
  `must_change_password`     TINYINT(1)     NOT NULL DEFAULT 1,
  `last_password_changed`    DATETIME           NULL,
  `next_password_change`     DATETIME           NULL,
  `created_by`               INT UNSIGNED       NULL,
  `created_at`                DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`                DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  INDEX `idx_users_role`   (`role`),
  INDEX `idx_users_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 1.2 Tokens (refresh / reset-password / verify-email) ────
CREATE TABLE IF NOT EXISTS `tokens` (
  `token_id`     INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `token`        VARCHAR(500)   NOT NULL,
  `user_id`      INT UNSIGNED   NOT NULL,
  `type`         ENUM('refresh','resetPassword','verifyEmail') NOT NULL,
  `expires`      DATETIME       NOT NULL,
  `blacklisted`  TINYINT(1)     NOT NULL DEFAULT 0,
  `created_at`   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`token_id`),
  UNIQUE KEY `uq_token` (`token`(255)),
  INDEX `idx_token_user` (`user_id`),
  CONSTRAINT `fk_token_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 1.3 OTP verifications (email login/verification codes) ──
CREATE TABLE IF NOT EXISTS `otp_verifications` (
  `id`          INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `email`       VARCHAR(150)   NOT NULL,
  `otp_code`    VARCHAR(10)    NOT NULL,
  `expires_at`  DATETIME       NOT NULL,
  `used`        TINYINT(1)     NOT NULL DEFAULT 0,
  `created_at`  DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_otp_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 1.4 System settings (keyed config — operator details, etc.) ──
CREATE TABLE IF NOT EXISTS `system_settings` (
  `setting_key`    VARCHAR(100)   NOT NULL PRIMARY KEY,
  `setting_value`  TEXT               NULL,
  `label`          VARCHAR(200)       NULL,
  `updated_by`     INT UNSIGNED       NULL,
  `updated_at`     DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 1.5 Audit logs (critical-action trail — general system requirement) ──
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `log_id`       BIGINT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `user_id`      INT UNSIGNED          NULL COMMENT 'NULL = system/unauthenticated action',
  `action`       VARCHAR(100)      NOT NULL COMMENT 'e.g. create, update, delete, login, issue_certificate',
  `entity_type`  VARCHAR(100)      NOT NULL COMMENT 'e.g. customer, weapon, training_schedule, invoice',
  `entity_id`    INT UNSIGNED          NULL,
  `before_data`  JSON                  NULL,
  `after_data`   JSON                  NULL,
  `ip_address`   VARCHAR(45)           NULL,
  `created_at`   DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`log_id`),
  INDEX `idx_audit_user`   (`user_id`),
  INDEX `idx_audit_entity` (`entity_type`, `entity_id`),
  INDEX `idx_audit_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 1.6 Integration logs (ERP outbound calls + internal API traffic) ──
-- Used by controllers/erp.controller.js (`/erp/logs`, `/erp/health` error
-- count). `integration` column: 'erp' for ERP integration endpoint calls,
-- 'internal_<module>' for regular system traffic tagged by route group.
CREATE TABLE IF NOT EXISTS `integration_logs` (
  `id`               BIGINT UNSIGNED     NOT NULL AUTO_INCREMENT,
  `correlation_id`   VARCHAR(64)         NOT NULL,
  `integration`      VARCHAR(64)         NOT NULL COMMENT 'erp | internal_<module>',
  `direction`        ENUM('outbound')    NOT NULL DEFAULT 'outbound',
  `method`           VARCHAR(10)         NOT NULL,
  `url`              TEXT                NOT NULL,
  `request_headers`  JSON                    NULL COMMENT 'Sensitive values masked',
  `request_payload`  LONGTEXT                NULL,
  `response_status`  SMALLINT UNSIGNED       NULL,
  `response_payload` LONGTEXT                NULL,
  `error_message`    TEXT                    NULL,
  `duration_ms`      INT UNSIGNED            NULL,
  `triggered_by`     INT UNSIGNED            NULL,
  `context`          VARCHAR(255)            NULL,
  `status`           ENUM('success','error','pending') NOT NULL DEFAULT 'pending',
  `created_at`       DATETIME            NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_integration` (`integration`),
  INDEX `idx_log_status`  (`status`),
  INDEX `idx_created_at`  (`created_at`),
  CONSTRAINT `fk_integration_log_triggered_by` FOREIGN KEY (`triggered_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- SECTION 2 — Firearm training domain
-- ============================================================

-- ── 2.1 Customers ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `customers` (
  `customer_id`     INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `customer_type`   ENUM('individual','company') NOT NULL DEFAULT 'individual',
  `full_name`       VARCHAR(200)       NULL COMMENT 'Required when customer_type = individual',
  `company_name`    VARCHAR(200)       NULL COMMENT 'Required when customer_type = company',
  `contact_phone`   VARCHAR(30)        NULL,
  `contact_email`   VARCHAR(150)       NULL,
  `address`         TEXT               NULL,
  `id_type`         VARCHAR(50)        NULL COMMENT 'e.g. National ID, Passport, Company Registration No.',
  `id_number`       VARCHAR(100)       NULL,
  `status`          ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `notes`           TEXT               NULL,
  `created_by`      INT UNSIGNED       NULL,
  `updated_by`      INT UNSIGNED       NULL,
  `created_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`customer_id`),
  INDEX `idx_customer_type`   (`customer_type`),
  INDEX `idx_customer_status` (`status`),
  INDEX `idx_customer_name`   (`full_name`),
  INDEX `idx_company_name`    (`company_name`),
  CONSTRAINT `fk_customer_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 2.2 Syllabuses ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `syllabuses` (
  `syllabus_id`   INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `title`         VARCHAR(200)   NOT NULL,
  `description`   TEXT               NULL,
  `duration`      VARCHAR(50)        NULL COMMENT 'e.g. "5 days", "40 hours"',
  `objectives`    TEXT               NULL,
  `status`        ENUM('draft','active','archived') NOT NULL DEFAULT 'draft',
  `created_by`    INT UNSIGNED       NULL,
  `updated_by`    INT UNSIGNED       NULL,
  `created_at`    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`syllabus_id`),
  INDEX `idx_syllabus_status` (`status`),
  CONSTRAINT `fk_syllabus_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 2.3 Topics (belong to a syllabus) ───────────────────────
CREATE TABLE IF NOT EXISTS `topics` (
  `topic_id`             INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `syllabus_id`          INT UNSIGNED   NOT NULL,
  `name`                 VARCHAR(200)   NOT NULL,
  `description`          TEXT               NULL,
  `learning_objectives`  TEXT               NULL,
  `estimated_duration`   VARCHAR(50)        NULL COMMENT 'e.g. "2 hours"',
  `sequence_order`       INT UNSIGNED   NOT NULL DEFAULT 0,
  `created_by`           INT UNSIGNED       NULL,
  `updated_by`           INT UNSIGNED       NULL,
  `created_at`           DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`           DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`topic_id`),
  INDEX `idx_topic_syllabus` (`syllabus_id`),
  CONSTRAINT `fk_topic_syllabus` FOREIGN KEY (`syllabus_id`)
    REFERENCES `syllabuses` (`syllabus_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_topic_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 2.4 Weapon types (lookup) ───────────────────────────────
CREATE TABLE IF NOT EXISTS `weapon_types` (
  `weapon_type_id`  INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `name`            VARCHAR(100)   NOT NULL UNIQUE,
  `description`     TEXT               NULL,
  `created_by`      INT UNSIGNED       NULL,
  `created_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`weapon_type_id`),
  CONSTRAINT `fk_weapon_type_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 2.5 Weapons (inventory) ─────────────────────────────────
CREATE TABLE IF NOT EXISTS `weapons` (
  `weapon_id`       INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `name`            VARCHAR(150)   NOT NULL,
  `weapon_type_id`  INT UNSIGNED       NULL,
  `customer_id`     INT UNSIGNED       NULL COMMENT 'Owning customer, if this weapon belongs to a client rather than the training operator',
  `serial_number`   VARCHAR(100)   NOT NULL UNIQUE,
  `cfr_car_number`  VARCHAR(100)       NULL UNIQUE COMMENT 'Certificate of Firearm Registration / Certificate of Arms Registration number',
  `manufacturer`    VARCHAR(150)       NULL,
  `status`          ENUM('available','under_maintenance','retired') NOT NULL DEFAULT 'available',
  `notes`           TEXT               NULL,
  `created_by`      INT UNSIGNED       NULL,
  `updated_by`      INT UNSIGNED       NULL,
  `created_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`weapon_id`),
  INDEX `idx_weapon_type`     (`weapon_type_id`),
  INDEX `idx_weapon_status`   (`status`),
  INDEX `idx_weapon_customer` (`customer_id`),
  CONSTRAINT `fk_weapon_type` FOREIGN KEY (`weapon_type_id`)
    REFERENCES `weapon_types` (`weapon_type_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_weapon_customer` FOREIGN KEY (`customer_id`)
    REFERENCES `customers` (`customer_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_weapon_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 2.6 Regions (Tanzania — lookup, seeded below) ───────────
CREATE TABLE IF NOT EXISTS `regions` (
  `region_id`   INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `name`        VARCHAR(100)   NOT NULL UNIQUE,
  `zone`        ENUM('mainland','zanzibar') NOT NULL DEFAULT 'mainland',
  `created_at`  DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`region_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 2.7 Training centers ────────────────────────────────────
CREATE TABLE IF NOT EXISTS `training_centers` (
  `center_id`       INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `name`            VARCHAR(200)   NOT NULL,
  `region_id`       INT UNSIGNED       NULL,
  `address`         TEXT               NULL,
  `contact_phone`   VARCHAR(30)        NULL,
  `contact_email`   VARCHAR(150)       NULL,
  `capacity`        INT UNSIGNED       NULL,
  `status`          ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `created_by`      INT UNSIGNED       NULL,
  `updated_by`      INT UNSIGNED       NULL,
  `created_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`center_id`),
  INDEX `idx_center_status` (`status`),
  INDEX `idx_center_region` (`region_id`),
  CONSTRAINT `fk_center_region` FOREIGN KEY (`region_id`)
    REFERENCES `regions` (`region_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_center_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 2.8 Training modules ────────────────────────────────────
CREATE TABLE IF NOT EXISTS `training_modules` (
  `module_id`       INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `code`            VARCHAR(50)        NULL UNIQUE COMMENT 'Short reference code, e.g. HG-101',
  `name`            VARCHAR(200)   NOT NULL,
  `description`     TEXT               NULL,
  `mask_weight`     DECIMAL(6,2)       NULL COMMENT 'Scoring weight/mask configuration for this module',
  `weapon_type_id`  INT UNSIGNED       NULL,
  `syllabus_id`     INT UNSIGNED       NULL,
  `topic_id`        INT UNSIGNED       NULL,
  `is_active`       TINYINT(1)     NOT NULL DEFAULT 1,
  `created_by`      INT UNSIGNED       NULL,
  `updated_by`      INT UNSIGNED       NULL,
  `created_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`module_id`),
  INDEX `idx_module_weapon_type` (`weapon_type_id`),
  INDEX `idx_module_syllabus`    (`syllabus_id`),
  INDEX `idx_module_topic`       (`topic_id`),
  INDEX `idx_module_active`      (`is_active`),
  CONSTRAINT `fk_module_weapon_type` FOREIGN KEY (`weapon_type_id`)
    REFERENCES `weapon_types` (`weapon_type_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_module_syllabus` FOREIGN KEY (`syllabus_id`)
    REFERENCES `syllabuses` (`syllabus_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_module_topic` FOREIGN KEY (`topic_id`)
    REFERENCES `topics` (`topic_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_module_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 2.9 Instructors ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `instructors` (
  `instructor_id`   INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `user_id`         INT UNSIGNED       NULL COMMENT 'Optional link to users table if instructor has a login',
  `center_id`       INT UNSIGNED       NULL COMMENT 'Home training center this instructor is attached to',
  `full_name`       VARCHAR(200)   NOT NULL,
  `contact_phone`   VARCHAR(30)        NULL,
  `contact_email`   VARCHAR(150)       NULL,
  `certification`   VARCHAR(200)       NULL COMMENT 'Instructor certification/qualification reference',
  `status`          ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `created_by`      INT UNSIGNED       NULL,
  `updated_by`      INT UNSIGNED       NULL,
  `created_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`instructor_id`),
  INDEX `idx_instructor_status` (`status`),
  INDEX `idx_instructor_center` (`center_id`),
  CONSTRAINT `fk_instructor_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_instructor_center` FOREIGN KEY (`center_id`) REFERENCES `training_centers` (`center_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_instructor_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 2.10 Training schedules ──────────────────────────────────
CREATE TABLE IF NOT EXISTS `training_schedules` (
  `schedule_id`     INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `module_id`       INT UNSIGNED   NOT NULL,
  `center_id`       INT UNSIGNED       NULL,
  `instructor_id`   INT UNSIGNED       NULL,
  `start_date`      DATE           NOT NULL,
  `end_date`        DATE               NULL,
  `capacity`        INT UNSIGNED       NULL,
  `status`          ENUM('scheduled','ongoing','completed','cancelled') NOT NULL DEFAULT 'scheduled',
  `notes`           TEXT               NULL,
  `created_by`      INT UNSIGNED       NULL,
  `updated_by`      INT UNSIGNED       NULL,
  `created_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`schedule_id`),
  INDEX `idx_schedule_module`     (`module_id`),
  INDEX `idx_schedule_center`     (`center_id`),
  INDEX `idx_schedule_instructor` (`instructor_id`),
  INDEX `idx_schedule_status`     (`status`),
  INDEX `idx_schedule_dates`      (`start_date`, `end_date`),
  CONSTRAINT `fk_schedule_module` FOREIGN KEY (`module_id`)
    REFERENCES `training_modules` (`module_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_schedule_center` FOREIGN KEY (`center_id`)
    REFERENCES `training_centers` (`center_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_schedule_instructor` FOREIGN KEY (`instructor_id`)
    REFERENCES `instructors` (`instructor_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_schedule_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 2.11 Training participants (enrollment link table) ─────
CREATE TABLE IF NOT EXISTS `training_participants` (
  `participant_id`      INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `schedule_id`          INT UNSIGNED   NOT NULL,
  `customer_id`          INT UNSIGNED   NOT NULL COMMENT 'Trainee — links to customers table',
  `enrollment_status`    ENUM('enrolled','attended','no_show','withdrawn') NOT NULL DEFAULT 'enrolled',
  `created_by`           INT UNSIGNED       NULL,
  `created_at`           DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`           DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`participant_id`),
  UNIQUE KEY `uq_schedule_customer` (`schedule_id`, `customer_id`),
  INDEX `idx_participant_customer` (`customer_id`),
  CONSTRAINT `fk_participant_schedule` FOREIGN KEY (`schedule_id`)
    REFERENCES `training_schedules` (`schedule_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_participant_customer` FOREIGN KEY (`customer_id`)
    REFERENCES `customers` (`customer_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_participant_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 2.10a Training participant attendees ────────────────────
-- When a company customer enrolls, this lists the actual named individuals
-- who will attend on the company's behalf (name + mobile). Not used for
-- individual-customer enrollments.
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

-- ── 2.12 Training results ───────────────────────────────────
CREATE TABLE IF NOT EXISTS `training_results` (
  `result_id`            INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  `participant_id`       INT UNSIGNED   NOT NULL,
  `attendee_id`          INT UNSIGNED       NULL COMMENT 'Set for company enrollments — the specific named attendee this result belongs to. NULL for individual-customer enrollments, where the result belongs to the participant directly.',
  `schedule_id`          INT UNSIGNED   NOT NULL,
  `module_id`            INT UNSIGNED   NOT NULL,
  `score`                DECIMAL(6,2)       NULL,
  `grade`                VARCHAR(10)        NULL,
  `pass_status`          ENUM('pass','fail') NULL,
  `instructor_remarks`   TEXT               NULL,
  `certificate_status`   ENUM('not_issued','issued','revoked') NOT NULL DEFAULT 'not_issued',
  `certificate_number`   VARCHAR(100)       NULL UNIQUE,
  `issued_at`            DATETIME           NULL,
  `issued_by`            INT UNSIGNED       NULL,
  `created_by`           INT UNSIGNED       NULL,
  `updated_by`           INT UNSIGNED       NULL,
  `created_at`           DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`           DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`result_id`),
  -- Not UNIQUE: for company enrollments, several attendees share the same
  -- participant_id, so (participant_id, module_id) alone can legitimately
  -- repeat. True duplicate-prevention (per participant when attendee_id is
  -- NULL, per attendee when it's set) is enforced in trainingResult.model.js
  -- via a NULL-safe (<=>) check, since MySQL/MariaDB unique indexes treat
  -- NULL as distinct from itself and can't express this directly.
  INDEX `idx_result_participant_module` (`participant_id`, `module_id`),
  INDEX `idx_result_attendee`  (`attendee_id`),
  INDEX `idx_result_schedule` (`schedule_id`),
  INDEX `idx_result_module`   (`module_id`),
  INDEX `idx_result_pass`     (`pass_status`),
  INDEX `idx_result_cert`     (`certificate_status`),
  CONSTRAINT `fk_result_participant` FOREIGN KEY (`participant_id`)
    REFERENCES `training_participants` (`participant_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_result_attendee` FOREIGN KEY (`attendee_id`)
    REFERENCES `training_participant_attendees` (`attendee_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_result_schedule` FOREIGN KEY (`schedule_id`)
    REFERENCES `training_schedules` (`schedule_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_result_module` FOREIGN KEY (`module_id`)
    REFERENCES `training_modules` (`module_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_result_issued_by` FOREIGN KEY (`issued_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_result_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- SECTION 3 — Invoicing & payments
-- (adapted from the ICDV invoicing module — billed party is now
--  a `customer`, and invoices optionally reference a training
--  schedule, instead of an `icdv` tenant)
-- ============================================================

-- ── 3.1 Invoice items catalog ───────────────────────────────
CREATE TABLE IF NOT EXISTS `invoice_items` (
  `item_id`       INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  `name`          VARCHAR(200)    NOT NULL,
  `description`   TEXT                NULL,
  `default_rate`  DECIMAL(15,2)  NOT NULL DEFAULT 0,
  `unit`          VARCHAR(50)    NOT NULL DEFAULT 'session' COMMENT 'session | fixed | trainee | certificate | etc',
  `gfs_code`      VARCHAR(20)        NULL COMMENT 'GePG revenue code billed for this item',
  `status`        ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `created_by`    INT UNSIGNED        NULL,
  `updated_by`    INT UNSIGNED        NULL,
  `created_at`    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`item_id`),
  CONSTRAINT `fk_invoice_item_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 3.2 Invoices ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `invoices` (
  `invoice_id`             INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  `invoice_number`         VARCHAR(30)     NOT NULL UNIQUE COMMENT 'DDMMYYYY-NN format',
  `customer_id`            INT UNSIGNED    NOT NULL COMMENT 'Billed customer',
  `schedule_id`            INT UNSIGNED        NULL COMMENT 'Related training schedule, if applicable',
  `issued_date`            DATE            NOT NULL,
  `due_date`               DATE                NULL,
  `status`                 ENUM('invoiced','approved','paid','cancelled') NOT NULL DEFAULT 'invoiced',
  `notes`                  TEXT                NULL COMMENT 'Bank details, payment instructions etc',
  `withholding_tax_rate`   DECIMAL(5,2)   NOT NULL DEFAULT 0.00 COMMENT 'WHT percentage, if applicable',
  `wht_enabled`            TINYINT(1)     NOT NULL DEFAULT 1,
  `vat_enabled`            TINYINT(1)     NOT NULL DEFAULT 1,
  `vat_rate`               DECIMAL(5,2)   NOT NULL DEFAULT 18.00,
  `vat_amount`             DECIMAL(15,2)  NOT NULL DEFAULT 0,
  `subtotal`               DECIMAL(15,2)  NOT NULL DEFAULT 0,
  `withholding_tax_amount` DECIMAL(15,2)  NOT NULL DEFAULT 0,
  `total_amount`           DECIMAL(15,2)  NOT NULL DEFAULT 0,
  `pay_option`             TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'GePG billPayOption: 1 full,2 partial,3 exact,4 any,5 limited',
  `min_pay_amount`         DECIMAL(15,2)       NULL COMMENT 'Smallest instalment; only meaningful for pay_option 2/4/5',
  `control_number`         VARCHAR(20)         NULL,
  `control_number_status`  ENUM('none','requested','issued','failed','cancelled','expired') NOT NULL DEFAULT 'none',
  `control_number_requested_at` DATETIME       NULL,
  `control_number_requested_by` INT UNSIGNED   NULL,
  `control_number_response` LONGTEXT           NULL COMMENT 'Raw last response from the Middleware, for troubleshooting',
  `gepg_ref`               VARCHAR(100)        NULL COMMENT 'The billId sent to the Middleware (invoice_number, or -R1/-R2... after a refused retry)',
  `gepg_bill_id`           VARCHAR(100)        NULL COMMENT 'The Middleware''s own bill id',
  `gepg_sent_at`           DATETIME            NULL,
  `gepg_sent_amount`       DECIMAL(15,2)       NULL,
  `gepg_attempts`          INT UNSIGNED   NOT NULL DEFAULT 0 COMMENT 'Refused attempts; each gets its own -R<n> reference',
  `gepg_failure_code`      VARCHAR(20)         NULL,
  `gepg_failure_reason`    VARCHAR(500)        NULL,
  `gepg_status_checked_at` DATETIME            NULL,
  `approved_by`            INT UNSIGNED        NULL,
  `approved_at`            DATETIME            NULL,
  `paid_at`                DATETIME            NULL,
  `paid_by`                INT UNSIGNED        NULL,
  `cancelled_at`           DATETIME            NULL,
  `cancelled_by`           INT UNSIGNED        NULL,
  `cancellation_reason`    TEXT                NULL,
  `created_by`             INT UNSIGNED        NULL,
  `updated_by`             INT UNSIGNED        NULL,
  `created_at`             DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`             DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`invoice_id`),
  INDEX `idx_invoice_customer` (`customer_id`),
  INDEX `idx_invoice_schedule` (`schedule_id`),
  INDEX `idx_invoice_status`   (`status`),
  INDEX `idx_invoice_issued`   (`issued_date`),
  INDEX `idx_invoice_gepg_ref` (`gepg_ref`),
  CONSTRAINT `fk_invoice_customer` FOREIGN KEY (`customer_id`)
    REFERENCES `customers` (`customer_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_invoice_schedule` FOREIGN KEY (`schedule_id`)
    REFERENCES `training_schedules` (`schedule_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_invoice_approved_by` FOREIGN KEY (`approved_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_invoice_paid_by` FOREIGN KEY (`paid_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_invoice_cancelled_by` FOREIGN KEY (`cancelled_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_invoice_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_invoice_control_requested_by` FOREIGN KEY (`control_number_requested_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 3.3 Invoice line items ───────────────────────────────────
CREATE TABLE IF NOT EXISTS `invoice_line_items` (
  `line_id`       INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  `invoice_id`    INT UNSIGNED    NOT NULL,
  `item_id`       INT UNSIGNED        NULL COMMENT 'NULL = free-text line item',
  `schedule_id`   INT UNSIGNED        NULL COMMENT 'NULL = not linked to a specific training schedule',
  `description`   TEXT            NOT NULL,
  `unit`          VARCHAR(50)    NOT NULL DEFAULT 'session',
  `quantity`      DECIMAL(10,2)  NOT NULL DEFAULT 1,
  `unit_price`    DECIMAL(15,2)  NOT NULL DEFAULT 0,
  `gfs_code`      VARCHAR(20)        NULL COMMENT 'Copied from invoice_items.gfs_code at creation, editable per line',
  `line_total`    DECIMAL(15,2)  NOT NULL DEFAULT 0,
  `sort_order`    SMALLINT       NOT NULL DEFAULT 0,
  `created_at`    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`line_id`),
  INDEX `idx_line_invoice`  (`invoice_id`),
  INDEX `idx_line_item`     (`item_id`),
  INDEX `idx_line_schedule` (`schedule_id`),
  CONSTRAINT `fk_line_invoice` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`invoice_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_line_item` FOREIGN KEY (`item_id`) REFERENCES `invoice_items` (`item_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_line_schedule` FOREIGN KEY (`schedule_id`) REFERENCES `training_schedules` (`schedule_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 3.3b Invoice participants (company invoices) ─────────────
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

-- ── 3.4 Invoice payments / evidence ──────────────────────────
CREATE TABLE IF NOT EXISTS `invoice_payments` (
  `payment_id`      INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  `invoice_id`      INT UNSIGNED    NOT NULL,
  `source`          ENUM('manual','gepg') NOT NULL DEFAULT 'manual',
  `document_type`   ENUM('evidence','receipt')     NULL DEFAULT NULL
                     COMMENT 'evidence = proof of payment uploaded by finance_officer, receipt = official receipt issued; NULL for a GePG-sourced row (source=gepg)',
  `amount_paid`     DECIMAL(15,2)   NOT NULL DEFAULT 0,
  `payment_method`  VARCHAR(50)         NULL COMMENT 'e.g. bank_transfer, cash, mobile_money, cheque',
  `payment_reference` VARCHAR(100)      NULL,
  `gepg_transaction_id` VARCHAR(100)    NULL UNIQUE COMMENT 'Dedupes repeated payment.received events',
  `gepg_receipt`    VARCHAR(50)         NULL,
  `channel`         VARCHAR(50)         NULL COMMENT 'e.g. MB (mobile banking), PSP channel code',
  `psp_name`        VARCHAR(120)        NULL,
  `paid_at`         DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `paid_by`         INT UNSIGNED        NULL,
  `evidence_path`   VARCHAR(500)        NULL COMMENT 'Uploaded receipt file path',
  `evidence_name`   VARCHAR(200)        NULL,
  `notes`           TEXT                NULL,
  `created_at`      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`payment_id`),
  INDEX `idx_payment_invoice` (`invoice_id`),
  INDEX `idx_payment_type`    (`document_type`),
  CONSTRAINT `fk_payment_invoice` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`invoice_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_payment_paid_by` FOREIGN KEY (`paid_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 3.5 GePG webhook events (dedup) ───────────────────────────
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

-- ── 3.6 GFS codes (saved list, picked by dropdown on invoice items/lines) ─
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

-- ============================================================
-- SECTION 4 — Seed data
-- ============================================================

INSERT IGNORE INTO `weapon_types` (`name`, `description`) VALUES
  ('Handgun',         'Pistols and revolvers'),
  ('Rifle',           'Long guns, including semi-automatic and bolt-action'),
  ('Shotgun',         'Shotguns for tactical and marksmanship training'),
  ('Submachine Gun',  'Compact automatic/semi-automatic firearms');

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

INSERT IGNORE INTO `system_settings` (`setting_key`, `setting_value`, `label`) VALUES
  ('operator_name',         '',  'Training operator / company name'),
  ('operator_address',      '',  'Training operator address'),
  ('operator_phone',        '',  'Training operator phone'),
  ('operator_email',        '',  'Training operator email'),
  ('operator_tin',          '',  'Tax Identification Number'),
  ('operator_vrn',          '',  'VAT Registration Number'),
  ('operator_bank_name',    '',  'Bank name for payment instructions'),
  ('operator_bank_account', '',  'Bank account number'),
  ('operator_bank_branch',  '',  'Bank branch');

-- First super-admin login — CHANGE THIS PASSWORD IMMEDIATELY after first login.
-- password_hash below corresponds to bcrypt("ChangeMe123!") — replace before
-- running in production, or update via the app's password reset flow.
INSERT IGNORE INTO `users`
  (`user_id`, `full_name`, `username`, `email`, `password_hash`, `role`, `status`, `must_change_password`)
VALUES
  (1, 'System Administrator', 'admin', 'admin@example.com',
   '$2a$10$CwTycUXWue0Thq9StjUM0uJ8Q4v7HvQm4vqDRfaMH2q8Fmqk5rGYK',
   'training_system_admin', 'active', 1);

SET FOREIGN_KEY_CHECKS = 1;
