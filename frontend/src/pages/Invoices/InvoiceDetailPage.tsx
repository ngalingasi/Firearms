import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router';
import { invoicesApi } from '../../api';
import type { Invoice, OperatorConfig } from '../../types';
import { FormTextArea } from '../../components/tpfcs/FormField';
import { toast } from '../../components/tpfcs/Toast';
import { openBrandedPrint, brandedHeaderHtml } from '../../utils/printShell';
import { amountInWords } from '../../utils/numberToWords';

const STATUS_STYLES: Record<Invoice['status'], string> = {
  invoiced:  'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400',
  approved:  'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400',
  paid:      'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400',
};

const money = (n: number | undefined | null) => (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const customerName = (inv: Invoice) => inv.customer_company_name || inv.customer_full_name || `Customer #${inv.customer_id}`;

// Everything typed by a user (customer name, descriptions, notes) goes through
// this before it is written into the print window.
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

// Same GePG custIdTyp codes as the customer form's "ID Type" dropdown (see CustomersPage.tsx)
const ID_TYPE_PRINT_LABELS: Record<string, string> = {
  '1': 'NIN Number', '2': 'Zanzibar ID Number', '3': 'Driving Licence Number', '4': 'TIN Number', '5': 'ID Number',
};

// The Executive Director's signature and stamp. Fetched when the page opens (the print window has to be opened
// right at the click, so the image cannot be awaited then). undefined = not loaded yet, null = none set up.
let signatureUri: string | null | undefined;
async function loadSignature() {
  if (signatureUri) return;
  try {
    const res = await invoicesApi.getSignatureImage();
    signatureUri = await new Promise<string>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result));
      fr.onerror = () => reject(fr.error);
      fr.readAsDataURL(res.data);
    });
  } catch (e: any) {
    if (e?.response?.status === 404) signatureUri = null; // not set up on this server: print without it
  }
}

// 04-Dec-2026
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dmy = (v?: string | null) => {
  if (!v) return '';
  const d = new Date(v);
  if (isNaN(d.getTime())) return esc(v);
  return `${String(d.getDate()).padStart(2, '0')}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`;
};

function printInvoice(inv: Invoice, operator: OperatorConfig | null) {
  const lineRows = (inv.line_items || []).map((l, idx) => `
    <tr style="background:${idx % 2 === 0 ? '#fff' : '#f9f9f9'}">
      <td style="text-align:center">${idx + 1}</td>
      <td>${esc(l.description)}</td>
      <td style="text-align:center">${Number(l.quantity).toFixed(0)} ${esc(l.unit ?? '')}</td>
      <td style="text-align:right">${money(l.unit_price)}</td>
      <td style="text-align:right;font-weight:700">${money(l.line_total)}</td>
    </tr>`).join('');

  const participantRows = (inv.participants || []).map((pt, idx) => `
    <tr><td>${idx + 1}</td><td>${esc(pt.full_name)}</td><td>${esc(pt.mobile)}</td>
      <td style="text-align:right;font-weight:700">${money(pt.amount)}</td></tr>`).join('');
  const participantsBlock = participantRows ? `
  <table class="inv-table" style="margin-top:10px">
    <thead><tr><th style="width:4%">S/N</th><th>Participant</th><th style="width:22%">Mobile</th>
      <th style="width:16%;text-align:right">Amount</th></tr></thead>
    <tbody>${participantRows}</tbody>
  </table>` : '';

  const operatorLine = operator ? [operator.address, operator.phone, operator.email].filter(Boolean).map(esc).join(' · ') : '';
  const taxLine = operator && (operator.tin || operator.vrn)
    ? [operator.tin ? `TIN: ${esc(operator.tin)}` : '', operator.vrn ? `VRN: ${esc(operator.vrn)}` : ''].filter(Boolean).join('   ·   ')
    : '';
  const bankLine = operator && operator.bank_name
    ? `<strong>Bank:</strong> ${esc(operator.bank_name)}${operator.bank_account ? ` · A/C: ${esc(operator.bank_account)}` : ''}${operator.bank_branch ? ` · Branch: ${esc(operator.bank_branch)}` : ''}`
    : '';

  // Bill To mirrors CSMIS's: name, then whichever ID the customer has (TIN/NIN/
  // Zanzibar ID/Driving Licence/other — see the ID Type dropdown), then address.
  const idLabel = inv.customer_id_type ? ID_TYPE_PRINT_LABELS[inv.customer_id_type] : null;
  const billTo = [
    `<div class="bt-title">Bill To:</div>`,
    `<div>${esc(customerName(inv))}</div>`,
    idLabel && inv.customer_id_number ? `<div><strong>${idLabel}:</strong> ${esc(inv.customer_id_number)}</div>` : '',
    inv.customer_phone ? `<div><strong>Phone:</strong> ${esc(inv.customer_phone)}</div>` : '',
    inv.customer_email ? `<div><strong>Email:</strong> ${esc(inv.customer_email)}</div>` : '',
    inv.customer_address ? `<div><strong>Address:</strong> ${esc(inv.customer_address)}</div>` : '',
  ].join('');

  const paymentStatus = inv.status === 'paid' ? 'PAID' : inv.status === 'cancelled' ? 'CANCELLED' : inv.status === 'approved' ? 'APPROVED' : 'UNPAID';
  const details = [
    `<div><strong>Invoice#:</strong> ${esc(inv.invoice_number)}</div>`,
    `<div><strong>Issued Date:</strong> ${dmy(inv.issued_date)}</div>`,
    inv.due_date ? `<div><strong>Due Date:</strong> ${dmy(inv.due_date)}</div>` : '',
    `<div><strong>Payment status:</strong> ${paymentStatus}</div>`,
    `<div><strong>Printed Date:</strong> ${dmy(new Date().toISOString())}</div>`,
  ].join('');

  // Shown only when GePG has given the bill a control number (not while waiting, and not once it is cancelled or expired)
  const controlNumberBlock = inv.control_number && inv.control_number_status === 'issued'
    ? `<div class="pay-title"><strong>Payment Details:</strong></div>
       <div>Pay Through ${esc(operator?.name ?? 'Firearm Training Management System')} Control Number: <strong>${esc(inv.control_number)}</strong></div>`
    : '';

  const css = `
    body{font-family:Arial,Helvetica,sans-serif;font-size:10pt;color:#000}
    .op-name{font-size:10pt;font-weight:700;margin-top:5px}
    .op-line{font-size:8.5pt;color:#444;margin-top:2px}
    .divider{border-top:2px solid #1b2a4a;margin:0 0 14px}
    .doc-title{font-size:13pt;font-weight:900;text-align:center;letter-spacing:1px;margin-bottom:14px}
    .head-table{width:100%;border-collapse:collapse;margin-bottom:16px}
    .head-table td{vertical-align:top;font-size:10pt;line-height:1.7}
    .head-table td.bill-to{width:55%;text-align:left}
    .head-table td.inv-details{width:45%;text-align:right}
    .bt-title{font-weight:700}
    .status-pill{display:inline-block;padding:2px 10px;border-radius:10px;font-size:8pt;font-weight:700;background:#eee}
    .status-pill.status-paid{background:#d1fae5;color:#065f46}
    .status-pill.status-approved{background:#ffedd5;color:#9a3412}
    .status-pill.status-invoiced{background:#dbeafe;color:#1e3a8a}
    .status-pill.status-cancelled{background:#fee2e2;color:#991b1b}
    .inv-table{width:100%;border-collapse:collapse;margin-bottom:12px}
    .inv-table thead tr{background:#1b2a4a;color:#fff}
    .inv-table th{padding:6px 8px;text-align:left;font-size:8pt;text-transform:uppercase;border-right:1px solid #33446b;font-weight:700}
    .inv-table th:last-child{border-right:none}
    .inv-table td{padding:5px 8px;font-size:9pt;border-bottom:1px solid #ddd;border-right:1px solid #ddd}
    .inv-table td:last-child{border-right:none}
    .totals{width:300px;margin-left:auto;border-collapse:collapse}
    .totals td{padding:4px 8px;font-size:10pt;border-bottom:1px solid #eee}
    .totals .total-row{font-weight:900;font-size:11pt;border-top:2px solid #000}
    .after-totals{margin-top:16px;font-size:10pt;line-height:1.7}
    .after-totals .pay-title{margin-top:4px}
    .signature{margin-top:26px;text-align:center;page-break-inside:avoid}
    .signature img{width:230px;height:auto;display:block;margin:0 auto}
    .notes{margin-top:12px;font-size:8.5pt;color:#444;border-top:1px solid #ccc;padding-top:8px}
    .footer{margin-top:16px;font-size:8pt;color:#666;text-align:center}
  `;

  const body = `
  ${brandedHeaderHtml(`
    <div class="op-name">${operator?.name ?? 'Firearm Training Management System'}</div>
    ${operatorLine ? `<div class="op-line">${operatorLine}</div>` : ''}
    ${taxLine ? `<div class="op-line">${taxLine}</div>` : ''}
  `)}
  <div class="divider"></div>
  <div class="doc-title">INVOICE</div>
  <table class="head-table"><tr>
    <td class="bill-to">${billTo}</td>
    <td class="inv-details">${details}</td>
  </tr></table>
  <table class="inv-table">
    <thead><tr>
      <th style="width:4%">S/N</th><th>Details</th>
      <th style="width:12%;text-align:center">Qty</th>
      <th style="width:14%;text-align:right">Price</th>
      <th style="width:16%;text-align:right">Total</th>
    </tr></thead>
    <tbody>${lineRows}</tbody>
  </table>
  ${participantsBlock}
  <table class="totals">
    <tr><td>SUB TOTAL</td><td style="text-align:right">${money(inv.subtotal)}</td></tr>
    ${inv.vat_enabled ? `<tr><td>VAT (${Number(inv.vat_rate).toFixed(0)}%)</td><td style="text-align:right">${money(inv.vat_amount)}</td></tr>` : ''}
    ${inv.wht_enabled ? `<tr><td>WITHHOLDING TAX (${Number(inv.withholding_tax_rate).toFixed(0)}%)</td><td style="text-align:right">-${money(inv.withholding_tax_amount)}</td></tr>` : ''}
    <tr class="total-row"><td>TOTAL</td><td style="text-align:right">${money(inv.total_amount)}</td></tr>
  </table>
  <div class="after-totals">
    <div><strong>Amount in Words:</strong> ${esc(amountInWords(inv.total_amount))}</div>
    ${controlNumberBlock}
  </div>
  ${inv.notes ? `<div class="notes">${esc(inv.notes).replace(/\n/g, '<br>')}</div>` : ''}
  ${bankLine ? `<div class="notes">${bankLine}</div>` : ''}
  ${signatureUri ? `<div class="signature"><img src="${signatureUri}" alt="Executive Director" /></div>` : ''}
  <div class="footer">${esc(inv.invoice_number)}</div>`;

  openBrandedPrint({ title: `Invoice ${inv.invoice_number}`, body, css, features: 'width=900,height=700' });
}

const CONTROL_NUMBER_LABELS: Record<Invoice['control_number_status'], string> = {
  none: 'Not sent', requested: 'Waiting for GePG', issued: 'Control number issued',
  failed: 'Refused by GePG', cancelled: 'Cancelled at GePG', expired: 'Expired',
};
const CONTROL_NUMBER_STYLES: Record<Invoice['control_number_status'], string> = {
  none:      'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400',
  requested: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400',
  issued:    'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400',
  failed:    'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400',
  cancelled: 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400',
  expired:   'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400',
};

function GepgControlNumberSection({ invoice, busy, note, onDismissNote, onRequest, onCheck }: {
  invoice: Invoice; busy: boolean; note: { type: 'ok' | 'error' | 'info'; text: string } | null;
  onDismissNote: () => void; onRequest: () => void; onCheck: () => void;
}) {
  const cns = invoice.control_number_status;
  const canSend = ['invoiced', 'approved'].includes(invoice.status) && ['none', 'failed'].includes(cns);
  const canCheck = !!invoice.gepg_ref && ['requested', 'issued'].includes(cns) && !['paid', 'cancelled'].includes(invoice.status);
  const noteCls = note?.type === 'error'
    ? 'bg-red-50 dark:bg-red-500/10 border-red-200 text-red-600'
    : note?.type === 'ok'
    ? 'bg-green-50 dark:bg-green-500/10 border-green-200 text-green-700'
    : 'bg-blue-50 dark:bg-blue-500/10 border-blue-200 text-blue-700';

  return (
    <div className="border-t border-gray-100 dark:border-gray-800 pt-4 space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">GePG Control Number</h2>
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${CONTROL_NUMBER_STYLES[cns]}`}>{CONTROL_NUMBER_LABELS[cns]}</span>
        </div>
        <div className="flex items-center gap-2">
          {canSend && (
            <button type="button" onClick={onRequest} disabled={busy}
              className="px-3 py-1.5 text-xs font-medium bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-md">
              {busy ? 'Sending...' : cns === 'failed' ? 'Send again' : 'Request control number'}
            </button>
          )}
          {canCheck && (
            <button type="button" onClick={onCheck} disabled={busy}
              className="px-3 py-1.5 text-xs font-medium border border-purple-200 text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-500/10 disabled:opacity-50 rounded-md">
              {busy ? 'Checking...' : 'Check status'}
            </button>
          )}
        </div>
      </div>

      {cns === 'none' && (
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Not sent to GePG yet. Each line needs a GFS code and the invoice needs a due date (the bill's expiry date at GePG).
        </p>
      )}
      {cns === 'requested' && (
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Sent to GePG{invoice.gepg_sent_at ? ` on ${invoice.gepg_sent_at.slice(0, 10)}` : ''}. GePG is preparing the control number; it appears here by itself. If it takes long, use Check status.
        </p>
      )}
      {cns === 'issued' && (
        <div>
          <p className="text-2xl font-bold tracking-wide text-gray-800 dark:text-white font-mono">{invoice.control_number}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Give this number to the customer to pay at any bank or mobile money. Payments arrive here automatically.</p>
        </div>
      )}
      {cns === 'failed' && (
        <p className="text-xs text-red-600">
          GePG refused this bill{invoice.gepg_failure_code ? ` (code ${invoice.gepg_failure_code})` : ''}: {invoice.gepg_failure_reason || 'no reason was given'}. Fix the invoice, then send it again.
        </p>
      )}
      {cns === 'cancelled' && <p className="text-xs text-gray-500 dark:text-gray-400">The bill was cancelled at GePG, so its control number can no longer be paid.</p>}
      {cns === 'expired' && <p className="text-xs text-gray-500 dark:text-gray-400">The bill expired at GePG. Cancel this invoice and create a new one if the customer still has to pay.</p>}

      {note && (
        <div className={`p-2.5 rounded-lg border text-xs ${noteCls}`}>
          <div className="flex items-start justify-between gap-3">
            <span>{note.text}</span>
            <button type="button" onClick={onDismissNote} className="text-[11px] underline flex-shrink-0">Dismiss</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function InvoiceDetailPage() {
  const navigate = useNavigate();
  const { invoiceId } = useParams<{ invoiceId: string }>();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [operator, setOperator] = useState<OperatorConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelBox, setShowCancelBox] = useState(false);
  // the last thing GePG told us after a send/check, kept on screen (a toast disappears in a few seconds)
  const [gepgNote, setGepgNote] = useState<{ type: 'ok' | 'error' | 'info'; text: string } | null>(null);
  const [gepgBusy, setGepgBusy] = useState(false);
  const evidenceInputRef = useRef<HTMLInputElement>(null);
  const receiptInputRef  = useRef<HTMLInputElement>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await invoicesApi.get(Number(invoiceId));
      setInvoice(res.data);
    } catch (err: any) {
      if (!silent) toast.error('Failed to load invoice', err?.response?.data?.message ?? 'Please try again');
    } finally { if (!silent) setLoading(false); }
  }, [invoiceId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    invoicesApi.getOperatorConfig().then(res => setOperator(res.data)).catch(() => {});
  }, []);

  useEffect(() => { loadSignature(); }, []);

  // the "sent, waiting" note only makes sense while waiting; drop it once GePG has answered
  const gepgState = invoice?.control_number_status;
  useEffect(() => {
    if (gepgState && gepgState !== 'requested') setGepgNote((n) => (n && n.type === 'info' ? null : n));
  }, [gepgState]);

  // while GePG has not given the control number yet, look again every 8 seconds
  // (a webhook usually beats this, but it's the safety net while one isn't wired up yet)
  const waitingOnGepg = invoice?.control_number_status === 'requested';
  useEffect(() => {
    if (!waitingOnGepg) return;
    const t = setInterval(() => load(true), 8000);
    return () => clearInterval(t);
  }, [waitingOnGepg, load]);

  const approve = async () => {
    setBusy(true);
    try { await invoicesApi.approve(Number(invoiceId)); toast.success('Invoice approved'); await load(); }
    catch (err: any) { toast.error('Approve failed', err?.response?.data?.message ?? 'Please try again'); }
    finally { setBusy(false); }
  };

  const cancel = async () => {
    setBusy(true); setGepgNote(null);
    try { await invoicesApi.cancel(Number(invoiceId), cancelReason || undefined); toast.success('Invoice cancelled'); setShowCancelBox(false); await load(); }
    catch (err: any) {
      const msg = err?.response?.data?.problems?.join(' ') || err?.response?.data?.message || 'Please try again';
      setGepgNote({ type: 'error', text: msg });
      toast.error('Cancel failed', msg);
    }
    finally { setBusy(false); }
  };

  const requestControlNumber = async () => {
    setGepgBusy(true); setGepgNote(null);
    try {
      const res = await invoicesApi.requestControlNumber(Number(invoiceId));
      setGepgNote({ type: 'info', text: res.data?.message || 'Sent to GePG.' });
      await load();
    } catch (err: any) {
      const msg = err?.response?.data?.problems?.join(' ') || err?.response?.data?.message || 'Could not send the invoice to GePG';
      setGepgNote({ type: 'error', text: msg });
    } finally { setGepgBusy(false); }
  };

  // ask the Middleware for the latest, instead of waiting for a webhook
  const checkStatus = async () => {
    setGepgBusy(true); setGepgNote(null);
    try {
      const res = await invoicesApi.checkControlNumber(Number(invoiceId));
      setGepgNote({ type: 'ok', text: res.data?.data?.outcome || 'Checked with GePG.' });
      await load();
    } catch (err: any) {
      setGepgNote({ type: 'error', text: err?.response?.data?.message || 'Could not check with GePG' });
    } finally { setGepgBusy(false); }
  };

  const markPaid = async () => {
    setBusy(true);
    try { await invoicesApi.markPaid(Number(invoiceId)); toast.success('Invoice marked as paid'); await load(); }
    catch (err: any) { toast.error('Failed', err?.response?.data?.message ?? 'Please try again'); }
    finally { setBusy(false); }
  };

  const upload = async (kind: 'evidence' | 'receipt', file: File) => {
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append(kind, file);
      if (kind === 'evidence') await invoicesApi.uploadEvidence(Number(invoiceId), formData);
      else                     await invoicesApi.uploadReceipt(Number(invoiceId), formData);
      toast.success(`${kind === 'evidence' ? 'Payment evidence' : 'Receipt'} uploaded`);
      await load();
    } catch (err: any) {
      toast.error('Upload failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setBusy(false); }
  };

  // The file isn't at a public URL, so a plain link can't carry the auth
  // header — fetch it as a blob and hand the browser a local object URL instead.
  const downloadFile = async (paymentId: number, filename?: string | null) => {
    try {
      const res = await invoicesApi.downloadPaymentFile(Number(invoiceId), paymentId);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || `payment-${paymentId}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error('Download failed', 'Could not fetch the file. Please try again.');
    }
  };

  if (loading || !invoice) return <div className="h-60 flex items-center justify-center text-gray-400 text-sm">Loading...</div>;

  const canManage = true; // route itself is already role-gated at App.tsx level

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button onClick={() => navigate('/invoices')} className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Back
        </button>
        <button onClick={() => printInvoice(invoice, operator)} className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4H7v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
          Print / PDF
        </button>
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-lg font-bold text-gray-800 dark:text-white font-mono">{invoice.invoice_number}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">{customerName(invoice)}</p>
          </div>
          <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${STATUS_STYLES[invoice.status]}`}>{invoice.status}</span>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs text-gray-400">Issued</p>
            <p className="text-gray-800 dark:text-white">{invoice.issued_date?.slice(0, 10)}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400">Due</p>
            <p className="text-gray-800 dark:text-white">{invoice.due_date?.slice(0, 10) ?? '—'}</p>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Line Items</p>
          <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 dark:bg-gray-800/50">
                <tr>
                  <th className="px-3 py-2 text-left text-gray-500 dark:text-gray-400">Description</th>
                  <th className="px-3 py-2 text-right text-gray-500 dark:text-gray-400">Qty</th>
                  <th className="px-3 py-2 text-right text-gray-500 dark:text-gray-400">Unit Price</th>
                  <th className="px-3 py-2 text-right text-gray-500 dark:text-gray-400">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {invoice.line_items?.map(l => (
                  <tr key={l.line_id}>
                    <td className="px-3 py-2 text-gray-700 dark:text-gray-300">{l.description}</td>
                    <td className="px-3 py-2 text-right text-gray-600 dark:text-gray-400">{l.quantity} {l.unit}</td>
                    <td className="px-3 py-2 text-right text-gray-600 dark:text-gray-400">{money(l.unit_price)}</td>
                    <td className="px-3 py-2 text-right text-gray-800 dark:text-white">{money(l.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {invoice.participants && invoice.participants.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Participants</p>
              <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 dark:bg-gray-800/50">
                    <tr>
                      <th className="px-3 py-2 text-left text-gray-500 dark:text-gray-400">Full Name</th>
                      <th className="px-3 py-2 text-left text-gray-500 dark:text-gray-400">Mobile</th>
                      <th className="px-3 py-2 text-right text-gray-500 dark:text-gray-400">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {invoice.participants.map(pt => (
                      <tr key={pt.invoice_participant_id}>
                        <td className="px-3 py-2 text-gray-700 dark:text-gray-300">{pt.full_name}</td>
                        <td className="px-3 py-2 text-gray-600 dark:text-gray-400">{pt.mobile}</td>
                        <td className="px-3 py-2 text-right text-gray-800 dark:text-white">{money(pt.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div className="mt-2 space-y-1 text-sm max-w-xs ml-auto">
            <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>Subtotal</span><span>{money(invoice.subtotal)}</span></div>
            {!!invoice.vat_enabled && <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>+ VAT ({invoice.vat_rate}%)</span><span>{money(invoice.vat_amount)}</span></div>}
            {!!invoice.wht_enabled && <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>− WHT ({invoice.withholding_tax_rate}%)</span><span>-{money(invoice.withholding_tax_amount)}</span></div>}
            <div className="flex justify-between font-semibold text-gray-800 dark:text-white border-t border-gray-200 dark:border-gray-700 pt-1"><span>Total</span><span>{money(invoice.total_amount)}</span></div>
          </div>
        </div>

        {(['invoiced', 'approved'].includes(invoice.status) || invoice.control_number_status !== 'none') && (
          <GepgControlNumberSection
            invoice={invoice}
            busy={gepgBusy}
            note={gepgNote}
            onDismissNote={() => setGepgNote(null)}
            onRequest={requestControlNumber}
            onCheck={checkStatus}
          />
        )}

        {invoice.notes && (
          <div>
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Notes</p>
            <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{invoice.notes}</p>
          </div>
        )}

        {invoice.payments && invoice.payments.length > 0 && (
          <div>
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Payment Documents &amp; History</p>
            <ul className="space-y-1">
              {invoice.payments.map(p => (
                <li key={p.payment_id} className="text-xs text-gray-600 dark:text-gray-400 flex items-center justify-between">
                  {p.source === 'gepg' ? (
                    <span>
                      <span className="font-medium text-gray-800 dark:text-white">{money(p.amount_paid)}</span>
                      <span className="text-gray-400 ml-2">via GePG</span>
                      {(p.psp_name || p.channel || p.gepg_receipt) && (
                        <span className="block text-[11px] text-gray-400 mt-0.5">
                          {[p.psp_name, p.channel && `channel ${p.channel}`, p.gepg_receipt && `receipt ${p.gepg_receipt}`].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </span>
                  ) : p.evidence_name ? (
                    <button type="button" onClick={() => downloadFile(p.payment_id, p.evidence_name)}
                      className="capitalize text-brand-600 dark:text-brand-400 hover:underline text-left">
                      {p.document_type}: {p.evidence_name}
                    </button>
                  ) : (
                    <span className="capitalize">{p.document_type}</span>
                  )}
                  <span className="text-gray-400">{p.paid_by_name || p.paid_at?.slice(0, 10)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {invoice.status === 'cancelled' && invoice.cancellation_reason && (
          <p className="text-sm text-red-500">Cancellation reason: {invoice.cancellation_reason}</p>
        )}

        {canManage && (
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4 space-y-3">
            {showCancelBox && (
              <div className="space-y-2">
                <FormTextArea label="Cancellation reason (optional)" value={cancelReason} onChange={e => setCancelReason(e.target.value)} />
                <div className="flex gap-2">
                  <button onClick={cancel} disabled={busy} className="px-3 py-1.5 text-xs bg-red-500 text-white rounded-md hover:bg-red-600 disabled:opacity-50">Confirm Cancel</button>
                  <button onClick={() => setShowCancelBox(false)} className="px-3 py-1.5 text-xs border border-gray-300 dark:border-gray-700 rounded-md text-gray-600 dark:text-gray-400">Back</button>
                </div>
              </div>
            )}
            {!showCancelBox && (
              <div className="flex flex-wrap gap-2">
                {invoice.status === 'invoiced' && (
                  <>
                    <button onClick={() => navigate(`/invoices/${invoice.invoice_id}/edit`)} className="px-3 py-1.5 text-xs border border-gray-300 dark:border-gray-700 rounded-md text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Edit</button>
                    <button onClick={approve} disabled={busy} className="px-3 py-1.5 text-xs bg-brand-500 text-white rounded-md hover:bg-brand-600 disabled:opacity-50">Approve</button>
                    <button onClick={() => setShowCancelBox(true)} disabled={busy} className="px-3 py-1.5 text-xs border border-red-300 text-red-600 dark:border-red-800 dark:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-50">Cancel Invoice</button>
                  </>
                )}
                {invoice.status === 'approved' && (
                  <>
                    <button onClick={markPaid} disabled={busy} className="px-3 py-1.5 text-xs bg-green-500 text-white rounded-md hover:bg-green-600 disabled:opacity-50">Mark as Paid</button>
                    <button onClick={() => evidenceInputRef.current?.click()} disabled={busy} className="px-3 py-1.5 text-xs border border-gray-300 dark:border-gray-700 rounded-md text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50">Upload Payment Evidence</button>
                    <button onClick={() => setShowCancelBox(true)} disabled={busy} className="px-3 py-1.5 text-xs border border-red-300 text-red-600 dark:border-red-800 dark:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-50">Cancel Invoice</button>
                  </>
                )}
                {invoice.status === 'paid' && (
                  <button onClick={() => receiptInputRef.current?.click()} disabled={busy} className="px-3 py-1.5 text-xs border border-gray-300 dark:border-gray-700 rounded-md text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50">Upload Receipt</button>
                )}
              </div>
            )}
            <input ref={evidenceInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) upload('evidence', f); e.target.value = ''; }} />
            <input ref={receiptInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) upload('receipt', f); e.target.value = ''; }} />
          </div>
        )}
      </div>
    </div>
  );
}
