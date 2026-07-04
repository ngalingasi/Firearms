import { useEffect, useState, useCallback } from 'react';
import { trainingSchedulesApi, trainingModulesApi, trainingCentersApi, instructorsApi, customersApi } from '../../api';
import type { TrainingSchedule, TrainingParticipant, ParticipantAttendee, TrainingModule, TrainingCenter, Instructor, PaginatedResponse } from '../../types';
import Modal from '../../components/tpfcs/Modal';
import { FormInput, FormSelect, FormTextArea, FormDateInput } from '../../components/tpfcs/FormField';
import SearchableSelect from '../../components/tpfcs/SearchableSelect';
import { toast } from '../../components/tpfcs/Toast';

const STATUS_STYLES: Record<TrainingSchedule['status'], string> = {
  scheduled: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400',
  ongoing:   'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400',
  completed: 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400',
};

// Mirrors backend config/statuses.js TRAINING_SCHEDULE_STATUS_TRANSITIONS
const NEXT_STATUSES: Record<TrainingSchedule['status'], TrainingSchedule['status'][]> = {
  scheduled: ['ongoing', 'cancelled'],
  ongoing:   ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

const ENROLLMENT_STYLES: Record<TrainingParticipant['enrollment_status'], string> = {
  enrolled:  'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400',
  attended:  'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400',
  no_show:   'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400',
  withdrawn: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
};

// ── Schedule form ────────────────────────────────────────────────────────────
function ScheduleForm({ schedule, modules, centers, instructors, onSaved, onClose }: {
  schedule?: TrainingSchedule; modules: TrainingModule[]; centers: TrainingCenter[]; instructors: Instructor[];
  onSaved: () => void; onClose: () => void;
}) {
  const isEdit = !!schedule;
  const [form, setForm] = useState({
    module_id:     schedule?.module_id ? String(schedule.module_id) : '',
    center_id:     schedule?.center_id ? String(schedule.center_id) : '',
    instructor_id: schedule?.instructor_id ? String(schedule.instructor_id) : '',
    start_date:    schedule?.start_date ? schedule.start_date.slice(0, 10) : '',
    end_date:      schedule?.end_date ? schedule.end_date.slice(0, 10) : '',
    capacity:      schedule?.capacity != null ? String(schedule.capacity) : '',
    notes:         schedule?.notes ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.module_id)  { setError('Training module is required'); return; }
    if (!form.start_date) { setError('Start date is required'); return; }
    setSaving(true); setError('');
    try {
      const payload = {
        module_id:     Number(form.module_id),
        center_id:     form.center_id ? Number(form.center_id) : null,
        instructor_id: form.instructor_id ? Number(form.instructor_id) : null,
        start_date:    form.start_date,
        end_date:      form.end_date || null,
        capacity:      form.capacity ? Number(form.capacity) : null,
        notes:         form.notes || null,
      };
      if (isEdit) await trainingSchedulesApi.update(schedule!.schedule_id, payload);
      else        await trainingSchedulesApi.create(payload);
      toast.success(isEdit ? 'Schedule updated' : 'Schedule created');
      onSaved(); onClose();
    } catch (err: any) {
      const m = err?.response?.data?.message ?? 'Failed to save schedule';
      toast.error('Save failed', m);
      setError(m);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">{error}</p>}
      <FormSelect label="Training Module" required value={form.module_id} onChange={e => set('module_id', e.target.value)}>
        <option value="">— Select module —</option>
        {modules.map(m => <option key={m.module_id} value={m.module_id}>{m.code ? `${m.code} — ` : ''}{m.name}</option>)}
      </FormSelect>
      <div className="grid grid-cols-2 gap-3">
        <FormSelect label="Training Center" value={form.center_id} onChange={e => set('center_id', e.target.value)}>
          <option value="">— None —</option>
          {centers.map(c => <option key={c.center_id} value={c.center_id}>{c.name}</option>)}
        </FormSelect>
        <FormSelect label="Instructor" value={form.instructor_id} onChange={e => set('instructor_id', e.target.value)}>
          <option value="">— None —</option>
          {instructors.map(i => <option key={i.instructor_id} value={i.instructor_id}>{i.full_name}</option>)}
        </FormSelect>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <FormDateInput id="schedule-start-date" label="Start Date" required value={form.start_date} onChange={v => set('start_date', v)} />
        <FormDateInput id="schedule-end-date" label="End Date" value={form.end_date} onChange={v => set('end_date', v)} />
        <FormInput label="Capacity" type="number" value={form.capacity} onChange={e => set('capacity', e.target.value)} placeholder="e.g. 20" />
      </div>
      <FormTextArea label="Notes" value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Optional" />
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
        <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          {saving ? 'Saving...' : isEdit ? 'Update Schedule' : 'Create Schedule'}
        </button>
      </div>
    </form>
  );
}

// ── Attendees manager (shown inline for company enrollments) ───────────────
function AttendeesManager({ participant }: { participant: TrainingParticipant }) {
  const [attendees, setAttendees] = useState<ParticipantAttendee[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trainingSchedulesApi.listAttendees(participant.participant_id);
      setAttendees(res.data);
    } catch (err: any) {
      toast.error('Failed to load attendees', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [participant.participant_id]);

  useEffect(() => { load(); }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(true);
    try {
      await trainingSchedulesApi.addAttendee(participant.participant_id, name, mobile || undefined);
      setName(''); setMobile('');
      await load();
    } catch (err: any) {
      toast.error('Failed to add attendee', err?.response?.data?.message ?? 'Please try again');
    } finally { setAdding(false); }
  };

  const remove = async (attendeeId: number) => {
    setRemovingId(attendeeId);
    try {
      await trainingSchedulesApi.removeAttendee(attendeeId);
      await load();
    } catch (err: any) {
      toast.error('Failed to remove attendee', err?.response?.data?.message ?? 'Please try again');
    } finally { setRemovingId(null); }
  };

  return (
    <div className="mt-2 pl-3 border-l-2 border-gray-200 dark:border-gray-700 space-y-2">
      <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Attendees from this company</p>
      {loading ? (
        <div className="h-6 bg-gray-100 dark:bg-gray-800 rounded animate-pulse w-40" />
      ) : attendees.length === 0 ? (
        <p className="text-xs text-gray-400">No attendees listed yet</p>
      ) : (
        <ul className="space-y-1">
          {attendees.map(a => (
            <li key={a.attendee_id} className="flex items-center justify-between text-xs">
              <span className="text-gray-700 dark:text-gray-300">
                {a.full_name}{a.mobile && <span className="text-gray-400"> — {a.mobile}</span>}
              </span>
              <button onClick={() => remove(a.attendee_id)} disabled={removingId === a.attendee_id}
                className="text-red-500 hover:text-red-600 disabled:opacity-50 ml-2">
                {removingId === a.attendee_id ? '...' : 'Remove'}
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="flex items-center gap-1.5">
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Attendee name"
          className="flex-1 min-w-0 rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1 text-xs dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400" />
        <input value={mobile} onChange={e => setMobile(e.target.value)} placeholder="Mobile"
          className="w-28 flex-shrink-0 rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1 text-xs dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400" />
        <button type="submit" disabled={!name.trim() || adding}
          className="px-2 py-1 text-xs font-medium bg-brand-500 text-white rounded-md hover:bg-brand-600 disabled:opacity-50 flex-shrink-0">
          {adding ? '...' : 'Add'}
        </button>
      </form>
    </div>
  );
}

// ── Participants manager ────────────────────────────────────────────────────
function ParticipantsManager({ schedule, onClose, onChanged }: {
  schedule: TrainingSchedule; onClose: () => void; onChanged: () => void;
}) {
  const [participants, setParticipants] = useState<TrainingParticipant[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [pendingCustomerId, setPendingCustomerId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trainingSchedulesApi.listParticipants(schedule.schedule_id);
      setParticipants(res.data);
    } catch (err: any) {
      toast.error('Failed to load participants', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [schedule.schedule_id]);

  useEffect(() => { load(); }, [load]);

  const searchCustomers = async (query: string) => {
    const res = await customersApi.list({ search: query || undefined, limit: 10, status: 'active' });
    const alreadyEnrolled = new Set(participants.map(p => p.customer_id));
    return res.data.results
      .filter(c => !alreadyEnrolled.has(c.customer_id))
      .map(c => ({
        id: c.customer_id,
        label: c.customer_type === 'company' ? (c.company_name || '—') : (c.full_name || '—'),
        sublabel: c.contact_phone || c.contact_email || undefined,
      }));
  };

  const enroll = async () => {
    if (!pendingCustomerId) return;
    setEnrolling(true);
    try {
      await trainingSchedulesApi.enroll(schedule.schedule_id, pendingCustomerId);
      toast.success('Participant enrolled');
      setPendingCustomerId(null);
      await load(); onChanged();
    } catch (err: any) {
      toast.error('Enrollment failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setEnrolling(false); }
  };

  const changeStatus = async (p: TrainingParticipant, status: TrainingParticipant['enrollment_status']) => {
    setBusyId(p.participant_id);
    try {
      await trainingSchedulesApi.updateParticipantStatus(p.participant_id, status);
      await load(); onChanged();
    } catch (err: any) {
      toast.error('Failed to update status', err?.response?.data?.message ?? 'Please try again');
    } finally { setBusyId(null); }
  };

  const remove = async (p: TrainingParticipant) => {
    setBusyId(p.participant_id);
    try {
      await trainingSchedulesApi.removeParticipant(p.participant_id);
      toast.success('Participant removed');
      await load(); onChanged();
    } catch (err: any) {
      toast.error('Failed to remove', err?.response?.data?.message ?? 'Please try again');
    } finally { setBusyId(null); }
  };

  const full = schedule.capacity != null && participants.filter(p => ['enrolled', 'attended'].includes(p.enrollment_status)).length >= schedule.capacity;

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <SearchableSelect
            label="Enroll a customer"
            placeholder={full ? 'Schedule is at full capacity' : 'Search customers by name, phone, email...'}
            disabled={full}
            value={pendingCustomerId}
            onChange={(id) => setPendingCustomerId(id)}
            search={searchCustomers}
          />
        </div>
        <button onClick={enroll} disabled={!pendingCustomerId || enrolling || full}
          className="px-4 py-2.5 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          {enrolling ? 'Enrolling...' : 'Enroll'}
        </button>
      </div>
      {schedule.capacity != null && (
        <p className="text-xs text-gray-400">
          {participants.filter(p => ['enrolled', 'attended'].includes(p.enrollment_status)).length} / {schedule.capacity} spots filled
        </p>
      )}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-12 bg-gray-100 dark:bg-gray-800 rounded-lg animate-pulse" />)}
        </div>
      ) : participants.length === 0 ? (
        <p className="text-sm text-gray-400 text-center py-8">No participants enrolled yet</p>
      ) : (
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {participants.map(p => (
            <div key={p.participant_id} className="p-3 rounded-lg border border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-800 dark:text-white truncate">
                    {p.customer_company_name || p.customer_full_name || `Customer #${p.customer_id}`}
                    {p.customer_type === 'company' && (
                      <span className="ml-2 px-1.5 py-0.5 text-[10px] font-medium rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-400 align-middle">Company</span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <select
                    value={p.enrollment_status}
                    disabled={busyId === p.participant_id}
                    onChange={e => changeStatus(p, e.target.value as TrainingParticipant['enrollment_status'])}
                    className={`text-xs font-medium rounded-full px-2 py-1 border-0 disabled:opacity-50 ${ENROLLMENT_STYLES[p.enrollment_status]}`}
                  >
                    <option value="enrolled">Enrolled</option>
                    <option value="attended">Attended</option>
                    <option value="no_show">No Show</option>
                    <option value="withdrawn">Withdrawn</option>
                  </select>
                  <button onClick={() => remove(p)} disabled={busyId === p.participant_id}
                    className="px-2 py-1 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-md disabled:opacity-50">
                    Remove
                  </button>
                </div>
              </div>
              {p.customer_type === 'company' && <AttendeesManager participant={p} />}
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-end pt-2">
        <button onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Done</button>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function TrainingSchedulesPage() {
  const [data,          setData]          = useState<PaginatedResponse<TrainingSchedule> | null>(null);
  const [modules,       setModules]       = useState<TrainingModule[]>([]);
  const [centers,       setCenters]       = useState<TrainingCenter[]>([]);
  const [instructors,   setInstructors]   = useState<Instructor[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [statusFilter,  setStatusFilter]  = useState('');
  const [page,          setPage]          = useState(1);
  const [modal,         setModal]         = useState<'create' | 'edit' | 'delete' | 'participants' | null>(null);
  const [selected,      setSelected]      = useState<TrainingSchedule | null>(null);
  const [deleting,      setDeleting]      = useState(false);
  const [changingStatus,setChangingStatus]= useState<number | null>(null);

  const loadLookups = useCallback(async () => {
    try {
      const [mod, ctr, ins] = await Promise.all([
        trainingModulesApi.list({ limit: 100, is_active: true }),
        trainingCentersApi.list({ limit: 100 }),
        instructorsApi.list({ limit: 100 }),
      ]);
      setModules(mod.data.results);
      setCenters(ctr.data.results);
      setInstructors(ins.data.results);
    } catch (err: any) {
      toast.error('Failed to load lookups', err?.response?.data?.message ?? 'Please try again');
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trainingSchedulesApi.list({
        page, limit: 12,
        status: (statusFilter || undefined) as any,
      });
      setData(res.data);
    } catch (err: any) {
      toast.error('Failed to load training schedules', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [page, statusFilter]);

  useEffect(() => { loadLookups(); }, [loadLookups]);
  useEffect(() => { load(); }, [load]);

  const handleDelete = async () => {
    if (!selected) return;
    setDeleting(true);
    try {
      await trainingSchedulesApi.delete(selected.schedule_id);
      toast.success('Schedule deleted');
      await load(); setModal(null);
    } catch (err: any) {
      toast.error('Delete failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setDeleting(false); }
  };

  const changeStatus = async (s: TrainingSchedule, newStatus: TrainingSchedule['status']) => {
    setChangingStatus(s.schedule_id);
    try {
      await trainingSchedulesApi.update(s.schedule_id, { status: newStatus });
      toast.success(`Schedule marked ${newStatus}`);
      await load();
    } catch (err: any) {
      toast.error('Status change failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setChangingStatus(null); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Training Schedules</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{data?.totalResults ?? 0} total schedules</p>
        </div>
        <button onClick={() => { setSelected(null); setModal('create'); }}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          New Schedule
        </button>
      </div>

      <div className="flex gap-3 flex-wrap">
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400">
          <option value="">All Statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="ongoing">Ongoing</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Module</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Center / Instructor</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Dates</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Enrolled</th>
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
                <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-400">No training schedules found</td></tr>
              ) : data.results.map(s => (
                <tr key={s.schedule_id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">{s.module_name ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                    {s.center_name ?? '—'}
                    {s.instructor_name && <div className="text-xs text-gray-400">{s.instructor_name}</div>}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                    {s.start_date?.slice(0, 10)}{s.end_date ? ` → ${s.end_date.slice(0, 10)}` : ''}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                    {s.enrolled_count ?? 0}{s.capacity != null ? ` / ${s.capacity}` : ''}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${STATUS_STYLES[s.status]}`}>{s.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1 flex-wrap">
                      <button onClick={() => { setSelected(s); setModal('participants'); }} className="px-2.5 py-1 text-xs text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 rounded-md">Participants</button>
                      {NEXT_STATUSES[s.status].map(next => (
                        <button key={next} onClick={() => changeStatus(s, next)} disabled={changingStatus === s.schedule_id}
                          className="px-2 py-1 text-xs border border-gray-300 dark:border-gray-700 rounded-md text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 capitalize">
                          → {next}
                        </button>
                      ))}
                      <button onClick={() => { setSelected(s); setModal('edit'); }} className="px-2.5 py-1 text-xs text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10 rounded-md">Edit</button>
                      <button onClick={() => { setSelected(s); setModal('delete'); }} className="px-2.5 py-1 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-md">Delete</button>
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

      <Modal isOpen={modal === 'create'} onClose={() => setModal(null)} title="New Training Schedule" size="md">
        <ScheduleForm modules={modules} centers={centers} instructors={instructors} onSaved={load} onClose={() => setModal(null)} />
      </Modal>
      <Modal isOpen={modal === 'edit' && !!selected} onClose={() => setModal(null)} title="Edit Training Schedule" size="md">
        {selected && <ScheduleForm schedule={selected} modules={modules} centers={centers} instructors={instructors} onSaved={load} onClose={() => setModal(null)} />}
      </Modal>
      <Modal isOpen={modal === 'participants' && !!selected} onClose={() => setModal(null)} title={`Participants — ${selected?.module_name ?? ''}`} size="lg">
        {selected && <ParticipantsManager schedule={selected} onChanged={load} onClose={() => setModal(null)} />}
      </Modal>
      <Modal isOpen={modal === 'delete' && !!selected} onClose={() => setModal(null)} title="Delete Training Schedule" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Delete the <strong className="text-gray-800 dark:text-white">{selected?.module_name}</strong> schedule starting {selected?.start_date?.slice(0, 10)}? This cannot be undone.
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
