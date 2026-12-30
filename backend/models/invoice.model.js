/**
 * invoice.model.js
 *
 * Handles:
 *   - Invoice items catalog (CRUD)
 *   - Invoices (CRUD + approve + cancel + pay), billed to a customer,
 *     optionally linked to a training schedule
 *   - Invoice line items
 *   - Invoice payments / evidence
 *   - Operator config (via system_settings)
 *   - Invoice number generation (DDMMYYYY-NN)
 */

'use strict';

const httpStatus         = require('http-status');
const { query, transaction, connQuery } = require('../config/database');
const ApiError           = require('../utils/ApiError');
const { buildPagination } = require('../utils/paginate');
const gfsCodeModel       = require('./gfsCode.model');

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

const pad = (n, len = 2) => String(n).padStart(len, '0');

/**
 * Generate invoice number: DDMMYYYY-NN
 * NN is a per-day sequential counter.
 */
const generateInvoiceNumber = async () => {
  const now = new Date();
  const prefix = `${pad(now.getDate())}${pad(now.getMonth() + 1)}${now.getFullYear()}`;
  const like   = `${prefix}-%`;
  const [{ last }] = await query(
    `SELECT MAX(CAST(SUBSTRING_INDEX(invoice_number, '-', -1) AS UNSIGNED)) AS last
     FROM invoices WHERE invoice_number LIKE ?`,
    [like]
  );
  const seq = (last || 0) + 1;
  return `${prefix}-${pad(seq, 2)}`;
};

/** total_amount = subtotal + vat_amount - withholding_tax_amount. Both taxes
 *  computed on the subtotal independently (not on each other). A disabled
 *  tax contributes 0 regardless of its stored rate. */
const recalcTotals = (lines, { whtEnabled, whtRate, vatEnabled, vatRate }) => {
  const subtotal = lines.reduce((s, l) => s + Number(l.line_total), 0);
  const withholding_tax_amount = whtEnabled ? parseFloat((subtotal * (whtRate / 100)).toFixed(2)) : 0;
  const vat_amount             = vatEnabled ? parseFloat((subtotal * (vatRate / 100)).toFixed(2)) : 0;
  const total_amount = parseFloat((subtotal + vat_amount - withholding_tax_amount).toFixed(2));
  return { subtotal: parseFloat(subtotal.toFixed(2)), withholding_tax_amount, vat_amount, total_amount };
};

/** Normalises + validates the participants array of a company invoice.
 *  Returns rows ready to insert; amounts are additive to line items. */
const prepareParticipants = async (conn, participants, customerId) => {
  if (!participants || !participants.length) return [];

  const [customer] = await connQuery(conn, 'SELECT customer_type FROM customers WHERE customer_id=?', [customerId]);
  if (!customer) throw new ApiError(httpStatus.BAD_REQUEST, 'Customer not found');
  if (customer.customer_type !== 'company') {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Participants can only be added to invoices billed to a company');
  }

  const rows = [];
  for (const [idx, p] of participants.entries()) {
    const full_name = String(p.full_name || '').trim();
    const mobile    = String(p.mobile || '').trim();
    const amount    = parseFloat(p.amount);
    const n = idx + 1;
    if (!full_name) throw new ApiError(httpStatus.BAD_REQUEST, `Participant ${n}: full_name is required`);
    if (!mobile)    throw new ApiError(httpStatus.BAD_REQUEST, `Participant ${n}: mobile is required`);
    if (!Number.isFinite(amount) || amount < 0) {
      throw new ApiError(httpStatus.BAD_REQUEST, `Participant ${n}: amount must be a number >= 0`);
    }

    let attendee_id = p.attendee_id || null;
    if (attendee_id) {
      // An imported attendee must belong to an enrollment of THIS customer.
      const [match] = await connQuery(conn,
        `SELECT a.attendee_id FROM training_participant_attendees a
         JOIN training_participants tp ON tp.participant_id = a.participant_id
         WHERE a.attendee_id=? AND tp.customer_id=?`,
        [attendee_id, customerId]
      );
      if (!match) throw new ApiError(httpStatus.BAD_REQUEST, `Participant ${n}: attendee does not belong to this company`);
    }

    rows.push({ attendee_id, full_name, mobile, amount: parseFloat(amount.toFixed(2)), sort_order: p.sort_order ?? idx });
  }
  return rows;
};

const insertParticipants = async (conn, invoiceId, rows) => {
  for (const r of rows) {
    await connQuery(conn,
      `INSERT INTO invoice_participants (invoice_id, attendee_id, full_name, mobile, amount, sort_order)
       VALUES (?,?,?,?,?,?)`,
      [invoiceId, r.attendee_id, r.full_name, r.mobile, r.amount, r.sort_order]
    );
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// OPERATOR CONFIG  (via system_settings)
// ─────────────────────────────────────────────────────────────────────────────

const OPERATOR_KEYS = [
  'operator_name', 'operator_address', 'operator_phone', 'operator_email',
  'operator_tin',  'operator_vrn',
  'operator_bank_name', 'operator_bank_account', 'operator_bank_branch',
];

const getOperatorConfig = async () => {
  const rows = await query(
    `SELECT setting_key, setting_value FROM system_settings WHERE setting_key IN (${OPERATOR_KEYS.map(() => '?').join(',')})`,
    OPERATOR_KEYS
  );
  const config = {};
  for (const k of OPERATOR_KEYS) config[k.replace('operator_', '')] = '';
  for (const r of rows) config[r.setting_key.replace('operator_', '')] = r.setting_value ?? '';
  return config;
};

const updateOperatorConfig = async (body, updatedBy) => {
  const allowed = OPERATOR_KEYS.map(k => k.replace('operator_', ''));
  for (const key of allowed) {
    if (body[key] !== undefined) {
      const settingKey = `operator_${key}`;
      await query(
        `INSERT INTO system_settings (setting_key, setting_value, updated_by, updated_at)
         VALUES (?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value), updated_by=VALUES(updated_by), updated_at=NOW()`,
        [settingKey, String(body[key]), updatedBy]
      );
    }
  }
  return getOperatorConfig();
};

// ─────────────────────────────────────────────────────────────────────────────
// INVOICE ITEMS CATALOG
// ─────────────────────────────────────────────────────────────────────────────

const createInvoiceItem = async (body, createdBy) => {
  const { name, description = null, default_rate = 0, unit = 'session', gfs_code = null, status = 'active' } = body;
  if (gfs_code) await gfsCodeModel.assertUsable([gfs_code]);
  const r = await query(
    `INSERT INTO invoice_items (name, description, default_rate, unit, gfs_code, status, created_by)
     VALUES (?,?,?,?,?,?,?)`,
    [name, description, parseFloat(default_rate), unit, gfs_code || null, status, createdBy]
  );
  return getInvoiceItemById(r.insertId);
};

const getInvoiceItems = async ({ status } = {}) => {
  let sql = 'SELECT * FROM invoice_items';
  const params = [];
  if (status) { sql += ' WHERE status=?'; params.push(status); }
  sql += ' ORDER BY name';
  return query(sql, params);
};

const getInvoiceItemById = async (id) => {
  const [row] = await query('SELECT * FROM invoice_items WHERE item_id=?', [id]);
  if (!row) throw new ApiError(httpStatus.NOT_FOUND, 'Invoice item not found');
  return row;
};

const updateInvoiceItem = async (id, body, updatedBy) => {
  await getInvoiceItemById(id);
  if (body.gfs_code) await gfsCodeModel.assertUsable([body.gfs_code]);
  const fields = []; const params = [];
  const allowed = ['name', 'description', 'default_rate', 'unit', 'gfs_code', 'status'];
  for (const k of allowed) {
    if (body[k] !== undefined) { fields.push(`${k}=?`); params.push(body[k]); }
  }
  if (!fields.length) return getInvoiceItemById(id);
  fields.push('updated_by=?');
  params.push(updatedBy, id);
  await query(`UPDATE invoice_items SET ${fields.join(',')} WHERE item_id=?`, params);
  return getInvoiceItemById(id);
};

const deleteInvoiceItem = async (id) => {
  await getInvoiceItemById(id);
  // Soft-delete to preserve history on existing invoices
  await query(`UPDATE invoice_items SET status='inactive' WHERE item_id=?`, [id]);
};

// ─────────────────────────────────────────────────────────────────────────────
// INVOICES
// ─────────────────────────────────────────────────────────────────────────────

const getInvoiceById = async (id) => {
  const [inv] = await query(
    `SELECT inv.*,
       c.full_name AS customer_full_name, c.company_name AS customer_company_name,
       c.customer_type AS customer_type, c.address AS customer_address, c.contact_phone AS customer_phone,
       c.contact_email AS customer_email, c.id_type AS customer_id_type,
       c.id_number AS customer_id_number,
       ua.full_name AS approved_by_name,
       uc.full_name AS created_by_name,
       up.full_name AS paid_by_name
     FROM invoices inv
     JOIN customers c ON c.customer_id = inv.customer_id
     LEFT JOIN users ua ON ua.user_id = inv.approved_by
     LEFT JOIN users uc ON uc.user_id = inv.created_by
     LEFT JOIN users up ON up.user_id = inv.paid_by
     WHERE inv.invoice_id=?`,
    [id]
  );
  if (!inv) throw new ApiError(httpStatus.NOT_FOUND, 'Invoice not found');

  // Line items
  inv.line_items = await query(
    `SELECT il.*,
       ii.name AS catalog_item_name,
       sc.start_date AS schedule_start_date, sc.end_date AS schedule_end_date
     FROM invoice_line_items il
     LEFT JOIN invoice_items ii      ON ii.item_id = il.item_id
     LEFT JOIN training_schedules sc ON sc.schedule_id = il.schedule_id
     WHERE il.invoice_id=?
     ORDER BY il.sort_order, il.line_id`,
    [id]
  );

  // Billed participants (company invoices)
  inv.participants = await query(
    'SELECT * FROM invoice_participants WHERE invoice_id=? ORDER BY sort_order, invoice_participant_id',
    [id]
  );

  // Payment evidence — never select ip.evidence_path: it's the file's absolute
  // server path (e.g. /var/www/.../uploads/evidence_...pdf), not something an
  // API response should disclose. evidence_name (just the filename) is fine.
  inv.payments = await query(
    `SELECT ip.payment_id, ip.invoice_id, ip.document_type, ip.amount_paid, ip.payment_method,
            ip.payment_reference, ip.paid_at, ip.paid_by, ip.evidence_name, ip.notes, ip.created_at,
            u.full_name AS paid_by_name
     FROM invoice_payments ip
     LEFT JOIN users u ON u.user_id = ip.paid_by
     WHERE ip.invoice_id=? ORDER BY ip.created_at DESC`,
    [id]
  );

  return inv;
};

const getInvoices = async ({ page, limit, customer_id, status, date_from, date_to, search } = {}) => {
  const { limit: l, offset, paginate } = buildPagination(page, limit);
  let where = '1=1'; const params = [];
  if (customer_id) { where += ' AND inv.customer_id=?'; params.push(customer_id); }
  if (status) {
    const statuses = String(status).split(',').map(s => s.trim()).filter(Boolean);
    if (statuses.length === 1) { where += ' AND inv.status=?'; params.push(statuses[0]); }
    else if (statuses.length > 1) { where += ` AND inv.status IN (${statuses.map(() => '?').join(',')})`; params.push(...statuses); }
  }
  if (date_from) { where += ' AND DATE(inv.issued_date)>=?'; params.push(date_from); }
  if (date_to)   { where += ' AND DATE(inv.issued_date)<=?'; params.push(date_to); }
  if (search)    {
    where += ' AND (inv.invoice_number LIKE ? OR c.full_name LIKE ? OR c.company_name LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const [{ total }] = await query(
    `SELECT COUNT(*) AS total FROM invoices inv JOIN customers c ON c.customer_id=inv.customer_id WHERE ${where}`,
    params
  );

  const [sums] = await query(
    `SELECT
       COALESCE(SUM(inv.subtotal), 0)               AS grand_subtotal,
       COALESCE(SUM(inv.withholding_tax_amount), 0)  AS grand_wht,
       COALESCE(SUM(inv.vat_amount), 0)              AS grand_vat,
       COALESCE(SUM(inv.total_amount), 0)            AS grand_total
     FROM invoices inv JOIN customers c ON c.customer_id=inv.customer_id WHERE ${where}`,
    params
  );

  const rows = await query(
    `SELECT inv.*, c.full_name AS customer_full_name, c.company_name AS customer_company_name,
       ua.full_name AS approved_by_name, uc.full_name AS created_by_name,
       (SELECT COUNT(*) FROM invoice_line_items il WHERE il.invoice_id=inv.invoice_id) AS line_count
     FROM invoices inv
     JOIN customers c ON c.customer_id=inv.customer_id
     LEFT JOIN users ua ON ua.user_id=inv.approved_by
     LEFT JOIN users uc ON uc.user_id=inv.created_by
     WHERE ${where}
     ORDER BY inv.issued_date DESC, inv.invoice_id DESC
     LIMIT ? OFFSET ?`,
    [...params, l, offset]
  );

  const result = paginate(rows, total);
  result.grand_subtotal = Number(sums.grand_subtotal);
  result.grand_wht      = Number(sums.grand_wht);
  result.grand_vat      = Number(sums.grand_vat);
  result.grand_total    = Number(sums.grand_total);
  return result;
};

const createInvoice = async (body, createdBy) => {
  const {
    customer_id, schedule_id = null, issued_date, due_date = null,
    notes = null,
    wht_enabled = true, withholding_tax_rate = 0,
    vat_enabled = true, vat_rate = 18,
    pay_option = 1, min_pay_amount = null, // GePG billPayOption: 1 full,2 partial,3 exact,4 any,5 limited
    participants = [], // company invoices only: { full_name, mobile, amount, attendee_id? }
    line_items = [],   // array of { item_id?, schedule_id?, description, unit, quantity, unit_price, gfs_code?, sort_order? }
  } = body;

  if (!customer_id)  throw new ApiError(httpStatus.BAD_REQUEST, 'customer_id is required');
  if (!issued_date)  throw new ApiError(httpStatus.BAD_REQUEST, 'issued_date is required');
  if (!line_items.length && !participants.length) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'At least one line item or participant is required');
  }

  const invoice_number = await generateInvoiceNumber();
  const whtEnabled = !!wht_enabled;
  const vatEnabled = !!vat_enabled;
  const whtRate = parseFloat(withholding_tax_rate) || 0;
  const vatRate = parseFloat(vat_rate) || 0;
  const payOption = [1, 2, 3, 4, 5].includes(Number(pay_option)) ? Number(pay_option) : 1;

  // A line without its own gfs_code falls back to its catalog item's —
  // looked up once here rather than per-line.
  const itemIds = [...new Set(line_items.map((l) => l.item_id).filter(Boolean))];
  const itemGfsCodes = itemIds.length
    ? Object.fromEntries((await query(
        `SELECT item_id, gfs_code FROM invoice_items WHERE item_id IN (${itemIds.map(() => '?').join(',')})`,
        itemIds
      )).map((r) => [r.item_id, r.gfs_code]))
    : {};

  const preparedLines = line_items.map((l, idx) => {
    const qty   = parseFloat(l.quantity)   || 0;
    const price = parseFloat(l.unit_price) || 0;
    return {
      item_id:     l.item_id     || null,
      schedule_id: l.schedule_id || null,
      description: l.description || '',
      unit:        l.unit        || 'session',
      quantity:    qty,
      unit_price:  price,
      gfs_code:    l.gfs_code || (l.item_id ? itemGfsCodes[l.item_id] : null) || null,
      line_total:  parseFloat((qty * price).toFixed(2)),
      sort_order:  l.sort_order  ?? idx,
    };
  });
  await gfsCodeModel.assertUsable(preparedLines.map((l) => l.gfs_code));

  return transaction(async (conn) => {
    const participantRows = await prepareParticipants(conn, participants, customer_id);
    const billable = [...preparedLines, ...participantRows.map(p => ({ line_total: p.amount }))];
    const { subtotal, withholding_tax_amount, vat_amount, total_amount } = recalcTotals(billable, { whtEnabled, whtRate, vatEnabled, vatRate });

    const r = await connQuery(conn,
      `INSERT INTO invoices
         (invoice_number, customer_id, schedule_id, issued_date, due_date, notes,
          withholding_tax_rate, wht_enabled, vat_enabled, vat_rate, pay_option, min_pay_amount,
          subtotal, withholding_tax_amount, vat_amount, total_amount, created_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [invoice_number, customer_id, schedule_id, issued_date, due_date, notes,
       whtRate, whtEnabled ? 1 : 0, vatEnabled ? 1 : 0, vatRate, payOption, min_pay_amount ? parseFloat(min_pay_amount) : null,
       subtotal, withholding_tax_amount, vat_amount, total_amount, createdBy]
    );
    const invoiceId = r.insertId;

    for (const line of preparedLines) {
      await connQuery(conn,
        `INSERT INTO invoice_line_items
           (invoice_id, item_id, schedule_id, description, unit, quantity, unit_price, gfs_code, line_total, sort_order)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [invoiceId, line.item_id, line.schedule_id, line.description,
         line.unit, line.quantity, line.unit_price, line.gfs_code, line.line_total, line.sort_order]
      );
    }

    await insertParticipants(conn, invoiceId, participantRows);

    return invoiceId;
  }).then(invoiceId => getInvoiceById(invoiceId));
};

const updateInvoice = async (id, body, updatedBy) => {
  const inv = await getInvoiceById(id);
  if (inv.status !== 'invoiced')
    throw new ApiError(httpStatus.CONFLICT, 'Only invoiced (unapproved) invoices can be edited');

  const whtEnabled = body.wht_enabled !== undefined ? !!body.wht_enabled : !!inv.wht_enabled;
  const vatEnabled = body.vat_enabled !== undefined ? !!body.vat_enabled : !!inv.vat_enabled;
  const whtRate = body.withholding_tax_rate !== undefined ? parseFloat(body.withholding_tax_rate) : parseFloat(inv.withholding_tax_rate);
  const vatRate = body.vat_rate            !== undefined ? parseFloat(body.vat_rate)            : parseFloat(inv.vat_rate);

  return transaction(async (conn) => {
    const hFields = []; const hParams = [];
    const hAllowed = ['due_date', 'notes', 'withholding_tax_rate', 'schedule_id', 'wht_enabled', 'vat_enabled', 'vat_rate', 'pay_option', 'min_pay_amount'];
    for (const k of hAllowed) {
      if (body[k] !== undefined) {
        const v = (k === 'wht_enabled' || k === 'vat_enabled') ? (body[k] ? 1 : 0) : body[k];
        hFields.push(`${k}=?`); hParams.push(v);
      }
    }

    let lines = inv.line_items;
    if (body.line_items) {
      const itemIds = [...new Set(body.line_items.map((l) => l.item_id).filter(Boolean))];
      const itemGfsCodes = itemIds.length
        ? Object.fromEntries((await connQuery(conn,
            `SELECT item_id, gfs_code FROM invoice_items WHERE item_id IN (${itemIds.map(() => '?').join(',')})`,
            itemIds
          )).map((r) => [r.item_id, r.gfs_code]))
        : {};
      const resolvedCodes = body.line_items.map((l) => l.gfs_code || (l.item_id ? itemGfsCodes[l.item_id] : null) || null);
      await gfsCodeModel.assertUsable(resolvedCodes);

      await connQuery(conn, 'DELETE FROM invoice_line_items WHERE invoice_id=?', [id]);
      lines = [];
      for (const [idx, l] of body.line_items.entries()) {
        const qty   = parseFloat(l.quantity)   || 0;
        const price = parseFloat(l.unit_price) || 0;
        const lineTotal = parseFloat((qty * price).toFixed(2));
        const gfsCode = l.gfs_code || (l.item_id ? itemGfsCodes[l.item_id] : null) || null;
        await connQuery(conn,
          `INSERT INTO invoice_line_items
             (invoice_id, item_id, schedule_id, description, unit, quantity, unit_price, gfs_code, line_total, sort_order)
           VALUES (?,?,?,?,?,?,?,?,?,?)`,
          [id, l.item_id || null, l.schedule_id || null, l.description || '',
           l.unit || 'session', qty, price, gfsCode, lineTotal, l.sort_order ?? idx]
        );
        lines.push({ line_total: lineTotal });
      }
    }

    // Participants: replace when provided, otherwise keep the existing rows.
    let participantAmounts = inv.participants.map(p => ({ line_total: p.amount }));
    if (body.participants) {
      const rows = await prepareParticipants(conn, body.participants, inv.customer_id);
      await connQuery(conn, 'DELETE FROM invoice_participants WHERE invoice_id=?', [id]);
      await insertParticipants(conn, id, rows);
      participantAmounts = rows.map(p => ({ line_total: p.amount }));
    }

    if (!lines.length && !participantAmounts.length) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'At least one line item or participant is required');
    }

    const { subtotal, withholding_tax_amount, vat_amount, total_amount } = recalcTotals([...lines, ...participantAmounts], { whtEnabled, whtRate, vatEnabled, vatRate });
    hFields.push('subtotal=?', 'withholding_tax_amount=?', 'vat_amount=?', 'total_amount=?', 'updated_by=?');
    hParams.push(subtotal, withholding_tax_amount, vat_amount, total_amount, updatedBy, id);
    await connQuery(conn, `UPDATE invoices SET ${hFields.join(',')} WHERE invoice_id=?`, hParams);

    return id;
  }).then(invoiceId => getInvoiceById(invoiceId));
};

const approveInvoice = async (id, approvedBy) => {
  const inv = await getInvoiceById(id);
  if (inv.status !== 'invoiced')
    throw new ApiError(httpStatus.CONFLICT, `Invoice is ${inv.status} — only invoiced (unapproved) invoices can be approved`);
  await query(
    `UPDATE invoices SET status='approved', approved_by=?, approved_at=NOW() WHERE invoice_id=?`,
    [approvedBy, id]
  );
  return getInvoiceById(id);
};

const cancelInvoice = async (id, cancelledBy, reason = null) => {
  const inv = await getInvoiceById(id);
  if (inv.status === 'paid')
    throw new ApiError(httpStatus.CONFLICT, 'Paid invoices cannot be cancelled');
  await query(
    `UPDATE invoices SET status='cancelled', cancelled_by=?, cancelled_at=NOW(), cancellation_reason=? WHERE invoice_id=?`,
    [cancelledBy, reason, id]
  );
  return getInvoiceById(id);
};

// ─────────────────────────────────────────────────────────────────────────────
// BILLING — Mark as Paid + Evidence Upload
// ─────────────────────────────────────────────────────────────────────────────

const markAsPaid = async (id, paidBy) => {
  const inv = await getInvoiceById(id);
  if (inv.status !== 'approved')
    throw new ApiError(httpStatus.CONFLICT, 'Only approved invoices can be marked as paid');
  await query(
    `UPDATE invoices SET status='paid', paid_by=?, paid_at=NOW() WHERE invoice_id=?`,
    [paidBy, id]
  );
  return getInvoiceById(id);
};

/**
 * Adds a payment document to an invoice — either:
 *   - 'evidence': finance_officer-side proof of payment (bank slip etc.),
 *                 uploadable while the invoice is 'approved' or already 'paid'.
 *   - 'receipt':  training_system_admin-issued official receipt, uploadable
 *                 only once the invoice is 'paid'.
 */
const addPaymentDocument = async (
  invoiceId,
  { filePath, fileName, notes = null, documentType = 'evidence' },
  uploadedBy
) => {
  if (!['evidence', 'receipt'].includes(documentType))
    throw new ApiError(httpStatus.BAD_REQUEST, 'documentType must be "evidence" or "receipt"');

  const inv = await getInvoiceById(invoiceId);

  if (documentType === 'evidence' && !['approved', 'paid'].includes(inv.status))
    throw new ApiError(httpStatus.CONFLICT, 'Payment evidence can only be attached to approved or paid invoices');
  if (documentType === 'receipt' && inv.status !== 'paid')
    throw new ApiError(httpStatus.CONFLICT, 'A payment receipt can only be issued once the invoice is paid');

  const r = await query(
    `INSERT INTO invoice_payments (invoice_id, document_type, paid_by, evidence_path, evidence_name, notes)
     VALUES (?,?,?,?,?,?)`,
    [invoiceId, documentType, uploadedBy, filePath, fileName, notes]
  );
  const [row] = await query(
    `SELECT payment_id, invoice_id, document_type, amount_paid, payment_method,
            payment_reference, paid_at, paid_by, evidence_name, notes, created_at
     FROM invoice_payments WHERE payment_id=?`,
    [r.insertId]
  );
  return row;
};

/**
 * The stored path + name for one payment document, scoped to the invoice it
 * claims to belong to — both ids must match the same row, so a valid
 * payment_id from a different invoice can't be used to reach this one.
 */
const getPaymentFile = async (invoiceId, paymentId) => {
  const [row] = await query(
    `SELECT evidence_path, evidence_name FROM invoice_payments WHERE invoice_id=? AND payment_id=?`,
    [invoiceId, paymentId]
  );
  return row || null;
};

// ─────────────────────────────────────────────────────────────────────────────
// PDF DATA — everything needed to render an invoice PDF
// ─────────────────────────────────────────────────────────────────────────────

const getInvoicePrintData = async (id) => {
  const [inv, operator] = await Promise.all([
    getInvoiceById(id),
    getOperatorConfig(),
  ]);
  return { invoice: inv, operator };
};

// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  getOperatorConfig, updateOperatorConfig,
  createInvoiceItem, getInvoiceItems, getInvoiceItemById, updateInvoiceItem, deleteInvoiceItem,
  generateInvoiceNumber,
  createInvoice, getInvoices, getInvoiceById, updateInvoice,
  approveInvoice, cancelInvoice,
  markAsPaid, addPaymentDocument, getPaymentFile,
  getInvoicePrintData,
};
