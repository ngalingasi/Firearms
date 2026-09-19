import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router';
import { expensesApi } from '../../api';
import type { Expense } from '../../types';
import { toast } from '../../components/tpfcs/Toast';
import { useAuth } from '../../store/authStore';

const money = (n: number | undefined | null) => (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const customerName = (exp: Expense) => exp.customer_company_name || exp.customer_full_name || (exp.customer_id ? `Customer #${exp.customer_id}` : '— Internal —');

export default function ExpenseDetailPage() {
  const navigate = useNavigate();
  const { expenseId } = useParams<{ expenseId: string }>();
  const { isSuperAdmin, user } = useAuth();
  const canManage = isSuperAdmin || user?.role === 'finance_officer';

  const [expense, setExpense] = useState<Expense | null>(null);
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
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/expenses')} className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Back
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
