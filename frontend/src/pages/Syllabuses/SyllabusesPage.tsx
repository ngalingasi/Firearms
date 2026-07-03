import { useEffect, useState, useCallback } from 'react';
import { syllabusesApi } from '../../api';
import type { Syllabus, Topic, PaginatedResponse } from '../../types';
import Modal from '../../components/tpfcs/Modal';
import { FormInput, FormSelect, FormTextArea } from '../../components/tpfcs/FormField';
import { toast } from '../../components/tpfcs/Toast';

const STATUS_STYLES: Record<Syllabus['status'], string> = {
  draft:    'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
  active:   'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400',
  archived: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400',
};

// Valid forward transitions, mirrors backend config/statuses.js SYLLABUS_STATUS_TRANSITIONS
const NEXT_STATUSES: Record<Syllabus['status'], Syllabus['status'][]> = {
  draft:    ['active', 'archived'],
  active:   ['archived'],
  archived: ['draft'],
};

// ── Syllabus form ────────────────────────────────────────────────────────────
function SyllabusForm({ syllabus, onSaved, onClose }: {
  syllabus?: Syllabus; onSaved: () => void; onClose: () => void;
}) {
  const isEdit = !!syllabus;
  const [form, setForm] = useState({
    title:       syllabus?.title       ?? '',
    description: syllabus?.description ?? '',
    duration:    syllabus?.duration    ?? '',
    objectives:  syllabus?.objectives  ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) { setError('Title is required'); return; }
    setSaving(true); setError('');
    try {
      if (isEdit) await syllabusesApi.update(syllabus!.syllabus_id, form);
      else        await syllabusesApi.create(form);
      toast.success(isEdit ? 'Syllabus updated' : 'Syllabus created');
      onSaved(); onClose();
    } catch (err: any) {
      const m = err?.response?.data?.message ?? 'Failed to save syllabus';
      toast.error('Save failed', m);
      setError(m);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">{error}</p>}
      <FormInput label="Title" required value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Basic Firearms Handling" />
      <FormTextArea label="Description" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Overview of the syllabus" />
      <FormInput label="Duration" value={form.duration} onChange={e => set('duration', e.target.value)} placeholder="e.g. 5 days, 40 hours" />
      <FormTextArea label="Objectives" value={form.objectives} onChange={e => set('objectives', e.target.value)} placeholder="Learning objectives" />
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
        <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          {saving ? 'Saving...' : isEdit ? 'Update Syllabus' : 'Create Syllabus'}
        </button>
      </div>
    </form>
  );
}

// ── Topic row form (inline add/edit) ────────────────────────────────────────
function TopicForm({ syllabusId, topic, onSaved, onCancel }: {
  syllabusId: number; topic?: Topic; onSaved: () => void; onCancel: () => void;
}) {
  const isEdit = !!topic;
  const [form, setForm] = useState({
    name:                topic?.name                ?? '',
    description:         topic?.description          ?? '',
    learning_objectives: topic?.learning_objectives   ?? '',
    estimated_duration:  topic?.estimated_duration     ?? '',
  });
  const [saving, setSaving] = useState(false);

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      if (isEdit) await syllabusesApi.updateTopic(topic!.topic_id, form);
      else        await syllabusesApi.createTopic({ ...form, syllabus_id: syllabusId });
      toast.success(isEdit ? 'Topic updated' : 'Topic added');
      onSaved();
    } catch (err: any) {
      toast.error('Save failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
      <div className="grid grid-cols-2 gap-3">
        <FormInput label="Topic Name" required value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Weapon Safety" />
        <FormInput label="Estimated Duration" value={form.estimated_duration} onChange={e => set('estimated_duration', e.target.value)} placeholder="e.g. 2 hours" />
      </div>
      <FormTextArea label="Description" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Optional" />
      <FormTextArea label="Learning Objectives" value={form.learning_objectives} onChange={e => set('learning_objectives', e.target.value)} placeholder="Optional" />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="px-3 py-1.5 text-xs border border-gray-300 dark:border-gray-700 rounded-md text-gray-600 dark:text-gray-400">Cancel</button>
        <button type="submit" disabled={saving} className="px-3 py-1.5 text-xs font-medium bg-brand-500 text-white rounded-md hover:bg-brand-600 disabled:opacity-50">
          {saving ? 'Saving...' : isEdit ? 'Update' : 'Add Topic'}
        </button>
      </div>
    </form>
  );
}

// ── Topics manager modal ────────────────────────────────────────────────────
function TopicsManager({ syllabus, onClose }: { syllabus: Syllabus; onClose: () => void }) {
  const [topics,  setTopics]  = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding,  setAdding]  = useState(false);
  const [editing, setEditing] = useState<Topic | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await syllabusesApi.listTopics({ syllabus_id: syllabus.syllabus_id });
      setTopics(res.data);
    } catch (err: any) {
      toast.error('Failed to load topics', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [syllabus.syllabus_id]);

  useEffect(() => { load(); }, [load]);

  const move = async (topic: Topic, direction: -1 | 1) => {
    const idx = topics.findIndex(t => t.topic_id === topic.topic_id);
    const swapWith = topics[idx + direction];
    if (!swapWith) return;
    try {
      await Promise.all([
        syllabusesApi.updateTopic(topic.topic_id,    { sequence_order: swapWith.sequence_order }),
        syllabusesApi.updateTopic(swapWith.topic_id, { sequence_order: topic.sequence_order }),
      ]);
      await load();
    } catch (err: any) {
      toast.error('Failed to reorder', err?.response?.data?.message ?? 'Please try again');
    }
  };

  const remove = async (id: number) => {
    setRemovingId(id);
    try {
      await syllabusesApi.deleteTopic(id);
      toast.success('Topic removed');
      await load();
    } catch (err: any) {
      toast.error('Failed to remove', err?.response?.data?.message ?? 'Please try again');
    } finally { setRemovingId(null); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500 dark:text-gray-400">{topics.length} topic{topics.length === 1 ? '' : 's'} in this syllabus</p>
        {!adding && !editing && (
          <button onClick={() => setAdding(true)} className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline">+ Add Topic</button>
        )}
      </div>

      {adding && (
        <TopicForm syllabusId={syllabus.syllabus_id} onSaved={() => { setAdding(false); load(); }} onCancel={() => setAdding(false)} />
      )}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-14 bg-gray-100 dark:bg-gray-800 rounded-lg animate-pulse" />)}
        </div>
      ) : topics.length === 0 && !adding ? (
        <p className="text-sm text-gray-400 text-center py-8">No topics yet</p>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {topics.map((t, idx) =>
            editing?.topic_id === t.topic_id ? (
              <TopicForm key={t.topic_id} syllabusId={syllabus.syllabus_id} topic={t}
                onSaved={() => { setEditing(null); load(); }} onCancel={() => setEditing(null)} />
            ) : (
              <div key={t.topic_id} className="flex items-start gap-3 p-3 rounded-lg border border-gray-200 dark:border-gray-700">
                <div className="flex flex-col gap-0.5 pt-0.5">
                  <button onClick={() => move(t, -1)} disabled={idx === 0} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 disabled:opacity-20">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" /></svg>
                  </button>
                  <button onClick={() => move(t, 1)} disabled={idx === topics.length - 1} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 disabled:opacity-20">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                  </button>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800 dark:text-white">{t.name}</p>
                  {t.estimated_duration && <p className="text-xs text-gray-400">{t.estimated_duration}</p>}
                  {t.description && <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{t.description}</p>}
                </div>
                <div className="flex gap-1">
                  <button onClick={() => setEditing(t)} className="px-2 py-1 text-xs text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10 rounded-md">Edit</button>
                  <button onClick={() => remove(t.topic_id)} disabled={removingId === t.topic_id} className="px-2 py-1 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-md disabled:opacity-50">
                    {removingId === t.topic_id ? '...' : 'Remove'}
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}

      <div className="flex justify-end pt-2">
        <button onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Done</button>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function SyllabusesPage() {
  const [data,        setData]        = useState<PaginatedResponse<Syllabus> | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState('');
  const [statusFilter,setStatusFilter]= useState('');
  const [page,        setPage]        = useState(1);
  const [modal,       setModal]       = useState<'create' | 'edit' | 'delete' | 'topics' | null>(null);
  const [selected,    setSelected]    = useState<Syllabus | null>(null);
  const [deleting,    setDeleting]    = useState(false);
  const [changingStatus, setChangingStatus] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await syllabusesApi.list({
        page, limit: 12,
        search: search || undefined,
        status: (statusFilter || undefined) as any,
      });
      setData(res.data);
    } catch (err: any) {
      toast.error('Failed to load syllabuses', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [page, search, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async () => {
    if (!selected) return;
    setDeleting(true);
    try {
      await syllabusesApi.delete(selected.syllabus_id);
      toast.success('Syllabus deleted');
      await load(); setModal(null);
    } catch (err: any) {
      toast.error('Delete failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setDeleting(false); }
  };

  const changeStatus = async (s: Syllabus, newStatus: Syllabus['status']) => {
    setChangingStatus(s.syllabus_id);
    try {
      await syllabusesApi.update(s.syllabus_id, { status: newStatus });
      toast.success(`Syllabus marked ${newStatus}`);
      await load();
    } catch (err: any) {
      toast.error('Status change failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setChangingStatus(null); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Syllabuses</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{data?.totalResults ?? 0} total syllabuses</p>
        </div>
        <button onClick={() => { setSelected(null); setModal('create'); }}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          New Syllabus
        </button>
      </div>

      <div className="flex gap-3 flex-wrap">
        <input type="text" placeholder="Search title..." value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="flex-1 min-w-[200px] rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400" />
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400">
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-40 bg-gray-100 dark:bg-gray-800 rounded-xl animate-pulse" />)}
        </div>
      ) : !data?.results?.length ? (
        <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-16 text-center text-gray-400">No syllabuses found</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.results.map(s => (
            <div key={s.syllabus_id} className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-gray-800 dark:text-white leading-snug">{s.title}</h3>
                <span className={`px-2 py-0.5 text-xs font-medium rounded-full whitespace-nowrap ${STATUS_STYLES[s.status]}`}>{s.status}</span>
              </div>
              {s.description && <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">{s.description}</p>}
              <div className="flex items-center gap-3 text-xs text-gray-400">
                {s.duration && <span>⏱ {s.duration}</span>}
                <span>{s.topic_count ?? 0} topic{(s.topic_count ?? 0) === 1 ? '' : 's'}</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800">
                <button onClick={() => { setSelected(s); setModal('topics'); }} className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline">Manage Topics</button>
                <div className="flex items-center gap-1">
                  {NEXT_STATUSES[s.status].map(next => (
                    <button key={next} onClick={() => changeStatus(s, next)} disabled={changingStatus === s.syllabus_id}
                      className="px-2 py-1 text-xs border border-gray-300 dark:border-gray-700 rounded-md text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 capitalize">
                      → {next}
                    </button>
                  ))}
                  <button onClick={() => { setSelected(s); setModal('edit'); }} className="px-2 py-1 text-xs text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10 rounded-md">Edit</button>
                  <button onClick={() => { setSelected(s); setModal('delete'); }} className="px-2 py-1 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-md">Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-between px-1">
          <p className="text-sm text-gray-500 dark:text-gray-400">Page {data.page} of {data.totalPages}</p>
          <div className="flex gap-2">
            <button onClick={() => setPage(p => p - 1)} disabled={page === 1} className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-700 disabled:opacity-40">Previous</button>
            <button onClick={() => setPage(p => p + 1)} disabled={page >= data.totalPages} className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-700 disabled:opacity-40">Next</button>
          </div>
        </div>
      )}

      <Modal isOpen={modal === 'create'} onClose={() => setModal(null)} title="New Syllabus" size="md">
        <SyllabusForm onSaved={load} onClose={() => setModal(null)} />
      </Modal>
      <Modal isOpen={modal === 'edit' && !!selected} onClose={() => setModal(null)} title="Edit Syllabus" size="md">
        {selected && <SyllabusForm syllabus={selected} onSaved={load} onClose={() => setModal(null)} />}
      </Modal>
      <Modal isOpen={modal === 'topics' && !!selected} onClose={() => setModal(null)} title={`Topics — ${selected?.title ?? ''}`} size="lg">
        {selected && <TopicsManager syllabus={selected} onClose={() => { setModal(null); load(); }} />}
      </Modal>
      <Modal isOpen={modal === 'delete' && !!selected} onClose={() => setModal(null)} title="Delete Syllabus" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Delete <strong className="text-gray-800 dark:text-white">"{selected?.title}"</strong>? This will also delete all its topics and cannot be undone.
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
