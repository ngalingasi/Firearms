import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router';
import { invoicesApi } from '../../api';
import type { Invoice, OperatorConfig } from '../../types';
import type { InvoiceListResponse } from '../../api/invoices';
import Modal from '../../components/tpfcs/Modal';
import { FormInput, FormTextArea } from '../../components/tpfcs/FormField';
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

// ── Operator settings modal — stays a modal (tucked-away admin form, not a CRUD flow) ──
function OperatorSettingsForm({ onClose }: { onClose: () => void }) {
  const [config, setConfig] = useState<OperatorConfig | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    invoicesApi.getOperatorConfig()
      .then(res => setConfig(res.data))
      .catch((err: any) => toast.error('Failed to load settings', err?.response?.data?.message ?? 'Please try again'));
  }, []);

  const set = (k: keyof OperatorConfig, v: string) => setConfig(c => c ? { ...c, [k]: v } : c);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    try {
      await invoicesApi.updateOperatorConfig(config);
      toast.success('Settings saved');
      onClose();
    } catch (err: any) {
      toast.error('Save failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setSaving(false); }
  };

  if (!config) return <div className="h-40 flex items-center justify-center text-gray-400 text-sm">Loading...</div>;

  return (
    <form onSubmit={save} className="space-y-4">
      <FormInput label="Operator / Company Name" value={config.name} onChange={e => set('name', e.target.value)} />
      <FormTextArea label="Address" value={config.address} onChange={e => set('address', e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <FormInput label="Phone" value={config.phone} onChange={e => set('phone', e.target.value)} />
        <FormInput label="Email" type="email" value={config.email} onChange={e => set('email', e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormInput label="TIN" value={config.tin} onChange={e => set('tin', e.target.value)} />
        <FormInput label="VRN" value={config.vrn} onChange={e => set('vrn', e.target.value)} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <FormInput label="Bank Name" value={config.bank_name} onChange={e => set('bank_name', e.target.value)} />
        <FormInput label="Bank Account" value={config.bank_account} onChange={e => set('bank_account', e.target.value)} />
        <FormInput label="Bank Branch" value={config.bank_branch} onChange={e => set('bank_branch', e.target.value)} />
      </div>
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400">Cancel</button>
        <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </form>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function InvoicesPage() {
  const navigate = useNavigate();
  const { isSuperAdmin, user } = useAuth();
  const canManage = isSuperAdmin || user?.role === 'finance_officer';

  const [data,        setData]        = useState<InvoiceListResponse | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState('');
  const [statusFilter,setStatusFilter]= useState('');
  const [page,        setPage]        = useState(1);
  const [settingsOpen,setSettingsOpen]= useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await invoicesApi.list({
        page, limit: 12,
        search: search || undefined,
        status: statusFilter || undefined,
      });
      setData(res.data);
    } catch (err: any) {
      toast.error('Failed to load invoices', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [page, search, statusFilter]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Invoices</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{data?.totalResults ?? 0} total invoices</p>
        </div>
        <div className="flex gap-2">
          {isSuperAdmin && (
            <button onClick={() => setSettingsOpen(true)} className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
              Operator Settings
            </button>
          )}
          {canManage && (
            <>
              <button onClick={() => navigate('/invoices/items')} className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
                Manage Items
              </button>
              <button onClick={() => navigate('/invoices/new')} className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                New Invoice
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex gap-3 flex-wrap">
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

      <Modal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} title="Operator Settings" size="md">
        <OperatorSettingsForm onClose={() => setSettingsOpen(false)} />
      </Modal>
    </div>
  );
}
