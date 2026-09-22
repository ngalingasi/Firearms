import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router';
import { invoicesApi } from '../../api';
import type { Invoice, OperatorConfig } from '../../types';
import { FormTextArea } from '../../components/tpfcs/FormField';
import { toast } from '../../components/tpfcs/Toast';

const STATUS_STYLES: Record<Invoice['status'], string> = {
  invoiced:  'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400',
  approved:  'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400',
  paid:      'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400',
};

const money = (n: number | undefined | null) => (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const customerName = (inv: Invoice) => inv.customer_company_name || inv.customer_full_name || `Customer #${inv.customer_id}`;

function printInvoice(inv: Invoice, operator: OperatorConfig | null) {
  const lineRows = (inv.line_items || []).map((l, idx) => `
    <tr style="background:${idx % 2 === 0 ? '#fff' : '#f9f9f9'}">
      <td style="text-align:center">${idx + 1}</td>
      <td>${l.description}</td>
      <td style="text-align:center">${Number(l.quantity).toFixed(0)} ${l.unit ?? ''}</td>
      <td style="text-align:right">${money(l.unit_price)}</td>
      <td style="text-align:right;font-weight:700">${money(l.line_total)}</td>
    </tr>`).join('');

  const operatorLine = operator
    ? [operator.address, operator.phone, operator.email].filter(Boolean).join(' | ')
    : '';
  const taxLine = operator && (operator.tin || operator.vrn)
    ? [operator.tin ? `TIN: ${operator.tin}` : '', operator.vrn ? `VRN: ${operator.vrn}` : ''].filter(Boolean).join('  ·  ')
    : '';
  const bankLine = operator && operator.bank_name
    ? `Bank: ${operator.bank_name}${operator.bank_account ? ` · A/C: ${operator.bank_account}` : ''}${operator.bank_branch ? ` · Branch: ${operator.bank_branch}` : ''}`
    : '';

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
  <title>Invoice ${inv.invoice_number}</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:Arial,Helvetica,sans-serif;font-size:10pt;color:#000;background:#fff}
    .header{font-size:13pt;font-weight:900;text-align:center;letter-spacing:1px}
    .sub-header{font-size:8.5pt;text-align:center;color:#444;margin-bottom:2px}
    .tax-line{font-size:8pt;text-align:center;color:#444;margin-bottom:4px}
    .divider{border-top:2px solid #000;margin:8px 0}
    .meta-table{width:100%;border-collapse:collapse;margin-bottom:10px}
    .meta-table td{padding:3px 6px;font-size:9pt;vertical-align:top}
    .meta-table td.label{font-weight:700;white-space:nowrap;width:130px}
    .status-badge{display:inline-block;padding:2px 8px;border-radius:10px;font-size:8pt;font-weight:700;text-transform:uppercase;background:#eee}
    .inv-table{width:100%;border-collapse:collapse;margin-bottom:12px}
    .inv-table thead tr{background:#333;color:#fff}
    .inv-table th{padding:6px 8px;text-align:left;font-size:8pt;text-transform:uppercase;border-right:1px solid #555;font-weight:700}
    .inv-table th:last-child{border-right:none}
    .inv-table td{padding:5px 8px;font-size:9pt;border-bottom:1px solid #ddd;border-right:1px solid #ddd}
    .inv-table td:last-child{border-right:none}
    .totals{width:300px;margin-left:auto;border-collapse:collapse}
    .totals td{padding:4px 8px;font-size:10pt;border-bottom:1px solid #eee}
    .totals .total-row{font-weight:900;font-size:11pt;border-top:2px solid #000}
    .notes{margin-top:12px;font-size:8.5pt;color:#444;border-top:1px solid #ccc;padding-top:8px}
    .footer{margin-top:16px;font-size:8pt;color:#666;text-align:center}
    @page{size:A4;margin:12mm 15mm}
  </style></head><body>
  <div class="header">${operator?.name ?? 'Firearm Training'}</div>
  ${operatorLine ? `<div class="sub-header">${operatorLine}</div>` : ''}
  ${taxLine ? `<div class="tax-line">${taxLine}</div>` : ''}
  <div class="divider"></div>
  <table class="meta-table">
    <tr><td class="label">Date</td><td>${inv.issued_date?.slice(0, 10) ?? ''}</td>
        <td style="text-align:right"></td><td style="text-align:right"><strong>${customerName(inv)}</strong></td></tr>
    <tr><td class="label">Invoice No:</td><td><strong>${inv.invoice_number}</strong></td>
        <td></td><td style="text-align:right"><span class="status-badge">${inv.status}</span></td></tr>
    ${inv.due_date ? `<tr><td class="label">Due Date</td><td>${inv.due_date.slice(0, 10)}</td><td></td><td></td></tr>` : ''}
  </table>
  <table class="inv-table">
    <thead><tr>
      <th style="width:4%">S/N</th><th>Details</th>
      <th style="width:12%;text-align:center">Qty</th>
      <th style="width:14%;text-align:right">Price</th>
      <th style="width:16%;text-align:right">Total</th>
    </tr></thead>
    <tbody>${lineRows}</tbody>
  </table>
  <table class="totals">
    <tr><td>SUB TOTAL</td><td style="text-align:right">${money(inv.subtotal)}</td></tr>
    ${inv.vat_enabled ? `<tr><td>VAT (${Number(inv.vat_rate).toFixed(0)}%)</td><td style="text-align:right">${money(inv.vat_amount)}</td></tr>` : ''}
    ${inv.wht_enabled ? `<tr><td>WITHHOLDING TAX (${Number(inv.withholding_tax_rate).toFixed(0)}%)</td><td style="text-align:right">-${money(inv.withholding_tax_amount)}</td></tr>` : ''}
    <tr class="total-row"><td>TOTAL</td><td style="text-align:right">${money(inv.total_amount)}</td></tr>
  </table>
  ${inv.notes ? `<div class="notes">${String(inv.notes).replace(/\n/g, '<br>')}</div>` : ''}
  ${bankLine ? `<div class="notes">${bankLine}</div>` : ''}
  <div class="footer">${inv.invoice_number}</div>
  </body></html>`;

  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) return;
  w.document.open(); w.document.write(html); w.document.close();
  w.onload = () => { w.focus(); w.print(); };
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
  const evidenceInputRef = useRef<HTMLInputElement>(null);
  const receiptInputRef  = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await invoicesApi.get(Number(invoiceId));
      setInvoice(res.data);
    } catch (err: any) {
      toast.error('Failed to load invoice', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [invoiceId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    invoicesApi.getOperatorConfig().then(res => setOperator(res.data)).catch(() => {});
  }, []);

  const approve = async () => {
    setBusy(true);
    try { await invoicesApi.approve(Number(invoiceId)); toast.success('Invoice approved'); await load(); }
    catch (err: any) { toast.error('Approve failed', err?.response?.data?.message ?? 'Please try again'); }
    finally { setBusy(false); }
  };

  const cancel = async () => {
    setBusy(true);
    try { await invoicesApi.cancel(Number(invoiceId), cancelReason || undefined); toast.success('Invoice cancelled'); setShowCancelBox(false); await load(); }
    catch (err: any) { toast.error('Cancel failed', err?.response?.data?.message ?? 'Please try again'); }
    finally { setBusy(false); }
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
          <div className="mt-2 space-y-1 text-sm max-w-xs ml-auto">
            <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>Subtotal</span><span>{money(invoice.subtotal)}</span></div>
            {!!invoice.vat_enabled && <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>+ VAT ({invoice.vat_rate}%)</span><span>{money(invoice.vat_amount)}</span></div>}
            {!!invoice.wht_enabled && <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>− WHT ({invoice.withholding_tax_rate}%)</span><span>-{money(invoice.withholding_tax_amount)}</span></div>}
            <div className="flex justify-between font-semibold text-gray-800 dark:text-white border-t border-gray-200 dark:border-gray-700 pt-1"><span>Total</span><span>{money(invoice.total_amount)}</span></div>
          </div>
        </div>

        {invoice.notes && (
          <div>
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Notes</p>
            <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{invoice.notes}</p>
          </div>
        )}

        {invoice.payments && invoice.payments.length > 0 && (
          <div>
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Payment Documents</p>
            <ul className="space-y-1">
              {invoice.payments.map(p => (
                <li key={p.payment_id} className="text-xs text-gray-600 dark:text-gray-400 flex items-center justify-between">
                  <span className="capitalize">{p.document_type}{p.evidence_name ? `: ${p.evidence_name}` : ''}</span>
                  <span className="text-gray-400">{p.paid_by_name}</span>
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
