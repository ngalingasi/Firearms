import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router';
import { invoicesApi } from '../../api';
import type { Invoice } from '../../types';
import type { InvoiceListResponse } from '../../api/invoices';
import { FormDateInput } from '../../components/tpfcs/FormField';
import { toast } from '../../components/tpfcs/Toast';
import { useAuth } from '../../store/authStore';

const STATUS_STYLES: Record<Invoice['status'], string> = {
  invoiced:  'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400',
  approved:  'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400',
  paid:      'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400',
};

const money = (n: number | undefined | null) => (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const customerName = (inv: Invoice) => inv.customer_company_name || inv.customer_full_name || `Customer #${inv.customer_id}`;
const today = () => new Date().toISOString().slice(0, 10);

// ── Main page ─────────────────────────────────────────────────────────────────
export default function InvoicesPage() {
  const navigate = useNavigate();
  const { isSuperAdmin, user } = useAuth();
  const canManage = isSuperAdmin || user?.role === 'finance_officer';

  const [data,        setData]        = useState<InvoiceListResponse | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState('');
  const [statusFilter,setStatusFilter]= useState('');
  // Defaults to today, so the list opens showing today's invoices rather
  // than the whole history; "Show all dates" clears both to see everything.
  const [dateFrom,    setDateFrom]    = useState(today());
  const [dateTo,      setDateTo]      = useState(today());
  const [page,        setPage]        = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await invoicesApi.list({
        page, limit: 12,
        search: search || undefined,
        status: statusFilter || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      setData(res.data);
    } catch (err: any) {
      toast.error('Failed to load invoices', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [page, search, statusFilter, dateFrom, dateTo]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Invoices</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{data?.totalResults ?? 0} invoices{dateFrom || dateTo ? ' in range' : ''}</p>
        </div>
        <div className="flex gap-2">
          {canManage && (
            <button onClick={() => navigate('/invoices/setup')} className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
              Setup
            </button>
          )}
          {canManage && (
            <button onClick={() => navigate('/invoices/new')} className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
              New Invoice
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-3 flex-wrap items-end">
        <input type="text" placeholder="Search invoice #, customer..." value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="flex-1 min-w-[200px] rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400" />
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400">
          <option value="">All Statuses</option>
          <option value="invoiced">Invoiced</option>
          <option value="approved">Approved</option>
          <option value="paid">Paid</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <div className="w-40">
          <FormDateInput id="invoices-date-from" label="Issued from" value={dateFrom} onChange={v => { setDateFrom(v); setPage(1); }} />
        </div>
        <div className="w-40">
          <FormDateInput id="invoices-date-to" label="Issued to" value={dateTo} onChange={v => { setDateTo(v); setPage(1); }} />
        </div>
        {(dateFrom || dateTo) && (
          <button onClick={() => { setDateFrom(''); setDateTo(''); setPage(1); }}
            className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400 hover:text-brand-600 dark:hover:text-brand-400 underline">
            Show all dates
          </button>
        )}
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Invoice #</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Customer</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Issued</th>
                <th className="px-4 py-3 text-right font-medium text-gray-600 dark:text-gray-400">Total</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Status</th>
                <th className="px-4 py-3 text-right font-medium text-gray-600 dark:text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: 6 }).map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-gray-100 dark:bg-gray-800 rounded w-24" /></td>
                    ))}
                  </tr>
                ))
              ) : !data?.results?.length ? (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-400">No invoices found</td></tr>
              ) : data.results.map(inv => (
                <tr key={inv.invoice_id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-gray-800 dark:text-white">{inv.invoice_number}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{customerName(inv)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{inv.issued_date?.slice(0, 10)}</td>
                  <td className="px-4 py-3 text-right text-gray-800 dark:text-white font-medium">{money(inv.total_amount)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${STATUS_STYLES[inv.status]}`}>{inv.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => navigate(`/invoices/${inv.invoice_id}`)} className="px-2.5 py-1 text-xs text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10 rounded-md">View</button>
                      {canManage && inv.status === 'invoiced' && (
                        <button onClick={() => navigate(`/invoices/${inv.invoice_id}/edit`)} className="px-2.5 py-1 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-md">Edit</button>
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
              Subtotal: {money(data.grand_subtotal)} · VAT: {money(data.grand_vat)} · WHT: -{money(data.grand_wht)} · <strong className="text-gray-800 dark:text-white">Total: {money(data.grand_total)}</strong>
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
