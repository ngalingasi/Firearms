import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router';
import { gfsCodesApi, type GfsCode } from '../../api';
import Modal from '../../components/tpfcs/Modal';
import { FormInput } from '../../components/tpfcs/FormField';
import { toast } from '../../components/tpfcs/Toast';

function GfsCodeForm({ editItem, onClose, onSaved }: {
  editItem?: GfsCode | null; onClose: () => void; onSaved: (warning: string | null) => void;
}) {
  const isEdit = !!editItem;
  const [code, setCode] = useState(editItem?.code ?? '');
  const [description, setDescription] = useState(editItem?.description ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEdit && !/^\d{4,12}$/.test(code.trim())) {
      setError('A GFS code is a number of 4 to 12 digits, e.g. 142201500001'); return;
    }
    if (!description.trim()) { setError('Describe what this code is for, so people can tell the codes apart'); return; }

    setSaving(true); setError('');
    try {
      if (isEdit) {
        await gfsCodesApi.update(editItem!.gfs_id, { description: description.trim() });
        onSaved(null);
      } else {
        const res = await gfsCodesApi.create({ code: code.trim(), description: description.trim() });
        onSaved(res.data.warning);
      }
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? `Failed to ${isEdit ? 'update' : 'create'} the GFS code`);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">{error}</p>}
      <div>
        <FormInput label="GFS Code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} disabled={isEdit}
          placeholder="e.g. 142201500001" maxLength={12} />
        {isEdit && <p className="mt-1 text-xs text-gray-400">A code cannot be changed. Add a new one if it was wrong.</p>}
      </div>
      <FormInput label="Description" value={description} onChange={e => setDescription(e.target.value)} placeholder="e.g. Firearm training fees" />
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
        <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          {saving ? 'Saving...' : isEdit ? 'Update' : 'Save'}
        </button>
      </div>
    </form>
  );
}

function LinkBadge({ linked }: { linked?: boolean | null }) {
  if (linked === true) return <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400">Linked</span>;
  if (linked === false) return <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400">Not linked</span>;
  return <span className="text-xs text-gray-400">Unknown</span>;
}

export default function GfsCodesPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<GfsCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = useState<GfsCode | null>(null);
  // shown until dismissed: a toast would be gone before it's read
  const [warning, setWarning] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // check=1 also asks the GePG Middleware which codes it has linked to Firearms
      const res = await gfsCodesApi.list({ check: 1 });
      setItems(res.data);
    } catch (err: any) {
      toast.error('Failed to load GFS codes', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = search
    ? items.filter(g => `${g.code} ${g.description}`.toLowerCase().includes(search.toLowerCase()))
    : items;
  const notLinked = items.filter(g => g.status === 'active' && g.linked_in_middleware === false);

  const toggleStatus = async (g: GfsCode) => {
    try {
      await gfsCodesApi.update(g.gfs_id, { status: g.status === 'active' ? 'inactive' : 'active' });
      toast.success(g.status === 'active' ? 'GFS code deactivated' : 'GFS code activated');
      load();
    } catch (err: any) {
      toast.error('Failed to update', err?.response?.data?.message ?? 'Please try again');
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/invoices/setup')} className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Back
        </button>
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">GFS Codes</h1>
      </div>

      <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 text-xs text-blue-700 dark:text-blue-400">
        GePG only accepts a GFS code that is linked to Firearms on the GePG Middleware. After adding a code here, ask the Middleware
        administrator to add it and link it (Middleware → GFS Codes). The "GePG link" column shows which codes the Middleware already has.
      </div>

      {warning && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 text-sm text-amber-800 dark:text-amber-400">
          <div className="flex items-start justify-between gap-3">
            <span>{warning}</span>
            <button onClick={() => setWarning(null)} className="text-xs underline flex-shrink-0">Dismiss</button>
          </div>
        </div>
      )}

      {notLinked.length > 0 && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 text-xs text-red-600">
          {notLinked.length === 1 ? '1 active code is' : `${notLinked.length} active codes are`} not linked to Firearms on the Middleware ({notLinked.map(g => g.code).join(', ')}).
          An invoice using {notLinked.length === 1 ? 'it' : 'them'} will be refused by GePG.
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search code or description..."
          className="h-10 px-3 w-72 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm dark:text-white" />
        <button onClick={() => { setSelected(null); setModal('create'); }}
          className="px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600">+ Add GFS Code</button>
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 dark:bg-gray-800/60">
            <tr>{['Code', 'Description', 'GePG link', 'Status', ''].map(h => (
              <th key={h} className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-gray-400">{h}</th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-gray-900">
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-gray-400">Loading...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-gray-400">{search ? 'No GFS codes match your search.' : 'No GFS codes yet. Add the first one.'}</td></tr>
            ) : filtered.map(g => (
              <tr key={g.gfs_id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                <td className="px-4 py-2.5 font-mono text-xs text-gray-700 dark:text-gray-200">{g.code}</td>
                <td className="px-4 py-2.5 font-medium text-gray-800 dark:text-white">{g.description}</td>
                <td className="px-4 py-2.5"><LinkBadge linked={g.linked_in_middleware} /></td>
                <td className="px-4 py-2.5">
                  <span className={`px-2 py-0.5 text-[11px] font-medium rounded-full capitalize ${g.status === 'active' ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400'}`}>{g.status}</span>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <button onClick={() => { setSelected(g); setModal('edit'); }} className="px-2.5 py-1 text-xs border border-gray-300 dark:border-gray-700 rounded-md text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Edit</button>
                    <button onClick={() => toggleStatus(g)} className={`px-2.5 py-1 text-xs border rounded-md ${g.status === 'active' ? 'border-red-300 text-red-600 dark:border-red-800 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10' : 'border-green-300 text-green-600 dark:border-green-800 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-500/10'}`}>
                      {g.status === 'active' ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal isOpen={modal === 'create'} onClose={() => setModal(null)} title="Add GFS Code" size="md">
        <GfsCodeForm onClose={() => setModal(null)} onSaved={(w) => { setWarning(w); if (!w) toast.success('GFS code added'); load(); }} />
      </Modal>
      <Modal isOpen={modal === 'edit' && !!selected} onClose={() => setModal(null)} title={`Edit GFS code ${selected?.code ?? ''}`} size="md">
        {selected && <GfsCodeForm editItem={selected} onClose={() => setModal(null)} onSaved={(w) => { setWarning(w); if (!w) toast.success('GFS code updated'); load(); }} />}
      </Modal>
    </div>
  );
}
