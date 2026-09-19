/**
 * Firearm Training Management System — Role & permissions
 *
 * training_system_admin : Full platform access — users, weapons, syllabuses,
 *                          training centers, schedules, invoicing, reporting.
 * training_admin        : Day-to-day admin of syllabuses/schedules/centers,
 *                          no user management, no financial approval.
 * instructor             : Runs training sessions, records results, issues
 *                          certificates for their own sessions.
 * finance_officer        : Invoicing, expenses, payments, and financial
 *                          reporting only.
 * data_entry_officer     : Front-desk/registration — customers, enrollments,
 *                          basic records. No financial approval.
 * management_reporting   : Read-only access across the system for reporting.
 */

const allRoles = {
  training_system_admin: [
    'getUsers',           'manageUsers',
    'getCustomers',       'manageCustomers',
    'getSyllabuses',      'manageSyllabuses',
    'getTopics',          'manageTopics',
    'getTrainingModules', 'manageTrainingModules',
    'getWeapons',         'manageWeapons',
    'getTrainingCenters', 'manageTrainingCenters',
    'getInstructors',     'manageInstructors',
    'getTrainingSchedules', 'manageTrainingSchedules',
    'getTrainingResults', 'manageTrainingResults',
    'issueCertificates',
    'viewInvoices',       'manageInvoices',
    'viewPayments',       'managePayments',
    'viewExpenses',       'manageExpenses',
    'manageSystemSettings',
    'viewReports',
  ],

  training_admin: [
    'getCustomers',       'manageCustomers',
    'getSyllabuses',      'manageSyllabuses',
    'getTopics',          'manageTopics',
    'getTrainingModules', 'manageTrainingModules',
    'getWeapons',         'manageWeapons',
    'getTrainingCenters', 'manageTrainingCenters',
    'getInstructors',     'manageInstructors',
    'getTrainingSchedules', 'manageTrainingSchedules',
    'getTrainingResults',
    'viewReports',
  ],

  instructor: [
    'getCustomers',
    'getSyllabuses',
    'getTrainingModules',
    'getWeapons',
    'getTrainingCenters',
    'getTrainingSchedules',
    'getTrainingResults',  'manageTrainingResults',
    'issueCertificates',
  ],

  finance_officer: [
    'getCustomers',
    'viewInvoices',       'manageInvoices',
    'viewPayments',       'managePayments',
    'viewExpenses',       'manageExpenses',
    'viewReports',
  ],

  data_entry_officer: [
    'getCustomers',       'manageCustomers',
    'getSyllabuses',
    'getTrainingModules',
    'getWeapons',
    'getTrainingCenters',
    'getTrainingSchedules',
    'getTrainingResults',
  ],

  management_reporting: [
    'getCustomers',
    'getSyllabuses',
    'getTrainingModules',
    'getWeapons',
    'getTrainingCenters',
    'getInstructors',
    'getTrainingSchedules',
    'getTrainingResults',
    'viewInvoices',
    'viewPayments',
    'viewExpenses',
    'viewReports',
  ],
};

const roles      = Object.keys(allRoles);
const roleRights = new Map(Object.entries(allRoles));

/** Returns true when the user is the top platform role — bypasses all right checks */
const isSuperAdmin = (user) => user && user.role === 'training_system_admin';

module.exports = {
  roles,
  roleRights,
  isSuperAdmin,
};
