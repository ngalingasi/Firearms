import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router';
import { expensesApi } from '../../api';
import type { Expense } from '../../types';
import type { ExpenseListResponse } from '../../api/expenses';
import { toast } from '../../components/tpfcs/Toast';
import { useAuth } from '../../store/authStore';

const money = (n: number | undefined | null) => (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const customerName = (exp: Expense) => exp.customer_company_name || exp.customer_full_name || (exp.customer_id ? `Customer #${exp.customer_id}` : '— Internal —');

export default function ExpensesPage() {
  const navigate = useNavigate();
  const { isSuperAdmin, user } = useAuth();
  const canManage = isSuperAdmin || user?.role === 'finance_officer';

  const [data,    setData]    = useState<ExpenseListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search,  setSearch]  = useState('');
  const [page,    setPage]    = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await expensesApi.list({ page, limit: 12, search: search || undefined });
      setData(res.data);
    } catch (err: any) {
      toast.error('Failed to load expenses', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Expenses</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{data?.totalResults ?? 0} total expenses</p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <button onClick={() => navigate('/expenses/items')} className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
              Manage Items
            </button>
            <button onClick={() => navigate('/expenses/new')} className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
              New Expense
            </button>
          </div>
        )}
      </div>

      <div className="flex gap-3 flex-wrap">
        <input type="text" placeholder="Search expense #, customer, notes..." value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="flex-1 min-w-[200px] rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400" />
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Expense #</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Customer</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Date</th>
                <th className="px-4 py-3 text-right font-medium text-gray-600 dark:text-gray-400">Total</th>
                <th className="px-4 py-3 text-right font-medium text-gray-600 dark:text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-gray-100 dark:bg-gray-800 rounded w-24" /></td>
                    ))}
                  </tr>
                ))
              ) : !data?.results?.length ? (
                <tr><td colSpan={5} className="px-4 py-12 text-center text-gray-400">No expenses found</td></tr>
              ) : data.results.map(exp => (
                <tr key={exp.expense_id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-gray-800 dark:text-white">{exp.expense_number}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{customerName(exp)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{exp.expense_date?.slice(0, 10)}</td>
                  <td className="px-4 py-3 text-right text-gray-800 dark:text-white font-medium">{money(exp.total_amount)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => navigate(`/expenses/${exp.expense_id}`)} className="px-2.5 py-1 text-xs text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10 rounded-md">View</button>
                      {canManage && (
                        <button onClick={() => navigate(`/expenses/${exp.expense_id}/edit`)} className="px-2.5 py-1 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-md">Edit</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700 text-sm">
            <div className="text-gray-500 dark:text-gray-400">
              <strong className="text-gray-800 dark:text-white">Total: {money(data.grand_total)}</strong>
            </div>
            {data.totalPages > 1 && (
              <div className="flex gap-2">
                <button onClick={() => setPage(p => p - 1)} disabled={page === 1} className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700 disabled:opacity-40">Previous</button>
                <button onClick={() => setPage(p => p + 1)} disabled={page >= data.totalPages} className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700 disabled:opacity-40">Next</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
