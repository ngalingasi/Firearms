/**
 * dashboard.model.js
 *
 * Aggregated, real counts and summaries for the home dashboard — replaces
 * the generic TailAdmin template demo widgets (visitor sessions, acquisition
 * channels, etc.) that were previously shown at "/" with numbers that
 * actually reflect this system's own data: customers, weapons, training
 * activity, and (for roles permitted to see it) invoicing/expenses.
 */

'use strict';

const { query } = require('../config/database');

const getOverview = async () => {
  const [[customerCounts], [weaponCounts], [instructorCount], [moduleCount], [centerCount]] = await Promise.all([
    query(`SELECT
             COUNT(*) AS total,
             SUM(customer_type = 'individual') AS individuals,
             SUM(customer_type = 'company')    AS companies
           FROM customers WHERE status = 'active'`),
    query(`SELECT
             COUNT(*) AS total,
             SUM(status = 'available')        AS available,
             SUM(status = 'under_maintenance') AS under_maintenance,
             SUM(status = 'retired')          AS retired
           FROM weapons`),
    query(`SELECT COUNT(*) AS total FROM instructors WHERE status = 'active'`),
    query(`SELECT COUNT(*) AS total FROM training_modules WHERE is_active = 1`),
    query(`SELECT COUNT(*) AS total FROM training_centers WHERE status = 'active'`),
  ]);

  return {
    customers:   { total: Number(customerCounts.total) || 0, individuals: Number(customerCounts.individuals) || 0, companies: Number(customerCounts.companies) || 0 },
    weapons:     { total: Number(weaponCounts.total) || 0, available: Number(weaponCounts.available) || 0, under_maintenance: Number(weaponCounts.under_maintenance) || 0, retired: Number(weaponCounts.retired) || 0 },
    instructors: Number(instructorCount.total) || 0,
    modules:     Number(moduleCount.total) || 0,
    centers:     Number(centerCount.total) || 0,
  };
};

const getUpcomingSchedules = async (limit = 6) => {
  return query(
    `SELECT s.schedule_id, s.start_date, s.end_date, s.status, s.capacity,
            m.name AS module_name, c.name AS center_name, i.full_name AS instructor_name,
            (SELECT COUNT(*) FROM training_participants p WHERE p.schedule_id = s.schedule_id) AS enrolled_count
     FROM training_schedules s
     JOIN training_modules m   ON m.module_id = s.module_id
     LEFT JOIN training_centers c ON c.center_id = s.center_id
     LEFT JOIN instructors i      ON i.instructor_id = s.instructor_id
     WHERE s.status IN ('scheduled', 'ongoing') AND s.start_date >= CURDATE()
     ORDER BY s.start_date ASC
     LIMIT ?`,
    [limit]
  );
};

const getResultsSummary = async () => {
  const [[thisMonth], recent] = await Promise.all([
    query(
      `SELECT
         COUNT(*) AS total,
         SUM(pass_status = 'pass') AS passed,
         SUM(pass_status = 'fail') AS failed
       FROM training_results
       WHERE MONTH(created_at) = MONTH(CURDATE()) AND YEAR(created_at) = YEAR(CURDATE())`
    ),
    query(
      `SELECT r.result_id, r.score, r.grade, r.pass_status, r.certificate_status, r.created_at,
              m.name AS module_name,
              COALESCE(a.full_name, c.full_name, c.company_name) AS participant_name
       FROM training_results r
       JOIN training_modules m ON m.module_id = r.module_id
       JOIN training_participants p ON p.participant_id = r.participant_id
       JOIN customers c ON c.customer_id = p.customer_id
       LEFT JOIN training_participant_attendees a ON a.attendee_id = r.attendee_id
       ORDER BY r.created_at DESC
       LIMIT 6`
    ),
  ]);

  const total = Number(thisMonth.total) || 0;
  const passed = Number(thisMonth.passed) || 0;
  return {
    this_month: { total, passed, failed: Number(thisMonth.failed) || 0, pass_rate: total ? Math.round((passed / total) * 100) : null },
    recent,
  };
};

/** Financial summary — only meaningful for roles with viewInvoices/viewExpenses
 *  rights; the controller decides whether to call this at all. */
const getFinancialSummary = async () => {
  const [[invoiceTotals], [expenseTotals], [monthInvoiced], [monthExpenses]] = await Promise.all([
    query(
      `SELECT
         SUM(status IN ('invoiced','approved')) AS outstanding_count,
         SUM(CASE WHEN status IN ('invoiced','approved') THEN total_amount ELSE 0 END) AS outstanding_amount,
         SUM(status = 'paid') AS paid_count,
         SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END) AS paid_amount
       FROM invoices`
    ),
    query(`SELECT COUNT(*) AS total, COALESCE(SUM(total_amount), 0) AS amount FROM expenses`),
    query(
      `SELECT COALESCE(SUM(total_amount), 0) AS amount FROM invoices
       WHERE MONTH(issued_date) = MONTH(CURDATE()) AND YEAR(issued_date) = YEAR(CURDATE())`
    ),
    query(
      `SELECT COALESCE(SUM(total_amount), 0) AS amount FROM expenses
       WHERE MONTH(expense_date) = MONTH(CURDATE()) AND YEAR(expense_date) = YEAR(CURDATE())`
    ),
  ]);

  return {
    outstanding: { count: Number(invoiceTotals.outstanding_count) || 0, amount: Number(invoiceTotals.outstanding_amount) || 0 },
    paid:        { count: Number(invoiceTotals.paid_count) || 0, amount: Number(invoiceTotals.paid_amount) || 0 },
    expenses:    { count: Number(expenseTotals.total) || 0, amount: Number(expenseTotals.amount) || 0 },
    this_month:  { invoiced: Number(monthInvoiced.amount) || 0, expenses: Number(monthExpenses.amount) || 0 },
  };
};

module.exports = { getOverview, getUpcomingSchedules, getResultsSummary, getFinancialSummary };
