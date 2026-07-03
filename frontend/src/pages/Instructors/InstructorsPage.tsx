import { useEffect, useState, useCallback } from 'react';
import { instructorsApi, trainingCentersApi } from '../../api';
import type { Instructor, TrainingCenter, PaginatedResponse } from '../../types';
import Modal from '../../components/tpfcs/Modal';
import { FormInput, FormSelect } from '../../components/tpfcs/FormField';
import { toast } from '../../components/tpfcs/Toast';

function Avatar({ name }: { name: string }) {
  const initials = name.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase();
  const colors   = ['bg-blue-500','bg-purple-500','bg-green-500','bg-orange-500','bg-pink-500','bg-teal-500'];
  const color    = colors[name.charCodeAt(0) % colors.length];
  return (
    <div className={`w-9 h-9 ${color} rounded-full flex items-center justify-center text-white font-semibold text-xs flex-shrink-0`}>
      {initials}
    </div>
  );
}

function InstructorForm({ instructor, centers, onSaved, onClose }: {
  instructor?: Instructor; centers: TrainingCenter[]; onSaved: () => void; onClose: () => void;
}) {
  const isEdit = !!instructor;
  const [form, setForm] = useState({
    full_name:     instructor?.full_name     ?? '',
    center_id:     instructor?.center_id ? String(instructor.center_id) : '',
    contact_phone: instructor?.contact_phone ?? '',
    contact_email: instructor?.contact_email ?? '',
    certification: instructor?.certification ?? '',
    status:        instructor?.status        ?? 'active',
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.full_name.trim()) { setError('Full name is required'); return; }
    setSaving(true); setError('');
    try {
      const payload = { ...form, center_id: form.center_id ? Number(form.center_id) : null };
      if (isEdit) await instructorsApi.update(instructor!.instructor_id, payload as any);
      else        await instructorsApi.create(payload as any);
      toast.success(isEdit ? 'Instructor updated' : 'Instructor added');
      onSaved(); onClose();
    } catch (err: any) {
      const m = err?.response?.data?.message ?? 'Failed to save instructor';
      toast.error('Save failed', m);
      setError(m);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">{error}</p>}
      <FormInput label="Full Name" required value={form.full_name} onChange={e => set('full_name', e.target.value)} placeholder="e.g. Insp. James Mwangi" />
      <FormSelect label="Training Center" value={form.center_id} onChange={e => set('center_id', e.target.value)}>
        <option value="">— None —</option>
        {centers.map(c => <option key={c.center_id} value={c.center_id}>{c.name}</option>)}
      </FormSelect>
      <div className="grid grid-cols-2 gap-3">
        <FormInput label="Contact Phone" value={form.contact_phone} onChange={e => set('contact_phone', e.target.value)} placeholder="+255712345678" />
        <FormInput label="Contact Email" type="email" value={form.contact_email} onChange={e => set('contact_email', e.target.value)} placeholder="instructor@example.com" />
      </div>
      <FormInput label="Certification" value={form.certification} onChange={e => set('certification', e.target.value)} placeholder="e.g. NRA Certified Firearms Instructor" />
      {isEdit && (
        <FormSelect label="Status" value={form.status} onChange={e => set('status', e.target.value)}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </FormSelect>
      )}
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
        <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          {saving ? 'Saving...' : isEdit ? 'Update Instructor' : 'Add Instructor'}
        </button>
      </div>
    </form>
  );
}

export default function InstructorsPage() {
  const [data,          setData]          = useState<PaginatedResponse<Instructor> | null>(null);
  const [centers,       setCenters]       = useState<TrainingCenter[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [search,        setSearch]        = useState('');
  const [centerFilter,  setCenterFilter]  = useState('');
  const [statusFilter,  setStatusFilter]  = useState('');
  const [page,          setPage]          = useState(1);
  const [modal,         setModal]         = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected,      setSelected]      = useState<Instructor | null>(null);
  const [deleting,      setDeleting]      = useState(false);

  const loadCenters = useCallback(async () => {
    try {
      const res = await trainingCentersApi.list({ limit: 100 });
      setCenters(res.data.results);
    } catch (err: any) {
      toast.error('Failed to load training centers', err?.response?.data?.message ?? 'Please try again');
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await instructorsApi.list({
        page, limit: 12,
        search: search || undefined,
        center_id: centerFilter ? Number(centerFilter) : undefined,
        status: (statusFilter || undefined) as any,
      });
      setData(res.data);
    } catch (err: any) {
      toast.error('Failed to load instructors', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [page, search, centerFilter, statusFilter]);

  useEffect(() => { loadCenters(); }, [loadCenters]);
  useEffect(() => { load(); }, [load]);

  const handleDelete = async () => {
    if (!selected) return;
    setDeleting(true);
    try {
      await instructorsApi.delete(selected.instructor_id);
      toast.success('Instructor deleted');
      await load(); setModal(null);
    } catch (err: any) {
      toast.error('Delete failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setDeleting(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Instructors</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{data?.totalResults ?? 0} total instructors</p>
        </div>
        <button onClick={() => { setSelected(null); setModal('create'); }}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          New Instructor
        </button>
      </div>

      <div className="flex gap-3 flex-wrap">
        <input type="text" placeholder="Search name, phone..." value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="flex-1 min-w-[200px] rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400" />
        <select value={centerFilter} onChange={e => { setCenterFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400">
          <option value="">All Centers</option>
          {centers.map(c => <option key={c.center_id} value={c.center_id}>{c.name}</option>)}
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
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Training Center</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Contact</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Certification</th>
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
                <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-400">No instructors found</td></tr>
              ) : data.results.map(i => (
                <tr key={i.instructor_id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={i.full_name} />
                      <span className="font-medium text-gray-800 dark:text-white">{i.full_name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{i.center_name ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                    {i.contact_phone && <div>{i.contact_phone}</div>}
                    {i.contact_email && <div className="text-xs text-gray-400">{i.contact_email}</div>}
                    {!i.contact_phone && !i.contact_email && '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{i.certification ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${i.status === 'active' ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400'}`}>
                      {i.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => { setSelected(i); setModal('edit'); }} className="px-2.5 py-1 text-xs text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10 rounded-md">Edit</button>
                      <button onClick={() => { setSelected(i); setModal('delete'); }} className="px-2.5 py-1 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-md">Delete</button>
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

      <Modal isOpen={modal === 'create'} onClose={() => setModal(null)} title="New Instructor" size="md">
        <InstructorForm centers={centers} onSaved={load} onClose={() => setModal(null)} />
      </Modal>
      <Modal isOpen={modal === 'edit' && !!selected} onClose={() => setModal(null)} title="Edit Instructor" size="md">
        {selected && <InstructorForm instructor={selected} centers={centers} onSaved={load} onClose={() => setModal(null)} />}
      </Modal>
      <Modal isOpen={modal === 'delete' && !!selected} onClose={() => setModal(null)} title="Delete Instructor" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Delete <strong className="text-gray-800 dark:text-white">"{selected?.full_name}"</strong>? This cannot be undone.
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
