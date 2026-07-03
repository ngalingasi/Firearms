import { useEffect, useState, useCallback } from 'react';
import { trainingModulesApi, weaponsApi, syllabusesApi } from '../../api';
import type { TrainingModule, WeaponType, Syllabus, Topic, PaginatedResponse } from '../../types';
import Modal from '../../components/tpfcs/Modal';
import { FormInput, FormSelect, FormTextArea } from '../../components/tpfcs/FormField';
import { toast } from '../../components/tpfcs/Toast';

function ModuleForm({ trainingModule, weaponTypes, syllabuses, onSaved, onClose }: {
  trainingModule?: TrainingModule; weaponTypes: WeaponType[]; syllabuses: Syllabus[];
  onSaved: () => void; onClose: () => void;
}) {
  const isEdit = !!trainingModule;
  const [form, setForm] = useState({
    code:            trainingModule?.code            ?? '',
    name:            trainingModule?.name           ?? '',
    description:     trainingModule?.description     ?? '',
    mask_weight:     trainingModule?.mask_weight != null ? String(trainingModule.mask_weight) : '',
    weapon_type_id:  trainingModule?.weapon_type_id ? String(trainingModule.weapon_type_id) : '',
    syllabus_id:     trainingModule?.syllabus_id    ? String(trainingModule.syllabus_id) : '',
    topic_id:        trainingModule?.topic_id       ? String(trainingModule.topic_id) : '',
  });
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  // Cascade: whenever the syllabus changes, reload its topics and clear the
  // previously-selected topic if it no longer belongs to the new syllabus.
  useEffect(() => {
    if (!form.syllabus_id) { setTopics([]); return; }
    setLoadingTopics(true);
    syllabusesApi.listTopics({ syllabus_id: Number(form.syllabus_id) })
      .then(res => setTopics(res.data))
      .catch(() => toast.error('Failed to load topics'))
      .finally(() => setLoadingTopics(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.syllabus_id]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError('Name is required'); return; }
    setSaving(true); setError('');
    try {
      const payload = {
        code:            form.code || null,
        name:            form.name,
        description:     form.description || null,
        mask_weight:     form.mask_weight ? Number(form.mask_weight) : null,
        weapon_type_id:  form.weapon_type_id ? Number(form.weapon_type_id) : null,
        syllabus_id:     form.syllabus_id ? Number(form.syllabus_id) : null,
        topic_id:        form.topic_id ? Number(form.topic_id) : null,
      };
      if (isEdit) await trainingModulesApi.update(trainingModule!.module_id, payload);
      else        await trainingModulesApi.create(payload);
      toast.success(isEdit ? 'Training module updated' : 'Training module created');
      onSaved(); onClose();
    } catch (err: any) {
      const m = err?.response?.data?.message ?? 'Failed to save training module';
      toast.error('Save failed', m);
      setError(m);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">{error}</p>}
      <div className="grid grid-cols-2 gap-3">
        <FormInput label="Code" value={form.code} onChange={e => set('code', e.target.value)} placeholder="e.g. HG-101" />
        <FormInput label="Name" required value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Handgun Marksmanship Level 1" />
      </div>
      <FormTextArea label="Description" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Optional" />

      <div className="grid grid-cols-2 gap-3">
        <FormSelect label="Weapon Type" value={form.weapon_type_id} onChange={e => set('weapon_type_id', e.target.value)}>
          <option value="">— None —</option>
          {weaponTypes.map(t => <option key={t.weapon_type_id} value={t.weapon_type_id}>{t.name}</option>)}
        </FormSelect>
        <FormInput label="Mask / Weight" type="number" value={form.mask_weight} onChange={e => set('mask_weight', e.target.value)} placeholder="e.g. 1.5" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <FormSelect label="Syllabus" value={form.syllabus_id} onChange={e => { set('syllabus_id', e.target.value); set('topic_id', ''); }}>
          <option value="">— None —</option>
          {syllabuses.map(s => <option key={s.syllabus_id} value={s.syllabus_id}>{s.title}</option>)}
        </FormSelect>
        <FormSelect label="Topic" value={form.topic_id} onChange={e => set('topic_id', e.target.value)} disabled={!form.syllabus_id || loadingTopics}>
          <option value="">{!form.syllabus_id ? '— Select a syllabus first —' : loadingTopics ? 'Loading...' : '— None —'}</option>
          {topics.map(t => <option key={t.topic_id} value={t.topic_id}>{t.name}</option>)}
        </FormSelect>
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
        <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          {saving ? 'Saving...' : isEdit ? 'Update Module' : 'Create Module'}
        </button>
      </div>
    </form>
  );
}

export default function TrainingModulesPage() {
  const [data,          setData]          = useState<PaginatedResponse<TrainingModule> | null>(null);
  const [weaponTypes,   setWeaponTypes]   = useState<WeaponType[]>([]);
  const [syllabuses,    setSyllabuses]    = useState<Syllabus[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [search,        setSearch]        = useState('');
  const [activeFilter,  setActiveFilter]  = useState('');
  const [page,          setPage]          = useState(1);
  const [modal,         setModal]         = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected,      setSelected]      = useState<TrainingModule | null>(null);
  const [deleting,      setDeleting]      = useState(false);
  const [togglingId,    setTogglingId]    = useState<number | null>(null);

  const loadLookups = useCallback(async () => {
    try {
      const [wt, syl] = await Promise.all([
        weaponsApi.listTypes(),
        syllabusesApi.list({ limit: 100 }),
      ]);
      setWeaponTypes(wt.data);
      setSyllabuses(syl.data.results);
    } catch (err: any) {
      toast.error('Failed to load lookups', err?.response?.data?.message ?? 'Please try again');
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trainingModulesApi.list({
        page, limit: 12,
        search: search || undefined,
        is_active: activeFilter === '' ? undefined : activeFilter === '1',
      });
      setData(res.data);
    } catch (err: any) {
      toast.error('Failed to load training modules', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [page, search, activeFilter]);

  useEffect(() => { loadLookups(); }, [loadLookups]);
  useEffect(() => { load(); }, [load]);

  const handleDelete = async () => {
    if (!selected) return;
    setDeleting(true);
    try {
      await trainingModulesApi.delete(selected.module_id);
      toast.success('Training module deleted');
      await load(); setModal(null);
    } catch (err: any) {
      toast.error('Delete failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setDeleting(false); }
  };

  const toggleActive = async (m: TrainingModule) => {
    setTogglingId(m.module_id);
    try {
      await trainingModulesApi.setActive(m.module_id, !m.is_active);
      toast.success(m.is_active ? 'Module deactivated' : 'Module activated');
      await load();
    } catch (err: any) {
      toast.error('Failed to change status', err?.response?.data?.message ?? 'Please try again');
    } finally { setTogglingId(null); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Training Modules</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{data?.totalResults ?? 0} total modules</p>
        </div>
        <button onClick={() => { setSelected(null); setModal('create'); }}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          New Module
        </button>
      </div>

      <div className="flex gap-3 flex-wrap">
        <input type="text" placeholder="Search name or code..." value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="flex-1 min-w-[200px] rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400" />
        <select value={activeFilter} onChange={e => { setActiveFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400">
          <option value="">All</option>
          <option value="1">Active</option>
          <option value="0">Inactive</option>
        </select>
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Code</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Name</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Weapon Type</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Syllabus / Topic</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Mask/Weight</th>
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
                <tr><td colSpan={7} className="px-4 py-12 text-center text-gray-400">No training modules found</td></tr>
              ) : data.results.map(m => (
                <tr key={m.module_id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400 font-mono text-xs">{m.code ?? '—'}</td>
                  <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">{m.name}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{m.weapon_type_name ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                    {m.syllabus_title ?? '—'}
                    {m.topic_name && <div className="text-xs text-gray-400">{m.topic_name}</div>}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{m.mask_weight ?? '—'}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => toggleActive(m)} disabled={togglingId === m.module_id}
                      className={`px-2.5 py-0.5 text-xs font-medium rounded-full disabled:opacity-50 ${m.is_active ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400'}`}>
                      {togglingId === m.module_id ? '...' : m.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => { setSelected(m); setModal('edit'); }} className="px-2.5 py-1 text-xs text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10 rounded-md">Edit</button>
                      <button onClick={() => { setSelected(m); setModal('delete'); }} className="px-2.5 py-1 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-md">Delete</button>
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

      <Modal isOpen={modal === 'create'} onClose={() => setModal(null)} title="New Training Module" size="md">
        <ModuleForm weaponTypes={weaponTypes} syllabuses={syllabuses} onSaved={load} onClose={() => setModal(null)} />
      </Modal>
      <Modal isOpen={modal === 'edit' && !!selected} onClose={() => setModal(null)} title="Edit Training Module" size="md">
        {selected && <ModuleForm trainingModule={selected} weaponTypes={weaponTypes} syllabuses={syllabuses} onSaved={load} onClose={() => setModal(null)} />}
      </Modal>
      <Modal isOpen={modal === 'delete' && !!selected} onClose={() => setModal(null)} title="Delete Training Module" size="sm">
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
