import { useEffect, useState, useCallback } from 'react';
import { weaponsApi, customersApi } from '../../api';
import type { Weapon, WeaponType, PaginatedResponse } from '../../types';
import Modal from '../../components/tpfcs/Modal';
import { FormInput, FormSelect, FormTextArea } from '../../components/tpfcs/FormField';
import SearchableSelect from '../../components/tpfcs/SearchableSelect';
import { toast } from '../../components/tpfcs/Toast';

const STATUS_LABELS: Record<Weapon['status'], string> = {
  available:          'Available',
  under_maintenance:  'Under Maintenance',
  retired:            'Retired',
};
const STATUS_STYLES: Record<Weapon['status'], string> = {
  available:          'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400',
  under_maintenance:  'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400',
  retired:            'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
};

// ── Weapon Types manager (small inline modal) ────────────────────────────────
function WeaponTypesManager({ types, onChanged, onClose }: {
  types: WeaponType[]; onChanged: () => void; onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await weaponsApi.createType({ name, description: description || undefined });
      toast.success('Weapon type added');
      setName(''); setDescription('');
      onChanged();
    } catch (err: any) {
      toast.error('Failed to add', err?.response?.data?.message ?? 'Please try again');
    } finally { setSaving(false); }
  };

  const remove = async (id: number) => {
    try {
      await weaponsApi.deleteType(id);
      toast.success('Weapon type removed');
      onChanged();
    } catch (err: any) {
      toast.error('Failed to remove', err?.response?.data?.message ?? 'It may be in use by existing weapons');
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="flex gap-2 items-end">
        <div className="flex-1">
          <FormInput label="Type Name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Sniper Rifle" />
        </div>
        <div className="flex-1">
          <FormInput label="Description" value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional" />
        </div>
        <button type="submit" disabled={saving || !name.trim()} className="px-4 py-2.5 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          Add
        </button>
      </form>

      <div className="divide-y divide-gray-100 dark:divide-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg max-h-64 overflow-y-auto">
        {types.length === 0 ? (
          <p className="px-4 py-6 text-sm text-gray-400 text-center">No weapon types yet</p>
        ) : types.map(t => (
          <div key={t.weapon_type_id} className="flex items-center justify-between px-4 py-2.5">
            <div>
              <p className="text-sm font-medium text-gray-800 dark:text-white">{t.name}</p>
              {t.description && <p className="text-xs text-gray-400">{t.description}</p>}
            </div>
            <button onClick={() => remove(t.weapon_type_id)} className="text-xs text-red-500 hover:text-red-600">Remove</button>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <button onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Done</button>
      </div>
    </div>
  );
}

// ── Weapon form ────────────────────────────────────────────────────────────────
function WeaponForm({ weapon, types, onSaved, onClose }: {
  weapon?: Weapon; types: WeaponType[]; onSaved: () => void; onClose: () => void;
}) {
  const isEdit = !!weapon;
  const [form, setForm] = useState({
    name:           weapon?.name           ?? '',
    weapon_type_id: weapon?.weapon_type_id ? String(weapon.weapon_type_id) : '',
    customer_id:    weapon?.customer_id    ?? null as number | null,
    serial_number:  weapon?.serial_number  ?? '',
    cfr_car_number: weapon?.cfr_car_number ?? '',
    manufacturer:   weapon?.manufacturer   ?? '',
    status:         weapon?.status         ?? 'available',
    notes:          weapon?.notes          ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const customerInitialLabel = weapon
    ? (weapon.customer_company_name || weapon.customer_full_name || null)
    : null;

  const searchCustomers = async (query: string) => {
    const res = await customersApi.list({ search: query || undefined, limit: 10, status: 'active' });
    return res.data.results.map(c => ({
      id: c.customer_id,
      label: c.customer_type === 'company' ? (c.company_name || '—') : (c.full_name || '—'),
      sublabel: c.contact_phone || c.contact_email || undefined,
    }));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim())          { setError('Name is required'); return; }
    if (!form.serial_number.trim()) { setError('Serial number is required'); return; }
    setSaving(true); setError('');
    try {
      const payload = {
        ...form,
        weapon_type_id: form.weapon_type_id ? Number(form.weapon_type_id) : null,
        cfr_car_number: form.cfr_car_number || null,
      };
      if (isEdit) await weaponsApi.update(weapon!.weapon_id, payload as any);
      else        await weaponsApi.create(payload as any);
      toast.success(isEdit ? 'Weapon updated' : 'Weapon added');
      onSaved(); onClose();
    } catch (err: any) {
      const m = err?.response?.data?.message ?? 'Failed to save weapon';
      toast.error('Save failed', m);
      setError(m);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">{error}</p>}
      <FormInput label="Name" required value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Glock 17" />
      <div className="grid grid-cols-2 gap-3">
        <FormSelect label="Weapon Type" value={form.weapon_type_id} onChange={e => set('weapon_type_id', e.target.value)}>
          <option value="">— None —</option>
          {types.map(t => <option key={t.weapon_type_id} value={t.weapon_type_id}>{t.name}</option>)}
        </FormSelect>
        <FormInput label="Serial Number" required value={form.serial_number} onChange={e => set('serial_number', e.target.value)} placeholder="e.g. SN-0001234" />
      </div>
      <FormInput label="C.F.R/CAR Number" value={form.cfr_car_number} onChange={e => set('cfr_car_number', e.target.value)} placeholder="Certificate of Firearm/Arms Registration number" />
      <SearchableSelect
        label="Owning Customer"
        placeholder="Search customers by name, phone, email..."
        value={form.customer_id}
        initialLabel={customerInitialLabel}
        onChange={(id) => setForm(f => ({ ...f, customer_id: id }))}
        search={searchCustomers}
      />
      <div className="grid grid-cols-2 gap-3">
        <FormInput label="Manufacturer" value={form.manufacturer} onChange={e => set('manufacturer', e.target.value)} placeholder="e.g. Glock Ges.m.b.H" />
        <FormSelect label="Status" value={form.status} onChange={e => set('status', e.target.value)}>
          <option value="available">Available</option>
          <option value="under_maintenance">Under Maintenance</option>
          <option value="retired">Retired</option>
        </FormSelect>
      </div>
      <FormTextArea label="Notes" value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Optional notes" />
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
        <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          {saving ? 'Saving...' : isEdit ? 'Update Weapon' : 'Add Weapon'}
        </button>
      </div>
    </form>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function WeaponsPage() {
  const [data,        setData]        = useState<PaginatedResponse<Weapon> | null>(null);
  const [types,       setTypes]       = useState<WeaponType[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState('');
  const [typeFilter,  setTypeFilter]  = useState('');
  const [statusFilter,setStatusFilter]= useState('');
  const [page,        setPage]        = useState(1);
  const [modal,       setModal]       = useState<'create' | 'edit' | 'delete' | 'types' | null>(null);
  const [selected,    setSelected]    = useState<Weapon | null>(null);
  const [deleting,    setDeleting]    = useState(false);

  const loadTypes = useCallback(async () => {
    try {
      const res = await weaponsApi.listTypes();
      setTypes(res.data);
    } catch (err: any) {
      toast.error('Failed to load weapon types', err?.response?.data?.message ?? 'Please try again');
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await weaponsApi.list({
        page, limit: 12,
        search: search || undefined,
        weapon_type_id: typeFilter ? Number(typeFilter) : undefined,
        status: (statusFilter || undefined) as any,
      });
      setData(res.data);
    } catch (err: any) {
      toast.error('Failed to load weapons', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [page, search, typeFilter, statusFilter]);

  useEffect(() => { loadTypes(); }, [loadTypes]);
  useEffect(() => { load(); }, [load]);

  const handleDelete = async () => {
    if (!selected) return;
    setDeleting(true);
    try {
      await weaponsApi.delete(selected.weapon_id);
      toast.success('Weapon deleted');
      await load(); setModal(null);
    } catch (err: any) {
      toast.error('Delete failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setDeleting(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Weapons</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{data?.totalResults ?? 0} total weapons</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setModal('types')}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
            Manage Types
          </button>
          <button onClick={() => { setSelected(null); setModal('create'); }}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            New Weapon
          </button>
        </div>
      </div>

      <div className="flex gap-3 flex-wrap">
        <input type="text" placeholder="Search name, serial number, C.F.R/CAR no., manufacturer..." value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="flex-1 min-w-[200px] rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400" />
        <select value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400">
          <option value="">All Types</option>
          {types.map(t => <option key={t.weapon_type_id} value={t.weapon_type_id}>{t.name}</option>)}
        </select>
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400">
          <option value="">All Statuses</option>
          <option value="available">Available</option>
          <option value="under_maintenance">Under Maintenance</option>
          <option value="retired">Retired</option>
        </select>
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Name</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Type</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Serial Number</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">C.F.R/CAR No.</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Owning Customer</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Manufacturer</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Status</th>
                <th className="px-4 py-3 text-right font-medium text-gray-600 dark:text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-gray-100 dark:bg-gray-800 rounded w-24" /></td>
                    ))}
                  </tr>
                ))
              ) : !data?.results?.length ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-gray-400">No weapons found</td></tr>
              ) : data.results.map(w => (
                <tr key={w.weapon_id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">{w.name}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{w.weapon_type_name ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400 font-mono text-xs">{w.serial_number}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400 font-mono text-xs">{w.cfr_car_number ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{w.customer_company_name || w.customer_full_name || '—'}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{w.manufacturer ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${STATUS_STYLES[w.status]}`}>
                      {STATUS_LABELS[w.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => { setSelected(w); setModal('edit'); }} className="px-2.5 py-1 text-xs text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10 rounded-md">Edit</button>
                      <button onClick={() => { setSelected(w); setModal('delete'); }} className="px-2.5 py-1 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-md">Delete</button>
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

      <Modal isOpen={modal === 'create'} onClose={() => setModal(null)} title="New Weapon" size="md">
        <WeaponForm types={types} onSaved={load} onClose={() => setModal(null)} />
      </Modal>
      <Modal isOpen={modal === 'edit' && !!selected} onClose={() => setModal(null)} title="Edit Weapon" size="md">
        {selected && <WeaponForm weapon={selected} types={types} onSaved={load} onClose={() => setModal(null)} />}
      </Modal>
      <Modal isOpen={modal === 'types'} onClose={() => setModal(null)} title="Manage Weapon Types" size="md">
        <WeaponTypesManager types={types} onChanged={loadTypes} onClose={() => setModal(null)} />
      </Modal>
      <Modal isOpen={modal === 'delete' && !!selected} onClose={() => setModal(null)} title="Delete Weapon" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Delete <strong className="text-gray-800 dark:text-white">"{selected?.name}"</strong> (S/N: {selected?.serial_number})? This cannot be undone.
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
