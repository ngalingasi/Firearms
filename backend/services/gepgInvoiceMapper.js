/**
 * gepgInvoiceMapper.js
 *
 * Turns a Firearms invoice into the bill the GePG Middleware expects.
 * Ported from Bandari-tpfcs/Api/Helpers/gepgInvoiceMapper.js (same rules),
 * adapted to this project's customer/invoice field names, and to a payer id
 * that can be any of the Middleware's 5 custIdTyp kinds (not just TIN/code),
 * built from the customer's existing id_type/id_number fields.
 *
 * Pure functions (no database, no network) so the rules can be tested alone.
 *
 * What GePG needs, and how an invoice is fitted to it:
 *  - The bill amount is what the customer pays: the invoice's net total
 *    (subtotal + VAT - withholding tax).
 *  - The items must add up to that amount exactly and each must be above
 *    zero. VAT and withholding tax are not items, so the net total is
 *    shared over the invoice lines in proportion to each line's amount.
 *    The remainder of the rounding goes to the lines with the largest
 *    fractions, so the items always total the bill to the cent. Every line
 *    keeps its own GFS code.
 *  - A bill with more than one item may only be paid Full or Exact (never
 *    Partial or Limited).
 *  - The expiry date is the invoice's due date, to the end of that day.
 */

'use strict';

const cents = (n) => Math.round(Number(n) * 100);
const money = (c) => c / 100;

const pad = (n) => String(n).padStart(2, '0');

// a DATE column comes back as a Date (local midnight) or as 'YYYY-MM-DD'; both give 'YYYY-MM-DD'
function dayOf(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

// Share `total` (in cents) over the weights (in cents) in proportion, so the
// parts add up to `total` exactly (largest remainder method). Returns an
// array of cents, or null when there is nothing to share over.
function allocate(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!(sum > 0)) return null;
  const exact = weights.map((w) => (total * w) / sum);
  const parts = exact.map(Math.floor);
  let left = total - parts.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => ({ i, frac: x - Math.floor(x) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; left > 0; k++, left--) parts[order[k % order.length].i] += 1;
  return parts;
}

// 255XXXXXXXXX, or null when the number cannot be made into one (then it is left out, not guessed)
function phoneOf(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (/^255\d{9}$/.test(digits)) return digits;
  if (/^0\d{9}$/.test(digits)) return `255${digits.slice(1)}`;
  if (/^[67]\d{8}$/.test(digits)) return `255${digits}`;
  return null;
}

const emailOf = (value) => {
  const e = String(value || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
};

// The Middleware's custIdTyp: 1 NIN, 2 Zanzibar ID, 3 driving licence, 4 TIN, 5 any other ID.
// The customer form's "ID Type" dropdown now stores this code directly
// (same 5 options as the Middleware's own Create Bill form), so that's
// checked first. The fuzzy label match below is only a fallback for
// customers saved before that dropdown existed, when id_type was free text.
function custIdTypOf(idType) {
  const raw = String(idType || '').trim();
  if (['1', '2', '3', '4', '5'].includes(raw)) return raw;

  const t = raw.toLowerCase();
  if (/\btin\b/.test(t)) return '4';
  if (/zanzibar/.test(t)) return '2';
  if (/driving/.test(t)) return '3';
  if (/national\s*id|\bnida\b|\bnin\b/.test(t)) return '1';
  return null;
}

// { payerId, custIdTyp, custTin }
function payerOf(customer) {
  const idNumber = String(customer.id_number || '').trim();
  const mappedType = idNumber ? custIdTypOf(customer.id_type) : null;
  if (mappedType) {
    return { payerId: idNumber.slice(0, 50), custIdTyp: mappedType, custTin: mappedType === '4' ? idNumber.slice(0, 20) : undefined };
  }
  // "any other ID" fallback — whatever id_number exists, else a generated code
  const fallbackId = idNumber || `CUSTOMER-${customer.customer_id}`;
  return { payerId: fallbackId.slice(0, 50), custIdTyp: '5', custTin: undefined };
}

const customerNameOf = (customer) =>
  (customer.customer_type === 'company' ? customer.company_name : customer.full_name) || `Customer #${customer.customer_id}`;

/**
 * @param {object} invoice  invoices row with `line_items` (invoice_line_items rows)
 * @param {object} customer customers row
 * @param {object} options  { now: Date, payOption: 1-5 (default from invoice.pay_option), minPayAmt, reference }
 * @returns {{ payload: object } | { problems: string[] }}
 */
function buildBill(invoice, customer, { now = new Date(), payOption, minPayAmt, reference } = {}) {
  const ref = reference || invoice.invoice_number;
  const problems = [];
  const lines = Array.isArray(invoice.line_items) ? invoice.line_items : [];

  if (lines.length === 0) problems.push('The invoice has no lines.');

  lines.forEach((l, i) => {
    const n = i + 1;
    if (!(Number(l.line_total) > 0)) problems.push(`Line ${n} has no amount.`);
    if (!String(l.gfs_code || '').trim()) problems.push(`Line ${n} (${String(l.description || '').slice(0, 40) || 'no description'}) has no GFS code. Set one on the invoice item, or on this line.`);
  });

  const net = cents(invoice.total_amount);
  if (!(net > 0)) problems.push('The invoice total must be above zero.');

  const due = dayOf(invoice.due_date);
  let expiry = null;
  if (!due) {
    problems.push('Set a due date before requesting a control number. GePG needs a date when the bill expires.');
  } else {
    expiry = `${due}T23:59:59`;
    const parsed = new Date(`${due}T23:59:59`);
    if (Number.isNaN(parsed.getTime()) || parsed <= now) problems.push(`The due date (${due}) has passed. Choose a date in the future.`);
  }

  if (!customer) problems.push('The invoice has no customer.');
  else if (!String(customerNameOf(customer) || '').trim()) problems.push('The customer has no name.');

  if (problems.length) return { problems };

  const shares = allocate(net, lines.map((l) => cents(l.line_total)));
  if (!shares) return { problems: ['The invoice lines have no amounts to share the total over.'] };
  const tooSmall = shares.findIndex((s) => s <= 0);
  if (tooSmall !== -1) {
    return { problems: [`Line ${tooSmall + 1} comes to nothing once the taxes are applied. Check the amounts and the withholding tax.`] };
  }

  const { payerId, custIdTyp, custTin } = payerOf(customer);
  const multi = lines.length > 1;
  const requested = Number(payOption ?? invoice.pay_option) || 1;
  const option = [1, 2, 3, 4, 5].includes(requested) ? requested : 1;
  // the Middleware refuses partial / limited on a bill with more than one item: say so here, never switch the option silently
  if (multi && [2, 5].includes(option)) {
    return { problems: ['Partial and Limited payment need a one-line invoice. Edit the invoice and pick Full, Exact or Any amount.'] };
  }
  const minPayValue = minPayAmt ?? invoice.min_pay_amount;
  const minPay = [2, 4, 5].includes(option) && Number(minPayValue) > 0 && cents(minPayValue) <= net ? money(cents(minPayValue)) : undefined;

  const payload = {
    billId: ref,
    billAmount: money(net),
    billEquivAmount: money(net),
    billExpiryDate: expiry,
    payerId,
    custIdTyp,
    custTin,
    custAccnt: `CUST-${customer.customer_id}`,
    payerName: String(customerNameOf(customer)).trim().slice(0, 200),
    payerCellNumber: phoneOf(customer.contact_phone) || undefined,
    payerEmail: emailOf(customer.contact_email) || undefined,
    billDescription: `Firearms Training invoice ${invoice.invoice_number}`.slice(0, 100),
    currency: 'TZS',
    billPayOption: option,
    minPayAmt: minPay,
    items: lines.map((l, i) => ({
      billItemRef: `${ref}-${pad(i + 1)}`,
      billItemAmount: money(shares[i]),
      billItemEquivAmount: money(shares[i]),
      gfsCode: String(l.gfs_code).trim(),
    })),
  };

  return { payload };
}

module.exports = { buildBill, allocate, phoneOf, emailOf, payerOf, custIdTypOf, dayOf };
