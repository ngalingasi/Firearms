import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router';
import { expensesApi, invoicesApi } from '../../api';
import type { Expense, OperatorConfig } from '../../types';
import { toast } from '../../components/tpfcs/Toast';
import { useAuth } from '../../store/authStore';

const money = (n: number | undefined | null) => (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const customerName = (exp: Expense) => exp.customer_company_name || exp.customer_full_name || (exp.customer_id ? `Customer #${exp.customer_id}` : '— Internal —');

function printExpense(exp: Expense, operator: OperatorConfig | null) {
  const lineRows = (exp.line_items || []).map((l, idx) => `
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

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
  <title>Expense ${exp.expense_number}</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:Arial,Helvetica,sans-serif;font-size:10pt;color:#000;background:#fff}
    .header{font-size:13pt;font-weight:900;text-align:center;letter-spacing:1px}
    .sub-header{font-size:8.5pt;text-align:center;color:#444;margin-bottom:4px}
    .divider{border-top:2px solid #000;margin:8px 0}
    .meta-table{width:100%;border-collapse:collapse;margin-bottom:10px}
    .meta-table td{padding:3px 6px;font-size:9pt;vertical-align:top}
    .meta-table td.label{font-weight:700;white-space:nowrap;width:130px}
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
  <div class="divider"></div>
  <table class="meta-table">
    <tr><td class="label">Date</td><td>${exp.expense_date?.slice(0, 10) ?? ''}</td>
        <td style="text-align:right"></td><td style="text-align:right"><strong>${customerName(exp)}</strong></td></tr>
    <tr><td class="label">Expense No:</td><td><strong>${exp.expense_number}</strong></td>
        <td></td><td></td></tr>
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
    <tr class="total-row"><td>TOTAL</td><td style="text-align:right">${money(exp.total_amount)}</td></tr>
  </table>
  ${exp.notes ? `<div class="notes">${String(exp.notes).replace(/\n/g, '<br>')}</div>` : ''}
  <div class="footer">${exp.expense_number}</div>
  </body></html>`;

  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) return;
  w.document.open(); w.document.write(html); w.document.close();
  w.onload = () => { w.focus(); w.print(); };
}

export default function ExpenseDetailPage() {
  const navigate = useNavigate();
  const { expenseId } = useParams<{ expenseId: string }>();
  const { isSuperAdmin, user } = useAuth();
  const canManage = isSuperAdmin || user?.role === 'finance_officer';

  const [expense, setExpense] = useState<Expense | null>(null);
  const [operator, setOperator] = useState<OperatorConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await expensesApi.get(Number(expenseId));
      setExpense(res.data);
    } catch (err: any) {
      toast.error('Failed to load expense', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [expenseId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    invoicesApi.getOperatorConfig().then(res => setOperator(res.data)).catch(() => {});
  }, []);

  const remove = async () => {
    if (!window.confirm('Delete this expense? This cannot be undone.')) return;
    setBusy(true);
    try {
      await expensesApi.delete(Number(expenseId));
      toast.success('Expense deleted');
      navigate('/expenses');
    } catch (err: any) {
      toast.error('Delete failed', err?.response?.data?.message ?? 'Please try again');
      setBusy(false);
    }
  };

  if (loading || !expense) return <div className="h-60 flex items-center justify-center text-gray-400 text-sm">Loading...</div>;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button onClick={() => navigate('/expenses')} className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Back
        </button>
        <button onClick={() => printExpense(expense, operator)} className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4H7v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
          Print / PDF
        </button>
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-lg font-bold text-gray-800 dark:text-white font-mono">{expense.expense_number}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">{customerName(expense)}</p>
          </div>
          <p className="text-xs text-gray-400">{expense.expense_date?.slice(0, 10)}</p>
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
                {expense.line_items?.map(l => (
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
          <div className="mt-2 flex justify-between font-semibold text-gray-800 dark:text-white max-w-xs ml-auto text-sm border-t border-gray-200 dark:border-gray-700 pt-1">
            <span>Total</span><span>{money(expense.total_amount)}</span>
          </div>
        </div>

        {expense.notes && (
          <div>
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Notes</p>
            <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{expense.notes}</p>
          </div>
        )}

        {canManage && (
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4 flex flex-wrap gap-2">
            <button onClick={() => navigate(`/expenses/${expense.expense_id}/edit`)} disabled={busy} className="px-3 py-1.5 text-xs border border-gray-300 dark:border-gray-700 rounded-md text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50">Edit</button>
            <button onClick={remove} disabled={busy} className="px-3 py-1.5 text-xs border border-red-300 text-red-600 dark:border-red-800 dark:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-50">Delete</button>
          </div>
        )}
      </div>
    </div>
  );
}
