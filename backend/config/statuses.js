/**
 * Firearm Training Management System
 * Status definitions — single source of truth for all entities
 */

const CUSTOMER_TYPES = {
  INDIVIDUAL: 'individual',
  COMPANY:    'company',
};
const CUSTOMER_TYPE_LIST = Object.values(CUSTOMER_TYPES);

const CUSTOMER_STATUSES = {
  ACTIVE:   'active',
  INACTIVE: 'inactive',
};
const CUSTOMER_STATUS_LIST = Object.values(CUSTOMER_STATUSES);

const SYLLABUS_STATUSES = {
  DRAFT:    'draft',
  ACTIVE:   'active',
  ARCHIVED: 'archived',
};
const SYLLABUS_STATUS_LIST = Object.values(SYLLABUS_STATUSES);
const SYLLABUS_STATUS_TRANSITIONS = {
  draft:    ['active', 'archived'],
  active:   ['archived'],
  archived: ['draft'],
};

const WEAPON_STATUSES = {
  AVAILABLE:         'available',
  UNDER_MAINTENANCE: 'under_maintenance',
  RETIRED:           'retired',
};
const WEAPON_STATUS_LIST = Object.values(WEAPON_STATUSES);

const TRAINING_CENTER_STATUSES = {
  ACTIVE:   'active',
  INACTIVE: 'inactive',
};
const TRAINING_CENTER_STATUS_LIST = Object.values(TRAINING_CENTER_STATUSES);

const INSTRUCTOR_STATUSES = {
  ACTIVE:   'active',
  INACTIVE: 'inactive',
};
const INSTRUCTOR_STATUS_LIST = Object.values(INSTRUCTOR_STATUSES);

const TRAINING_SCHEDULE_STATUSES = {
  SCHEDULED: 'scheduled',
  ONGOING:   'ongoing',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};
const TRAINING_SCHEDULE_STATUS_LIST = Object.values(TRAINING_SCHEDULE_STATUSES);
const TRAINING_SCHEDULE_STATUS_TRANSITIONS = {
  scheduled: ['ongoing', 'cancelled'],
  ongoing:   ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

const ENROLLMENT_STATUSES = {
  ENROLLED:  'enrolled',
  ATTENDED:  'attended',
  NO_SHOW:   'no_show',
  WITHDRAWN: 'withdrawn',
};
const ENROLLMENT_STATUS_LIST = Object.values(ENROLLMENT_STATUSES);

const PASS_STATUSES = {
  PASS: 'pass',
  FAIL: 'fail',
};
const PASS_STATUS_LIST = Object.values(PASS_STATUSES);

const CERTIFICATE_STATUSES = {
  NOT_ISSUED: 'not_issued',
  ISSUED:     'issued',
  REVOKED:    'revoked',
};
const CERTIFICATE_STATUS_LIST = Object.values(CERTIFICATE_STATUSES);

// Invoice status (kept in sync with database/schema.sql `invoices.status`)
const INVOICE_STATUSES = {
  INVOICED:  'invoiced',
  APPROVED:  'approved',
  PAID:      'paid',
  CANCELLED: 'cancelled',
};
const INVOICE_STATUS_LIST = Object.values(INVOICE_STATUSES);

module.exports = {
  CUSTOMER_TYPES, CUSTOMER_TYPE_LIST,
  CUSTOMER_STATUSES, CUSTOMER_STATUS_LIST,
  SYLLABUS_STATUSES, SYLLABUS_STATUS_LIST, SYLLABUS_STATUS_TRANSITIONS,
  WEAPON_STATUSES, WEAPON_STATUS_LIST,
  TRAINING_CENTER_STATUSES, TRAINING_CENTER_STATUS_LIST,
  INSTRUCTOR_STATUSES, INSTRUCTOR_STATUS_LIST,
  TRAINING_SCHEDULE_STATUSES, TRAINING_SCHEDULE_STATUS_LIST, TRAINING_SCHEDULE_STATUS_TRANSITIONS,
  ENROLLMENT_STATUSES, ENROLLMENT_STATUS_LIST,
  PASS_STATUSES, PASS_STATUS_LIST,
  CERTIFICATE_STATUSES, CERTIFICATE_STATUS_LIST,
  INVOICE_STATUSES, INVOICE_STATUS_LIST,
};
