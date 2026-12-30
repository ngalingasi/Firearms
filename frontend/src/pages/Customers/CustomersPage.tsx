import { useEffect, useState, useCallback } from 'react';
import { customersApi } from '../../api';
import type { Customer, PaginatedResponse } from '../../types';
import Modal from '../../components/tpfcs/Modal';
import { FormInput, FormSelect, FormTextArea } from '../../components/tpfcs/FormField';
import { toast } from '../../components/tpfcs/Toast';

// Same 5 GePG custIdTyp values (and labels) as the Middleware's own Create
// Bill form — id_type stores the code directly so invoices can bill GePG
// with the right id type, unambiguously (no guessing from free text).
const ID_TYPE_LABELS: Record<string, string> = {
  '1': 'NIN', '2': 'Zanzibar ID', '3': 'Driving licence', '4': 'TIN', '5': 'Other ID',
};
const idTypeLabel = (v?: string | null) => (v ? ID_TYPE_LABELS[v] ?? v : '');

function CustomerForm({ customer, onSaved, onClose }: {
  customer?: Customer; onSaved: () => void; onClose: () => void;
}) {
  const isEdit = !!customer;
  const [form, setForm] = useState({
    customer_type: customer?.customer_type ?? 'individual',
    full_name:     customer?.full_name     ?? '',
    company_name:  customer?.company_name  ?? '',
    contact_phone: customer?.contact_phone ?? '',
    contact_email: customer?.contact_email ?? '',
    address:       customer?.address       ?? '',
    id_type:       customer?.id_type       ?? '',
    id_number:     customer?.id_number     ?? '',
    status:        customer?.status        ?? 'active',
    notes:         customer?.notes         ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.customer_type === 'individual' && !form.full_name.trim()) {
      setError('Full name is required for individual customers'); return;
    }
    if (form.customer_type === 'company' && !form.company_name.trim()) {
      setError('Company name is required for company customers'); return;
    }
    setSaving(true); setError('');
    try {
      if (isEdit) await customersApi.update(customer!.customer_id, form);
      else        await customersApi.create(form);
      toast.success(isEdit ? 'Customer updated' : 'Customer created');
      onSaved(); onClose();
    } catch (err: any) {
      const m = err?.response?.data?.message ?? 'Failed to save customer';
      toast.error('Save failed', m);
      setError(m);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">{error}</p>}

      <FormSelect label="Customer Type" required value={form.customer_type} onChange={e => set('customer_type', e.target.value)}>
        <option value="individual">Individual</option>
        <option value="company">Company</option>
      </FormSelect>

      {form.customer_type === 'individual' ? (
        <FormInput label="Full Name" required value={form.full_name} onChange={e => set('full_name', e.target.value)} placeholder="e.g. John Doe" />
      ) : (
        <FormInput label="Company Name" required value={form.company_name} onChange={e => set('company_name', e.target.value)} placeholder="e.g. Acme Security Ltd" />
      )}

      <div className="grid grid-cols-2 gap-3">
        <FormInput label="Contact Phone" value={form.contact_phone} onChange={e => set('contact_phone', e.target.value)} placeholder="+255712345678" />
        <FormInput label="Contact Email" type="email" value={form.contact_email} onChange={e => set('contact_email', e.target.value)} placeholder="contact@example.com" />
      </div>

      <FormTextArea label="Address" value={form.address} onChange={e => set('address', e.target.value)} placeholder="Physical address" />

      <div className="grid grid-cols-2 gap-3">
        <FormSelect label="ID Type" value={form.id_type} onChange={e => set('id_type', e.target.value)}>
          {/* Same 5 options (and values) as the GePG Middleware's own Create Bill
              form — this is what gets billed to GePG as the payer's ID type. */}
          <option value="">— Not set —</option>
          <option value="5">Other ID</option>
          <option value="1">NIN (National ID)</option>
          <option value="2">Zanzibar ID</option>
          <option value="3">Driving licence</option>
          <option value="4">TIN</option>
        </FormSelect>
        <FormInput label="ID Number" value={form.id_number} onChange={e => set('id_number', e.target.value)} placeholder="e.g. 19850101-12345-00001-01" />
      </div>

      {isEdit && (
        <FormSelect label="Status" value={form.status} onChange={e => set('status', e.target.value)}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </FormSelect>
      )}

      <FormTextArea label="Notes" value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Optional internal notes" />

      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
        <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          {saving ? 'Saving...' : isEdit ? 'Update Customer' : 'Create Customer'}
        </button>
      </div>
    </form>
  );
}

export default function CustomersPage() {
  const [data,        setData]        = useState<PaginatedResponse<Customer> | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState('');
  const [typeFilter,  setTypeFilter]  = useState('');
  const [statusFilter,setStatusFilter]= useState('');
  const [page,        setPage]        = useState(1);
  const [modal,       setModal]       = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected,    setSelected]    = useState<Customer | null>(null);
  const [deleting,    setDeleting]    = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customersApi.list({
        page, limit: 12,
        search: search || undefined,
        customer_type: (typeFilter || undefined) as any,
        status: (statusFilter || undefined) as any,
      });
      setData(res.data);
    } catch (err: any) {
      toast.error('Failed to load customers', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [page, search, typeFilter, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async () => {
    if (!selected) return;
    setDeleting(true);
    try {
      await customersApi.delete(selected.customer_id);
      toast.success('Customer deleted');
      await load(); setModal(null);
    } catch (err: any) {
      toast.error('Delete failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setDeleting(false); }
  };

  const displayName = (c: Customer) => c.customer_type === 'company' ? (c.company_name || '—') : (c.full_name || '—');

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Customers</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{data?.totalResults ?? 0} total customers</p>
        </div>
        <button onClick={() => { setSelected(null); setModal('create'); }}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          New Customer
        </button>
      </div>

      <div className="flex gap-3 flex-wrap">
        <input type="text" placeholder="Search name, phone, email, ID..." value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="flex-1 min-w-[200px] rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400" />
        <select value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400">
          <option value="">All Types</option>
          <option value="individual">Individual</option>
          <option value="company">Company</option>
        </select>
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400">
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Name</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Type</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Contact</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">ID</th>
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
                <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-400">No customers found</td></tr>
              ) : data.results.map(c => (
                <tr key={c.customer_id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">{displayName(c)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${c.customer_type === 'company' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400'}`}>
                      {c.customer_type === 'company' ? 'Company' : 'Individual'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                    {c.contact_phone && <div>{c.contact_phone}</div>}
                    {c.contact_email && <div className="text-xs text-gray-400">{c.contact_email}</div>}
                    {!c.contact_phone && !c.contact_email && '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                    {c.id_number ? <>{c.id_type && <span className="text-xs text-gray-400">{idTypeLabel(c.id_type)}: </span>}{c.id_number}</> : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${c.status === 'active' ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400'}`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => { setSelected(c); setModal('edit'); }} className="px-2.5 py-1 text-xs text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10 rounded-md">Edit</button>
                      <button onClick={() => { setSelected(c); setModal('delete'); }} className="px-2.5 py-1 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-md">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">Page {data.page} of {data.totalPages}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => p - 1)} disabled={page === 1} className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-700 disabled:opacity-40">Previous</button>
              <button onClick={() => setPage(p => p + 1)} disabled={page >= data.totalPages} className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-700 disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>

      <Modal isOpen={modal === 'create'} onClose={() => setModal(null)} title="New Customer" size="md">
        <CustomerForm onSaved={load} onClose={() => setModal(null)} />
      </Modal>
      <Modal isOpen={modal === 'edit' && !!selected} onClose={() => setModal(null)} title="Edit Customer" size="md">
        {selected && <CustomerForm customer={selected} onSaved={load} onClose={() => setModal(null)} />}
      </Modal>
      <Modal isOpen={modal === 'delete' && !!selected} onClose={() => setModal(null)} title="Delete Customer" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Delete <strong className="text-gray-800 dark:text-white">"{selected ? displayName(selected) : ''}"</strong>? This cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <button onClick={() => setModal(null)} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600">Cancel</button>
            <button onClick={handleDelete} disabled={deleting} className="px-4 py-2 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50">
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
