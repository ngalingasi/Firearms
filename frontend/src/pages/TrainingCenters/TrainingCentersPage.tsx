import { useEffect, useState, useCallback } from 'react';
import { trainingCentersApi } from '../../api';
import type { TrainingCenter, Region, PaginatedResponse } from '../../types';
import Modal from '../../components/tpfcs/Modal';
import { FormInput, FormSelect, FormTextArea } from '../../components/tpfcs/FormField';
import { toast } from '../../components/tpfcs/Toast';

function CenterForm({ center, regions, onSaved, onClose }: {
  center?: TrainingCenter; regions: Region[]; onSaved: () => void; onClose: () => void;
}) {
  const isEdit = !!center;
  const [form, setForm] = useState({
    name:          center?.name          ?? '',
    region_id:     center?.region_id ? String(center.region_id) : '',
    address:       center?.address       ?? '',
    contact_phone: center?.contact_phone ?? '',
    contact_email: center?.contact_email ?? '',
    capacity:      center?.capacity != null ? String(center.capacity) : '',
    status:        center?.status        ?? 'active',
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const mainlandRegions = regions.filter(r => r.zone === 'mainland');
  const zanzibarRegions = regions.filter(r => r.zone === 'zanzibar');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError('Name is required'); return; }
    setSaving(true); setError('');
    try {
      const payload = {
        ...form,
        region_id: form.region_id ? Number(form.region_id) : null,
        capacity:  form.capacity ? Number(form.capacity) : null,
      };
      if (isEdit) await trainingCentersApi.update(center!.center_id, payload as any);
      else        await trainingCentersApi.create(payload as any);
      toast.success(isEdit ? 'Training center updated' : 'Training center created');
      onSaved(); onClose();
    } catch (err: any) {
      const m = err?.response?.data?.message ?? 'Failed to save training center';
      toast.error('Save failed', m);
      setError(m);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">{error}</p>}
      <FormInput label="Name" required value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Dar es Salaam Training Range" />
      <FormSelect label="Region" value={form.region_id} onChange={e => set('region_id', e.target.value)}>
        <option value="">— Select region —</option>
        <optgroup label="Mainland">
          {mainlandRegions.map(r => <option key={r.region_id} value={r.region_id}>{r.name}</option>)}
        </optgroup>
        <optgroup label="Zanzibar">
          {zanzibarRegions.map(r => <option key={r.region_id} value={r.region_id}>{r.name}</option>)}
        </optgroup>
      </FormSelect>
      <FormTextArea label="Address" value={form.address} onChange={e => set('address', e.target.value)} placeholder="Physical address" />
      <div className="grid grid-cols-2 gap-3">
        <FormInput label="Contact Phone" value={form.contact_phone} onChange={e => set('contact_phone', e.target.value)} placeholder="+255712345678" />
        <FormInput label="Contact Email" type="email" value={form.contact_email} onChange={e => set('contact_email', e.target.value)} placeholder="range@example.com" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormInput label="Capacity" type="number" value={form.capacity} onChange={e => set('capacity', e.target.value)} placeholder="e.g. 30" />
        {isEdit && (
          <FormSelect label="Status" value={form.status} onChange={e => set('status', e.target.value)}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </FormSelect>
        )}
      </div>
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
        <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          {saving ? 'Saving...' : isEdit ? 'Update Center' : 'Create Center'}
        </button>
      </div>
    </form>
  );
}

export default function TrainingCentersPage() {
  const [data,        setData]        = useState<PaginatedResponse<TrainingCenter> | null>(null);
  const [regions,     setRegions]     = useState<Region[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState('');
  const [regionFilter,setRegionFilter]= useState('');
  const [statusFilter,setStatusFilter]= useState('');
  const [page,        setPage]        = useState(1);
  const [modal,       setModal]       = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected,    setSelected]    = useState<TrainingCenter | null>(null);
  const [deleting,    setDeleting]    = useState(false);

  const loadRegions = useCallback(async () => {
    try {
      const res = await trainingCentersApi.listRegions();
      setRegions(res.data);
    } catch (err: any) {
      toast.error('Failed to load regions', err?.response?.data?.message ?? 'Please try again');
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trainingCentersApi.list({
        page, limit: 12,
        search: search || undefined,
        region_id: regionFilter ? Number(regionFilter) : undefined,
        status: (statusFilter || undefined) as any,
      });
      setData(res.data);
    } catch (err: any) {
      toast.error('Failed to load training centers', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [page, search, regionFilter, statusFilter]);

  useEffect(() => { loadRegions(); }, [loadRegions]);
  useEffect(() => { load(); }, [load]);

  const handleDelete = async () => {
    if (!selected) return;
    setDeleting(true);
    try {
      await trainingCentersApi.delete(selected.center_id);
      toast.success('Training center deleted');
      await load(); setModal(null);
    } catch (err: any) {
      toast.error('Delete failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setDeleting(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Training Centers</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{data?.totalResults ?? 0} total centers</p>
        </div>
        <button onClick={() => { setSelected(null); setModal('create'); }}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          New Center
        </button>
      </div>

      <div className="flex gap-3 flex-wrap">
        <input type="text" placeholder="Search name, address..." value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="flex-1 min-w-[200px] rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400" />
        <select value={regionFilter} onChange={e => { setRegionFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400">
          <option value="">All Regions</option>
          <optgroup label="Mainland">
            {regions.filter(r => r.zone === 'mainland').map(r => <option key={r.region_id} value={r.region_id}>{r.name}</option>)}
          </optgroup>
          <optgroup label="Zanzibar">
            {regions.filter(r => r.zone === 'zanzibar').map(r => <option key={r.region_id} value={r.region_id}>{r.name}</option>)}
          </optgroup>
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
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Region</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Address</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Contact</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Capacity</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Status</th>
                <th className="px-4 py-3 text-right font-medium text-gray-600 dark:text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-gray-100 dark:bg-gray-800 rounded w-24" /></td>
                    ))}
                  </tr>
                ))
              ) : !data?.results?.length ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-gray-400">No training centers found</td></tr>
              ) : data.results.map(c => (
                <tr key={c.center_id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">{c.name}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{c.region_name ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400 max-w-xs truncate">{c.address ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                    {c.contact_phone && <div>{c.contact_phone}</div>}
                    {c.contact_email && <div className="text-xs text-gray-400">{c.contact_email}</div>}
                    {!c.contact_phone && !c.contact_email && '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{c.capacity ?? '—'}</td>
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

      <Modal isOpen={modal === 'create'} onClose={() => setModal(null)} title="New Training Center" size="md">
        <CenterForm regions={regions} onSaved={load} onClose={() => setModal(null)} />
      </Modal>
      <Modal isOpen={modal === 'edit' && !!selected} onClose={() => setModal(null)} title="Edit Training Center" size="md">
        {selected && <CenterForm center={selected} regions={regions} onSaved={load} onClose={() => setModal(null)} />}
      </Modal>
      <Modal isOpen={modal === 'delete' && !!selected} onClose={() => setModal(null)} title="Delete Training Center" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Delete <strong className="text-gray-800 dark:text-white">"{selected?.name}"</strong>? This cannot be undone.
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
