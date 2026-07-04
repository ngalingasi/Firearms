import { useEffect, useState, useCallback } from 'react';
import { trainingSchedulesApi, trainingResultsApi } from '../../api';
import type { TrainingSchedule, TrainingParticipant, ParticipantAttendee, TrainingResult } from '../../types';
import Modal from '../../components/tpfcs/Modal';
import { FormInput, FormSelect, FormTextArea } from '../../components/tpfcs/FormField';
import { toast } from '../../components/tpfcs/Toast';
import { useAuth } from '../../store/authStore';

const CERT_STYLES: Record<TrainingResult['certificate_status'], string> = {
  not_issued: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
  issued:     'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400',
  revoked:    'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400',
};

// A "trainee" being assessed: either the participant directly (individual
// customer, attendee === null) or one named attendee under a company
// enrollment. One row per trainee, not one row per enrollment — a company
// that sent 5 people produces 5 rows, each independently gradeable.
type Row = {
  participant: TrainingParticipant;
  attendee: ParticipantAttendee | null;
  result: TrainingResult | null;
};

const traineeName = (row: Row) =>
  row.attendee?.full_name ?? row.participant.customer_full_name ?? `Customer #${row.participant.customer_id}`;

// ── Record / edit result form ───────────────────────────────────────────────
function ResultForm({ row, schedule, onSaved, onClose }: {
  row: Row; schedule: TrainingSchedule; onSaved: () => void; onClose: () => void;
}) {
  const { participant, attendee, result } = row;
  const isEdit = !!result;
  const [form, setForm] = useState({
    score:              result?.score != null ? String(result.score) : '',
    grade:              result?.grade ?? '',
    pass_status:        result?.pass_status ?? '',
    instructor_remarks: result?.instructor_remarks ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setError('');
    try {
      const payload = {
        score:              form.score ? Number(form.score) : null,
        grade:              form.grade || null,
        pass_status:        (form.pass_status || null) as 'pass' | 'fail' | null,
        instructor_remarks: form.instructor_remarks || null,
      };
      if (isEdit) {
        await trainingResultsApi.update(result!.result_id, payload);
      } else {
        await trainingResultsApi.record({
          ...payload,
          participant_id: participant.participant_id,
          attendee_id:    attendee?.attendee_id ?? null,
          schedule_id:    schedule.schedule_id,
          module_id:      schedule.module_id,
        });
      }
      toast.success(isEdit ? 'Result updated' : 'Result recorded');
      onSaved(); onClose();
    } catch (err: any) {
      const m = err?.response?.data?.message ?? 'Failed to save result';
      toast.error('Save failed', m);
      setError(m);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">{error}</p>}
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Recording result for <strong className="text-gray-800 dark:text-white">{traineeName(row)}</strong>
        {attendee && participant.customer_company_name && (
          <span className="text-gray-400"> ({participant.customer_company_name})</span>
        )}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <FormInput label="Score" type="number" value={form.score} onChange={e => set('score', e.target.value)} placeholder="e.g. 85" />
        <FormInput label="Grade" value={form.grade} onChange={e => set('grade', e.target.value)} placeholder="e.g. A" />
      </div>
      <FormSelect label="Pass / Fail" value={form.pass_status} onChange={e => set('pass_status', e.target.value)}>
        <option value="">— Not yet determined —</option>
        <option value="pass">Pass</option>
        <option value="fail">Fail</option>
      </FormSelect>
      <FormTextArea label="Instructor Remarks" value={form.instructor_remarks} onChange={e => set('instructor_remarks', e.target.value)} placeholder="Optional" />
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
        <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          {saving ? 'Saving...' : isEdit ? 'Update Result' : 'Record Result'}
        </button>
      </div>
    </form>
  );
}

// ── Issue certificate form ──────────────────────────────────────────────────
function IssueCertificateForm({ result, onSaved, onClose }: {
  result: TrainingResult; onSaved: () => void; onClose: () => void;
}) {
  const [certNumber, setCertNumber] = useState('');
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certNumber.trim()) { setError('Certificate number is required'); return; }
    setSaving(true); setError('');
    try {
      await trainingResultsApi.issueCertificate(result.result_id, certNumber);
      toast.success('Certificate issued');
      onSaved(); onClose();
    } catch (err: any) {
      const m = err?.response?.data?.message ?? 'Failed to issue certificate';
      toast.error('Failed', m);
      setError(m);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">{error}</p>}
      <FormInput label="Certificate Number" required value={certNumber} onChange={e => setCertNumber(e.target.value)} placeholder="e.g. CERT-2026-00123" />
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
        <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          {saving ? 'Issuing...' : 'Issue Certificate'}
        </button>
      </div>
    </form>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function TrainingResultsPage() {
  const { isSuperAdmin, user } = useAuth();
  // manageTrainingResults / issueCertificates rights are identical:
  // training_system_admin + instructor only (see backend/config/roles.js)
  const canManage = isSuperAdmin || user?.role === 'instructor';

  const [schedules,     setSchedules]     = useState<TrainingSchedule[]>([]);
  const [scheduleId,    setScheduleId]    = useState('');
  const [rows,          setRows]          = useState<Row[]>([]);
  const [loading,       setLoading]       = useState(false);
  const [modal,         setModal]         = useState<'result' | 'certificate' | 'revoke' | null>(null);
  const [selectedRow,   setSelectedRow]   = useState<Row | null>(null);
  const [busy,          setBusy]          = useState(false);

  const selectedSchedule = schedules.find(s => String(s.schedule_id) === scheduleId) ?? null;

  useEffect(() => {
    trainingSchedulesApi.list({ limit: 100 })
      .then(res => setSchedules(res.data.results))
      .catch((err: any) => toast.error('Failed to load schedules', err?.response?.data?.message ?? 'Please try again'));
  }, []);

  const load = useCallback(async () => {
    if (!scheduleId) { setRows([]); return; }
    setLoading(true);
    try {
      const [participantsRes, resultsRes] = await Promise.all([
        trainingSchedulesApi.listParticipants(Number(scheduleId)),
        trainingResultsApi.list({ schedule_id: Number(scheduleId), limit: 200 }),
      ]);
      const participants = participantsRes.data;

      // Company enrollments expand into one row per attendee; individuals
      // stay as a single row keyed by participant_id (attendee_id null).
      const companyParticipants = participants.filter(p => p.customer_type === 'company');
      const attendeesByParticipant = new Map<number, ParticipantAttendee[]>();
      if (companyParticipants.length) {
        const attendeeLists = await Promise.all(
          companyParticipants.map(p => trainingSchedulesApi.listAttendees(p.participant_id))
        );
        companyParticipants.forEach((p, i) => attendeesByParticipant.set(p.participant_id, attendeeLists[i].data));
      }

      const resultsByAttendee = new Map(resultsRes.data.results.filter(r => r.attendee_id).map(r => [r.attendee_id as number, r]));
      const resultsByParticipantOnly = new Map(resultsRes.data.results.filter(r => !r.attendee_id).map(r => [r.participant_id, r]));

      const nextRows: Row[] = [];
      for (const p of participants) {
        if (p.customer_type === 'company') {
          const attendees = attendeesByParticipant.get(p.participant_id) ?? [];
          for (const a of attendees) {
            nextRows.push({ participant: p, attendee: a, result: resultsByAttendee.get(a.attendee_id) ?? null });
          }
        } else {
          nextRows.push({ participant: p, attendee: null, result: resultsByParticipantOnly.get(p.participant_id) ?? null });
        }
      }
      setRows(nextRows);
    } catch (err: any) {
      toast.error('Failed to load results', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [scheduleId]);

  useEffect(() => { load(); }, [load]);

  const revokeCertificate = async () => {
    if (!selectedRow?.result) return;
    setBusy(true);
    try {
      await trainingResultsApi.revokeCertificate(selectedRow.result.result_id);
      toast.success('Certificate revoked');
      await load(); setModal(null);
    } catch (err: any) {
      toast.error('Failed to revoke', err?.response?.data?.message ?? 'Please try again');
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Training Results</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Record assessments and issue certificates per training schedule. Company enrollments are graded per attendee.</p>
      </div>

      <div className="max-w-md">
        <FormSelect label="Training Schedule" value={scheduleId} onChange={e => setScheduleId(e.target.value)}>
          <option value="">— Select a schedule —</option>
          {schedules.map(s => (
            <option key={s.schedule_id} value={s.schedule_id}>
              {s.module_name} — {s.start_date?.slice(0, 10)} ({s.status})
            </option>
          ))}
        </FormSelect>
      </div>

      {!scheduleId ? (
        <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-16 text-center text-gray-400">
          Select a training schedule above to view and record results
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                  <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Trainee</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Score / Grade</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Pass / Fail</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Certificate</th>
                  {canManage && <th className="px-4 py-3 text-right font-medium text-gray-600 dark:text-gray-400">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      {Array.from({ length: canManage ? 5 : 4 }).map((_, j) => (
                        <td key={j} className="px-4 py-3"><div className="h-4 bg-gray-100 dark:bg-gray-800 rounded w-24" /></td>
                      ))}
                    </tr>
                  ))
                ) : rows.length === 0 ? (
                  <tr><td colSpan={canManage ? 5 : 4} className="px-4 py-12 text-center text-gray-400">No trainees to grade for this schedule yet</td></tr>
                ) : rows.map(row => (
                  <tr key={row.attendee ? `a${row.attendee.attendee_id}` : `p${row.participant.participant_id}`} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">
                      {traineeName(row)}
                      {row.attendee && (
                        <div className="text-xs font-normal text-gray-400">
                          {row.participant.customer_company_name}{row.attendee.mobile && ` — ${row.attendee.mobile}`}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                      {row.result?.score ?? '—'}{row.result?.grade ? ` / ${row.result.grade}` : ''}
                    </td>
                    <td className="px-4 py-3">
                      {row.result?.pass_status ? (
                        <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${row.result.pass_status === 'pass' ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400'}`}>
                          {row.result.pass_status}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {row.result ? (
                        <div>
                          <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${CERT_STYLES[row.result.certificate_status]}`}>
                            {row.result.certificate_status.replace('_', ' ')}
                          </span>
                          {row.result.certificate_number && <div className="text-xs text-gray-400 mt-0.5 font-mono">{row.result.certificate_number}</div>}
                        </div>
                      ) : '—'}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1 flex-wrap">
                          <button onClick={() => { setSelectedRow(row); setModal('result'); }}
                            className="px-2.5 py-1 text-xs text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10 rounded-md">
                            {row.result ? 'Edit Result' : 'Record Result'}
                          </button>
                          {row.result?.pass_status === 'pass' && row.result.certificate_status !== 'issued' && (
                            <button onClick={() => { setSelectedRow(row); setModal('certificate'); }}
                              className="px-2.5 py-1 text-xs text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-500/10 rounded-md">
                              Issue Certificate
                            </button>
                          )}
                          {row.result?.certificate_status === 'issued' && (
                            <button onClick={() => { setSelectedRow(row); setModal('revoke'); }}
                              className="px-2.5 py-1 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-md">
                              Revoke Certificate
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal isOpen={modal === 'result' && !!selectedRow && !!selectedSchedule} onClose={() => setModal(null)} title="Training Result" size="md">
        {selectedRow && selectedSchedule && (
          <ResultForm row={selectedRow} schedule={selectedSchedule} onSaved={load} onClose={() => setModal(null)} />
        )}
      </Modal>
      <Modal isOpen={modal === 'certificate' && !!selectedRow?.result} onClose={() => setModal(null)} title="Issue Certificate" size="sm">
        {selectedRow?.result && <IssueCertificateForm result={selectedRow.result} onSaved={load} onClose={() => setModal(null)} />}
      </Modal>
      <Modal isOpen={modal === 'revoke' && !!selectedRow?.result} onClose={() => setModal(null)} title="Revoke Certificate" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Revoke certificate <strong className="text-gray-800 dark:text-white font-mono">{selectedRow?.result?.certificate_number}</strong>?
          </p>
          <div className="flex justify-end gap-3">
            <button onClick={() => setModal(null)} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600">Cancel</button>
            <button onClick={revokeCertificate} disabled={busy} className="px-4 py-2 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50">
              {busy ? 'Revoking...' : 'Revoke'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
