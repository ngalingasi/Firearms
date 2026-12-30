/**
 * gepgInvoiceService.js
 *
 * Firearms invoices and the GePG Middleware: send, check, cancel, and apply
 * what comes back. Ported from Bandari-tpfcs/Api/Helpers/gepgInvoiceService.js
 * (same state machine and rules), adapted to this project's invoice model
 * and its invoice_payments table (which already existed here for manual
 * payment evidence; GePG-sourced payments reuse it with source='gepg').
 *
 * The life of an invoice at GePG is kept in invoices.control_number_status:
 *   none       not sent (or sending failed before the Middleware took it)
 *   requested  the Middleware took it; the control number has not come back yet
 *   issued     GePG gave a control number (invoices.control_number)
 *   failed     the Middleware or GePG refused the bill (gepg_failure_code / gepg_failure_reason)
 *   cancelled  cancelled at GePG
 *   expired    the bill ran past its expiry date
 * Payment is invoices.status = 'paid', with the payment rows in invoice_payments.
 *
 * News arrives two ways and both end in the same functions here: the
 * Middleware calls us (handleEvent), or we ask it (checkInvoice by the
 * button, sweep on a timer).
 */

'use strict';

const crypto = require('crypto');
const moment = require('moment');
const httpStatus = require('http-status');
const { query } = require('../config/database');
const ApiError = require('../utils/ApiError');
const invoiceModel = require('../models/invoice.model');
const middleware = require('./gepgMiddleware');
const { buildBill } = require('./gepgInvoiceMapper');

const SIGNATURE_TOLERANCE_SECONDS = 300;

const fail = (statusCode, message, extra = {}) => Object.assign(new ApiError(statusCode, message), extra);

// the bill id sent to the Middleware: the invoice number; after a refused attempt -R1, -R2 ...
// (the Middleware never accepts the same reference with different details)
const refFor = (inv) => {
  const attempts = Number(inv.gepg_attempts) || 0;
  return attempts === 0 ? inv.invoice_number : `${inv.invoice_number}-R${attempts}`;
};
const refOf = (inv) => inv.gepg_ref || refFor(inv);

// the customer fields getInvoiceById() already joins onto the invoice row,
// reshaped into what gepgInvoiceMapper.buildBill()/payerOf() expect
const customerOf = (inv) => ({
  customer_id: inv.customer_id,
  customer_type: inv.customer_type,
  full_name: inv.customer_full_name,
  company_name: inv.customer_company_name,
  contact_phone: inv.customer_phone,
  contact_email: inv.customer_email,
  id_type: inv.customer_id_type,
  id_number: inv.customer_id_number,
});

// DATE/ISO text from the Middleware -> 'YYYY-MM-DD HH:mm:ss' for MySQL
const mysqlTime = (value) => {
  if (!value) return moment().format('YYYY-MM-DD HH:mm:ss');
  const m = moment(value);
  return (m.isValid() ? m : moment()).format('YYYY-MM-DD HH:mm:ss');
};

const cut = (text, n) => (text === undefined || text === null ? null : String(text).slice(0, n));

// ── Signature of a call from the Middleware ─────────────────────────────────
// header: "t=<unix seconds>,v1=<hex HMAC-SHA256 of '<t>.<raw body>'>"
function verifySignature(secret, header, rawBody, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!secret) return { ok: false, reason: 'GEPG_CALLBACK_SECRET is not set on this server' };
  if (!header || !rawBody) return { ok: false, reason: 'Missing signature or body' };

  const parts = {};
  String(header).split(',').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) parts[p.slice(0, i).trim()] = p.slice(i + 1).trim();
  });
  const t = Number(parts.t);
  if (!Number.isFinite(t) || !parts.v1) return { ok: false, reason: 'Malformed signature' };
  if (Math.abs(nowSeconds - t) > SIGNATURE_TOLERANCE_SECONDS) return { ok: false, reason: 'Signature is too old (check the clocks)' };

  const expected = crypto.createHmac('sha256', secret).update(`${t}.${Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody}`).digest();
  let given;
  try { given = Buffer.from(parts.v1, 'hex'); } catch (e) { return { ok: false, reason: 'Malformed signature' }; }
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return { ok: false, reason: 'Signature does not match' };
  return { ok: true };
}

// ── Small state changes, each guarded so news can never move an invoice backwards ────
async function setIssued(inv, controlNumber) {
  if (!controlNumber) return false;
  const r = await query(
    `UPDATE invoices SET control_number = ?, control_number_status = 'issued', gepg_failure_code = NULL,
            gepg_failure_reason = NULL, gepg_status_checked_at = NOW()
     WHERE invoice_id = ? AND status <> 'cancelled' AND control_number_status IN ('none','requested','issued','failed')`,
    [String(controlNumber), inv.invoice_id]
  );
  return r.affectedRows === 1;
}

async function setFailed(inv, code, reason, raw) {
  // a refusal counts as one attempt, once, however many times we are told
  const r = await query(
    // gepg_attempts comes first: MySQL applies the assignments in order, so it still sees the old status
    `UPDATE invoices SET gepg_attempts = gepg_attempts + IF(control_number_status = 'failed', 0, 1),
            control_number_status = 'failed', gepg_failure_code = ?, gepg_failure_reason = ?,
            control_number_response = ?, gepg_status_checked_at = NOW()
     WHERE invoice_id = ? AND status IN ('invoiced','approved') AND control_number_status IN ('none','requested','failed')`,
    [cut(code, 20), cut(reason, 500), raw ? JSON.stringify(raw).slice(0, 60000) : null, inv.invoice_id]
  );
  return r.affectedRows === 1;
}

async function setExpired(inv) {
  const r = await query(
    `UPDATE invoices SET control_number_status = 'expired', gepg_status_checked_at = NOW()
     WHERE invoice_id = ? AND status IN ('invoiced','approved') AND control_number_status IN ('requested','issued')`,
    [inv.invoice_id]
  );
  return r.affectedRows === 1;
}

// cancelled on the Middleware's side (by someone there) or confirmed by our own cancel
async function setCancelledAtGepg(inv, note) {
  const r = await query(
    `UPDATE invoices SET control_number_status = 'cancelled', gepg_status_checked_at = NOW(),
            status = IF(status = 'paid', status, 'cancelled'),
            cancelled_at = IF(status = 'paid', cancelled_at, COALESCE(cancelled_at, NOW())),
            cancellation_reason = IF(status = 'paid', cancellation_reason, COALESCE(cancellation_reason, ?))
     WHERE invoice_id = ? AND control_number_status IN ('requested','issued','expired')`,
    [note || 'Cancelled at GePG', inv.invoice_id]
  );
  return r.affectedRows === 1;
}

async function markPaid(inv) {
  const r = await query(
    `UPDATE invoices SET status = 'paid', paid_at = COALESCE(paid_at, NOW()), gepg_status_checked_at = NOW()
     WHERE invoice_id = ? AND status IN ('invoiced','approved')`,
    [inv.invoice_id]
  );
  return r.affectedRows === 1;
}

// one payment from GePG; the same transaction id is never stored twice
async function recordPayment(inv, p) {
  if (!p || !p.transactionId) return { stored: false, reason: 'no transaction id' };
  try {
    await query(
      `INSERT INTO invoice_payments
         (invoice_id, source, amount_paid, paid_at, gepg_transaction_id, gepg_receipt, channel, psp_name, notes)
       VALUES (?, 'gepg', ?, ?, ?, ?, ?, ?, ?)`,
      [inv.invoice_id, Number(p.paidAmount) || 0, mysqlTime(p.paidAt), cut(p.transactionId, 100), cut(p.receiptNumber, 50),
       cut(p.channel, 50), cut(p.psp, 120), JSON.stringify(p).slice(0, 4000)]
    );
    return { stored: true };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return { stored: false, reason: 'already recorded' };
    throw error;
  }
}

// ── What a status answer from the Middleware means ──────────────────────────
// single: { status, paymentControlNumber, isPaid, totalPaid, transactionStatus }
// batch entry: { status, controlNumber, isPaid, totalPaid }
const normalize = (s) => ({
  status: String(s.status || '').toUpperCase(),
  controlNumber: s.paymentControlNumber || s.controlNumber || null,
  isPaid: !!s.isPaid,
  totalPaid: Number(s.totalPaid) || 0,
  reason: s.transactionStatus || null,
  code: s.transactionStatusCode || null,
});

async function pullPayments(inv, userId) {
  const res = await middleware.listPayments(refOf(inv), userId);
  if (!res.ok || !res.data || !Array.isArray(res.data.data)) return 0;
  let stored = 0;
  for (const row of res.data.data) {
    const r = await recordPayment(inv, {
      transactionId: row.transaction_id,
      receiptNumber: row.pay_ref_id,
      paidAmount: row.paid_amount,
      channel: row.used_payment_channel,
      psp: row.psp_name,
      paidAt: row.transaction_datetime,
    });
    if (r.stored) stored++;
  }
  return stored;
}

// applies one status answer; returns a short text of what was done
async function applyStatus(inv, raw, userId) {
  const s = normalize(raw);
  await query('UPDATE invoices SET gepg_status_checked_at = NOW() WHERE invoice_id = ?', [inv.invoice_id]);

  switch (s.status) {
    case 'APPROVED':
      return (await setIssued(inv, s.controlNumber)) ? 'Control number received' : 'Control number already recorded';
    case 'PAID': {
      await setIssued(inv, s.controlNumber);
      const stored = await pullPayments(inv, userId);
      await markPaid(inv);
      return stored ? `Paid; ${stored} payment${stored === 1 ? '' : 's'} recorded` : 'Paid';
    }
    case 'REJECTED': {
      let reason = s.reason;
      let code = s.code;
      if (!reason) {
        const one = await middleware.getBillStatus(refOf(inv), userId);
        if (one.ok && one.data && one.data.data) { reason = one.data.data.transactionStatus; code = one.data.data.transactionStatusCode; }
      }
      await setFailed(inv, code, reason || 'GePG rejected the bill. Open it on the Middleware to see why.', raw);
      return 'GePG rejected the bill';
    }
    case 'CANCELLED':
      return (await setCancelledAtGepg(inv)) ? 'Bill was cancelled at GePG' : 'Already cancelled';
    case 'EXPIRED':
      return (await setExpired(inv)) ? 'Bill has expired' : 'Already expired';
    default: // PENDING: GePG has not answered yet
      return 'Still waiting for GePG';
  }
}

// ── Send ─────────────────────────────────────────────────────────────────────
async function sendInvoice(invoiceId, userId) {
  const notReady = middleware.notReady();
  if (notReady) throw fail(httpStatus.SERVICE_UNAVAILABLE, notReady);

  const inv = await invoiceModel.getInvoiceById(invoiceId);
  if (!['invoiced', 'approved'].includes(inv.status)) throw fail(httpStatus.CONFLICT, `A ${inv.status} invoice cannot be sent to GePG`);
  if (inv.control_number_status === 'requested') throw fail(httpStatus.CONFLICT, 'This invoice was already sent to GePG; the control number has not come back yet. Use Check status.');
  if (inv.control_number_status === 'issued') throw fail(httpStatus.CONFLICT, `This invoice already has control number ${inv.control_number}`);
  if (!['none', 'failed'].includes(inv.control_number_status)) throw fail(httpStatus.CONFLICT, `This invoice cannot be sent (control number status: ${inv.control_number_status})`);

  const reference = refFor(inv);
  const built = buildBill(inv, customerOf(inv), { reference });
  if (built.problems) throw fail(httpStatus.UNPROCESSABLE_ENTITY, built.problems.join(' '), { problems: built.problems });
  const payload = built.payload;
  const previous = inv.control_number_status;

  // claim it first, so a double click cannot send twice
  const claim = await query(
    `UPDATE invoices SET control_number_status = 'requested', control_number_requested_at = NOW(), control_number_requested_by = ?,
            gepg_ref = ?, gepg_sent_amount = ?, gepg_failure_code = NULL, gepg_failure_reason = NULL
     WHERE invoice_id = ? AND control_number_status IN ('none','failed')`,
    [userId || null, reference, payload.billAmount, invoiceId]
  );
  if (claim.affectedRows !== 1) throw fail(httpStatus.CONFLICT, 'This invoice is already being sent');

  const res = await middleware.createBill(payload, userId);

  if (res.ok) {
    const bill = (res.data && res.data.bill) || {};
    await query(
      `UPDATE invoices SET gepg_bill_id = ?, gepg_sent_at = NOW(), control_number_response = ? WHERE invoice_id = ?`,
      [cut(bill.gepgBillId || `FIREARMS-${reference}`, 100), JSON.stringify(res.data).slice(0, 60000), invoiceId]
    );
    // a retry that found the bill already at the Middleware: bring in its latest news straight away
    if (res.data && res.data.existing) {
      try { await checkInvoice(invoiceId, userId); } catch (e) { /* the sweep will do it */ }
    }
    return invoiceModel.getInvoiceById(invoiceId);
  }

  // 422 = GePG itself refused the bill (the Middleware keeps it as REJECTED): a real result.
  // Anything else (validation, no answer, duplicate) means nothing was settled, so the invoice goes back as it was.
  const refused = res.status === 422;
  if (refused) {
    await query(
      `UPDATE invoices SET control_number_status = 'failed', gepg_failure_code = ?, gepg_failure_reason = ?, control_number_response = ?,
              gepg_attempts = gepg_attempts + 1, gepg_bill_id = NULL WHERE invoice_id = ?`,
      [cut(res.code, 20), cut(res.message, 500), JSON.stringify(res.data || {}).slice(0, 60000), invoiceId]
    );
  } else {
    await query(
      `UPDATE invoices SET control_number_status = ?, gepg_failure_code = ?, gepg_failure_reason = ?, gepg_ref = NULL, gepg_sent_amount = NULL
       WHERE invoice_id = ?`,
      [previous, cut(res.code, 20), cut(res.message || 'The Middleware did not accept the bill', 500), invoiceId]
    );
  }
  const hint = res.status === null ? ' If this keeps happening, check the Middleware is reachable and use Check status.' : '';
  throw fail(refused ? httpStatus.UNPROCESSABLE_ENTITY : httpStatus.BAD_GATEWAY, `${res.message || 'The Middleware did not accept the bill'}${hint}`, { code: res.code, gepgStatus: res.status });
}

// ── Check ────────────────────────────────────────────────────────────────────
async function checkInvoice(invoiceId, userId) {
  const notReady = middleware.notReady();
  if (notReady) throw fail(httpStatus.SERVICE_UNAVAILABLE, notReady);

  const inv = await invoiceModel.getInvoiceById(invoiceId);
  if (!inv.gepg_ref) throw fail(httpStatus.CONFLICT, 'This invoice has not been sent to GePG');

  const res = await middleware.getBillStatus(inv.gepg_ref, userId);
  if (!res.ok) {
    if (res.status === 404 && inv.control_number_status === 'requested' && !inv.gepg_bill_id) {
      // we claimed it but the Middleware never got it: let it be sent again
      await query(`UPDATE invoices SET control_number_status = 'none', gepg_ref = NULL, gepg_sent_amount = NULL WHERE invoice_id = ?`, [invoiceId]);
      throw fail(httpStatus.CONFLICT, 'The Middleware has no record of this bill. It is back to "not sent"; request the control number again.');
    }
    throw fail(httpStatus.BAD_GATEWAY, res.message || 'Could not get the status from the Middleware');
  }

  const detail = res.data && res.data.data;
  if (!detail) throw fail(httpStatus.BAD_GATEWAY, 'The Middleware answered without a status');
  const outcome = await applyStatus(inv, detail, userId);
  return { invoice: await invoiceModel.getInvoiceById(invoiceId), outcome };
}

// ── Cancel ───────────────────────────────────────────────────────────────────
async function cancelInvoice(invoiceId, userId, reason) {
  const inv = await invoiceModel.getInvoiceById(invoiceId);
  if (inv.status === 'paid') throw fail(httpStatus.CONFLICT, 'Paid invoices cannot be cancelled');

  // a bill that is live at GePG has to be cancelled there first, and only if GePG agrees
  if (['requested', 'issued'].includes(inv.control_number_status)) {
    const notReady = middleware.notReady();
    if (notReady) throw fail(httpStatus.SERVICE_UNAVAILABLE, `${notReady} This invoice is live at GePG, so it cannot be cancelled while sending is off.`);

    const res = await middleware.cancelBill(inv.gepg_ref, reason || 'Cancelled from the Firearms system', userId);
    if (!res.ok) {
      // it may have been paid, or cancelled already: bring in the latest news before refusing
      let latest = null;
      try { latest = await checkInvoice(invoiceId, userId); } catch (e) { /* keep the original reason */ }
      if (latest && latest.invoice.status === 'paid') throw fail(httpStatus.CONFLICT, 'This invoice has just been paid, so it cannot be cancelled.');
      if (latest && latest.invoice.status === 'cancelled') return latest.invoice;
      throw fail(res.status === 400 ? httpStatus.CONFLICT : httpStatus.BAD_GATEWAY, `GePG did not cancel the bill: ${res.message || 'no reason given'}`, { code: res.code });
    }
    await setCancelledAtGepg(inv, reason);
  }

  return invoiceModel.cancelInvoice(invoiceId, userId, reason);
}

// ── Events from the Middleware ───────────────────────────────────────────────
async function findInvoiceByRef(ref) {
  const rows = await query(
    `SELECT * FROM invoices WHERE gepg_ref = ? OR (gepg_ref IS NULL AND invoice_number = ?) ORDER BY gepg_ref IS NULL LIMIT 1`,
    [ref, ref]
  );
  return rows[0] || null;
}

async function applyEvent(inv, event) {
  const type = event.type;
  const bill = event.bill || {};

  switch (type) {
    case 'bill.approved':
      return (await setIssued(inv, bill.controlNumber)) ? 'Control number recorded' : 'Control number already recorded, or the invoice is closed';
    case 'bill.rejected': {
      const reason = event.reason || {};
      return (await setFailed(inv, reason.code, reason.description || 'GePG rejected the bill', event)) ? 'Marked as refused by GePG' : 'Refusal not applied (invoice already moved on)';
    }
    case 'payment.received': {
      const r = await recordPayment(inv, event.payment);
      if (event.totals && event.totals.isPaid) await markPaid(inv);
      const current = await invoiceModel.getInvoiceById(inv.invoice_id);
      const late = current && current.status === 'cancelled' ? ' (the invoice was already cancelled here: check this payment)' : '';
      return `${r.stored ? 'Payment recorded' : `Payment not stored: ${r.reason}`}${late}`;
    }
    case 'bill.paid': {
      await setIssued(inv, bill.controlNumber);
      const moved = await markPaid(inv);
      return moved ? 'Invoice marked as paid' : 'Invoice was not open to be marked paid';
    }
    case 'bill.cancelled':
      return (await setCancelledAtGepg(inv)) ? 'Cancelled at GePG' : 'Already cancelled';
    case 'bill.expired':
      return (await setExpired(inv)) ? 'Marked as expired' : 'Expiry not applied';
    default: // bill.reference_changed, system.test ...
      return `No action for ${type}`;
  }
}

// event = the parsed JSON body; eventId from the X-Bridge-Event-Id header (the body's id is the same)
async function handleEvent(event) {
  const eventId = String(event && event.id ? event.id : '');
  const type = String(event && event.type ? event.type : '');
  if (!eventId || !type) throw fail(httpStatus.BAD_REQUEST, 'Not an event: id and type are required');

  const ref = event.bill && event.bill.billId ? String(event.bill.billId) : null;

  // each event id is handled once; the Middleware repeats an event until we answer 2xx
  try {
    await query('INSERT INTO gepg_events (event_id, type, bill_ref, payload) VALUES (?, ?, ?, ?)',
      [eventId.slice(0, 64), type.slice(0, 40), cut(ref, 100), JSON.stringify(event).slice(0, 1000000)]);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return { duplicate: true };
    throw error;
  }

  try {
    let outcome;
    let invoiceId = null;
    if (type === 'system.test') {
      outcome = 'Test event received';
    } else {
      const inv = ref ? await findInvoiceByRef(ref) : null;
      if (!inv) {
        outcome = 'No invoice with this reference here (ignored)';
      } else {
        invoiceId = inv.invoice_id;
        outcome = await applyEvent(inv, event);
      }
    }
    await query('UPDATE gepg_events SET invoice_id = ?, outcome = ? WHERE event_id = ?', [invoiceId, cut(outcome, 255), eventId.slice(0, 64)]);
    return { duplicate: false, outcome };
  } catch (error) {
    // not handled: forget the event so the Middleware's next try is processed
    await query('DELETE FROM gepg_events WHERE event_id = ?', [eventId.slice(0, 64)]).catch(() => {});
    throw error;
  }
}

// ── Scheduled check (the safety net when a callback was missed) ─────────────
async function sweep() {
  if (middleware.notReady()) return { checked: 0 };

  const rows = await query(
    `SELECT * FROM invoices
     WHERE status IN ('invoiced','approved') AND gepg_ref IS NOT NULL
       AND ((control_number_status = 'requested' AND (gepg_status_checked_at IS NULL OR gepg_status_checked_at < NOW() - INTERVAL 5 MINUTE)
              AND control_number_requested_at < NOW() - INTERVAL 2 MINUTE)
         OR (control_number_status = 'issued' AND (gepg_status_checked_at IS NULL OR gepg_status_checked_at < NOW() - INTERVAL 60 MINUTE)))
     ORDER BY invoice_id LIMIT 100`
  );
  if (rows.length === 0) return { checked: 0 };

  const res = await middleware.getBillStatuses(rows.map((r) => r.gepg_ref), null);
  if (!res.ok || !res.data || !res.data.data) throw new Error(`Status sweep failed: ${res.message || 'no answer'}`);

  const byRef = new Map(rows.map((r) => [r.gepg_ref, r]));
  let changed = 0;
  for (const bill of res.data.data.bills || []) {
    const inv = byRef.get(bill.billId);
    if (!inv) continue;
    const outcome = await applyStatus(inv, bill, null);
    if (!/^Still waiting|already/i.test(outcome)) changed++;
  }
  // claimed but never reached the Middleware: free them to be sent again
  for (const ref of res.data.data.notFound || []) {
    const inv = byRef.get(ref);
    if (inv && inv.control_number_status === 'requested' && !inv.gepg_bill_id) {
      await query(`UPDATE invoices SET control_number_status = 'none', gepg_ref = NULL, gepg_sent_amount = NULL WHERE invoice_id = ?`, [inv.invoice_id]);
      changed++;
    }
  }
  return { checked: rows.length, changed };
}

module.exports = {
  verifySignature, sendInvoice, checkInvoice, cancelInvoice, handleEvent, sweep,
  // exported for tests
  refFor, normalize,
};
