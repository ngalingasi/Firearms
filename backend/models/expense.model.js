/**
 * expense.model.js
 *
 * Handles:
 *   - Expense items catalog (CRUD)
 *   - Expenses (CRUD), optionally billed against a customer
 *   - Expense line items
 *   - Expense number generation (DDMMYYYY-NN)
 *
 * Mirrors invoice.model.js's conventions exactly, but simpler — Expenses
 * are internal spend-tracking records, not a billing workflow, so there's
 * no approve/cancel/paid status machine and no payment evidence here.
 */

'use strict';

const httpStatus          = require('http-status');
const { query, transaction, connQuery } = require('../config/database');
const ApiError             = require('../utils/ApiError');
const { buildPagination }  = require('../utils/paginate');

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

const pad = (n, len = 2) => String(n).padStart(len, '0');

/**
 * Generate expense number: DDMMYYYY-NN
 * NN is a per-day sequential counter (independent of the invoice sequence).
 */
const generateExpenseNumber = async () => {
  const now = new Date();
  const prefix = `${pad(now.getDate())}${pad(now.getMonth() + 1)}${now.getFullYear()}`;
  const like   = `${prefix}-%`;
  const [{ last }] = await query(
    `SELECT MAX(CAST(SUBSTRING_INDEX(expense_number, '-', -1) AS UNSIGNED)) AS last
     FROM expenses WHERE expense_number LIKE ?`,
    [like]
  );
  const seq = (last || 0) + 1;
  return `${prefix}-${pad(seq, 2)}`;
};

// ─────────────────────────────────────────────────────────────────────────────
// EXPENSE ITEMS CATALOG
// ─────────────────────────────────────────────────────────────────────────────

const createExpenseItem = async (body, createdBy) => {
  const { name, description = null, default_rate = 0, unit = 'unit', status = 'active' } = body;
  const r = await query(
    `INSERT INTO expense_items (name, description, default_rate, unit, status, created_by)
     VALUES (?,?,?,?,?,?)`,
    [name, description, parseFloat(default_rate), unit, status, createdBy]
  );
  return getExpenseItemById(r.insertId);
};

const getExpenseItems = async ({ status } = {}) => {
  let sql = 'SELECT * FROM expense_items';
  const params = [];
  if (status) { sql += ' WHERE status=?'; params.push(status); }
  sql += ' ORDER BY name';
  return query(sql, params);
};

const getExpenseItemById = async (id) => {
  const [row] = await query('SELECT * FROM expense_items WHERE item_id=?', [id]);
  if (!row) throw new ApiError(httpStatus.NOT_FOUND, 'Expense item not found');
  return row;
};

const updateExpenseItem = async (id, body, updatedBy) => {
  await getExpenseItemById(id);
  const fields = []; const params = [];
  const allowed = ['name', 'description', 'default_rate', 'unit', 'status'];
  for (const k of allowed) {
    if (body[k] !== undefined) { fields.push(`${k}=?`); params.push(body[k]); }
  }
  if (!fields.length) return getExpenseItemById(id);
  fields.push('updated_by=?');
  params.push(updatedBy, id);
  await query(`UPDATE expense_items SET ${fields.join(',')} WHERE item_id=?`, params);
  return getExpenseItemById(id);
};

const deleteExpenseItem = async (id) => {
  await getExpenseItemById(id);
  // Soft-delete to preserve history on existing expenses
  await query(`UPDATE expense_items SET status='inactive' WHERE item_id=?`, [id]);
};

// ─────────────────────────────────────────────────────────────────────────────
// EXPENSES
// ─────────────────────────────────────────────────────────────────────────────

const getExpenseById = async (id) => {
  const [exp] = await query(
    `SELECT ex.*,
       c.full_name AS customer_full_name, c.company_name AS customer_company_name,
       uc.full_name AS created_by_name
     FROM expenses ex
     LEFT JOIN customers c ON c.customer_id = ex.customer_id
     LEFT JOIN users uc    ON uc.user_id    = ex.created_by
     WHERE ex.expense_id=?`,
    [id]
  );
  if (!exp) throw new ApiError(httpStatus.NOT_FOUND, 'Expense not found');

  exp.line_items = await query(
    `SELECT el.*, ei.name AS catalog_item_name
     FROM expense_line_items el
     LEFT JOIN expense_items ei ON ei.item_id = el.item_id
     WHERE el.expense_id=?
     ORDER BY el.sort_order, el.line_id`,
    [id]
  );

  return exp;
};

const getExpenses = async ({ page, limit, customer_id, date_from, date_to, search } = {}) => {
  const { limit: l, offset, paginate } = buildPagination(page, limit);
  let where = '1=1'; const params = [];
  if (customer_id) { where += ' AND ex.customer_id=?'; params.push(customer_id); }
  if (date_from)    { where += ' AND DATE(ex.expense_date)>=?'; params.push(date_from); }
  if (date_to)      { where += ' AND DATE(ex.expense_date)<=?'; params.push(date_to); }
  if (search)       {
    where += ' AND (ex.expense_number LIKE ? OR ex.notes LIKE ? OR c.full_name LIKE ? OR c.company_name LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }

  const [{ total }] = await query(
    `SELECT COUNT(*) AS total FROM expenses ex LEFT JOIN customers c ON c.customer_id=ex.customer_id WHERE ${where}`,
    params
  );

  const [sums] = await query(
    `SELECT COALESCE(SUM(ex.total_amount), 0) AS grand_total
     FROM expenses ex LEFT JOIN customers c ON c.customer_id=ex.customer_id WHERE ${where}`,
    params
  );

  const rows = await query(
    `SELECT ex.*, c.full_name AS customer_full_name, c.company_name AS customer_company_name,
       uc.full_name AS created_by_name,
       (SELECT COUNT(*) FROM expense_line_items el WHERE el.expense_id=ex.expense_id) AS line_count
     FROM expenses ex
     LEFT JOIN customers c ON c.customer_id=ex.customer_id
     LEFT JOIN users uc    ON uc.user_id=ex.created_by
     WHERE ${where}
     ORDER BY ex.expense_date DESC, ex.expense_id DESC
     LIMIT ? OFFSET ?`,
    [...params, l, offset]
  );

  const result = paginate(rows, total);
  result.grand_total = Number(sums.grand_total);
  return result;
};

const createExpense = async (body, createdBy) => {
  const {
    customer_id = null, expense_date, notes = null,
    line_items = [],   // array of { item_id?, description, unit, quantity, unit_price, sort_order? }
  } = body;

  if (!expense_date) throw new ApiError(httpStatus.BAD_REQUEST, 'expense_date is required');
  if (!line_items.length) throw new ApiError(httpStatus.BAD_REQUEST, 'At least one line item is required');

  const expense_number = await generateExpenseNumber();

  const preparedLines = line_items.map((l, idx) => {
    const qty   = parseFloat(l.quantity)   || 0;
    const price = parseFloat(l.unit_price) || 0;
    return {
      item_id:     l.item_id || null,
      description: l.description || '',
      unit:        l.unit || 'unit',
      quantity:    qty,
      unit_price:  price,
      line_total:  parseFloat((qty * price).toFixed(2)),
      sort_order:  l.sort_order ?? idx,
    };
  });

  const total_amount = parseFloat(preparedLines.reduce((s, l) => s + l.line_total, 0).toFixed(2));

  return transaction(async (conn) => {
    const r = await connQuery(conn,
      `INSERT INTO expenses (expense_number, customer_id, expense_date, notes, total_amount, created_by)
       VALUES (?,?,?,?,?,?)`,
      [expense_number, customer_id, expense_date, notes, total_amount, createdBy]
    );
    const expenseId = r.insertId;

    for (const line of preparedLines) {
      await connQuery(conn,
        `INSERT INTO expense_line_items (expense_id, item_id, description, unit, quantity, unit_price, line_total, sort_order)
         VALUES (?,?,?,?,?,?,?,?)`,
        [expenseId, line.item_id, line.description, line.unit, line.quantity, line.unit_price, line.line_total, line.sort_order]
      );
    }

    return expenseId;
  }).then(expenseId => getExpenseById(expenseId));
};

const updateExpense = async (id, body, updatedBy) => {
  const exp = await getExpenseById(id);

  return transaction(async (conn) => {
    const hFields = []; const hParams = [];
    const hAllowed = ['customer_id', 'expense_date', 'notes'];
    for (const k of hAllowed) {
      if (body[k] !== undefined) { hFields.push(`${k}=?`); hParams.push(body[k]); }
    }

    let lines = exp.line_items;
    if (body.line_items) {
      await connQuery(conn, 'DELETE FROM expense_line_items WHERE expense_id=?', [id]);
      lines = [];
      for (const [idx, l] of body.line_items.entries()) {
        const qty   = parseFloat(l.quantity)   || 0;
        const price = parseFloat(l.unit_price) || 0;
        const lineTotal = parseFloat((qty * price).toFixed(2));
        await connQuery(conn,
          `INSERT INTO expense_line_items (expense_id, item_id, description, unit, quantity, unit_price, line_total, sort_order)
           VALUES (?,?,?,?,?,?,?,?)`,
          [id, l.item_id || null, l.description || '', l.unit || 'unit', qty, price, lineTotal, l.sort_order ?? idx]
        );
        lines.push({ line_total: lineTotal });
      }
    }

    const total_amount = parseFloat(lines.reduce((s, l) => s + Number(l.line_total), 0).toFixed(2));
    hFields.push('total_amount=?', 'updated_by=?');
    hParams.push(total_amount, updatedBy, id);
    await connQuery(conn, `UPDATE expenses SET ${hFields.join(',')} WHERE expense_id=?`, hParams);

    return id;
  }).then(expenseId => getExpenseById(expenseId));
};

const deleteExpense = async (id) => {
  await getExpenseById(id); // 404s if missing
  await query('DELETE FROM expenses WHERE expense_id=?', [id]);
};

// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  createExpenseItem, getExpenseItems, getExpenseItemById, updateExpenseItem, deleteExpenseItem,
  generateExpenseNumber,
  createExpense, getExpenses, getExpenseById, updateExpense, deleteExpense,
};
