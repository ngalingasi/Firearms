import { useEffect, useState, useRef } from 'react';
import { useNavigate, useParams } from 'react-router';
import { invoicesApi, customersApi, trainingSchedulesApi, gfsCodesApi, type GfsCode } from '../../api';
import type { Invoice, InvoiceItem, TrainingSchedule } from '../../types';
import type { InvoiceLineItemInput, InvoiceParticipantInput } from '../../api/invoices';
import { FormSelect, FormTextArea, FormDateInput } from '../../components/tpfcs/FormField';
import SearchableSelect from '../../components/tpfcs/SearchableSelect';
import { toast } from '../../components/tpfcs/Toast';

const money = (n: number | undefined | null) => (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const customerName = (inv: Invoice) => inv.customer_company_name || inv.customer_full_name || `Customer #${inv.customer_id}`;

type LineDraft = InvoiceLineItemInput & { _key: number };
type ParticipantDraft = Omit<InvoiceParticipantInput, 'amount'> & { _key: number; amount: number | '' };

function LineItemRow({ line, catalogItems, gfsCodes, onChange, onRemove }: {
  line: LineDraft; catalogItems: InvoiceItem[]; gfsCodes: GfsCode[]; onChange: (l: LineDraft) => void; onRemove: () => void;
}) {
  const applyItem = (itemId: string) => {
    const item = catalogItems.find(i => i.item_id === Number(itemId));
    if (item) {
      onChange({ ...line, item_id: item.item_id, description: item.name, unit: item.unit, unit_price: item.default_rate });
    } else {
      onChange({ ...line, item_id: null });
    }
  };

  const total = (line.quantity || 0) * (line.unit_price || 0);

  return (
    <div className="grid grid-cols-12 gap-2 items-start p-2 rounded-lg bg-gray-50 dark:bg-gray-800/50">
      <div className="col-span-3">
        <select value={line.item_id ?? ''} onChange={e => applyItem(e.target.value)}
          className="w-full rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1.5 text-xs dark:bg-gray-900 dark:text-white">
          <option value="">Custom line</option>
          {catalogItems.map(i => <option key={i.item_id} value={i.item_id}>{i.name}</option>)}
        </select>
      </div>
      <div className="col-span-3">
        <input value={line.description} onChange={e => onChange({ ...line, description: e.target.value })} placeholder="Description"
          className="w-full rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1.5 text-xs dark:bg-gray-900 dark:text-white" />
      </div>
      <div className="col-span-1">
        <input value={line.unit ?? ''} onChange={e => onChange({ ...line, unit: e.target.value })} placeholder="Unit"
          className="w-full rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1.5 text-xs dark:bg-gray-900 dark:text-white" />
      </div>
      <div className="col-span-1">
        <input type="number" value={line.quantity} onChange={e => onChange({ ...line, quantity: Number(e.target.value) })} placeholder="Qty"
          className="w-full rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1.5 text-xs dark:bg-gray-900 dark:text-white" />
      </div>
      <div className="col-span-2">
        <input type="number" value={line.unit_price} onChange={e => onChange({ ...line, unit_price: Number(e.target.value) })} placeholder="Unit Price"
          className="w-full rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1.5 text-xs dark:bg-gray-900 dark:text-white" />
      </div>
      <div className="col-span-1 text-xs text-gray-600 dark:text-gray-400 pt-1.5 text-right">{money(total)}</div>
      <div className="col-span-1 text-right">
        <button type="button" onClick={onRemove} className="text-red-500 hover:text-red-600 text-xs">✕</button>
      </div>
      {!line.item_id && (
        <div className="col-span-12">
          <select value={line.gfs_code ?? ''} onChange={e => onChange({ ...line, gfs_code: e.target.value || null })}
            title="GFS code — needed to send this invoice to GePG"
            className="w-64 rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1 text-[11px] font-mono dark:bg-gray-900 dark:text-white">
            <option value="">GFS code (needed to send this invoice to GePG)</option>
            {gfsCodes.map(g => <option key={g.code} value={g.code}>{g.code} — {g.description}</option>)}
          </select>
        </div>
      )}
    </div>
  );
}

export default function InvoiceFormPage() {
  const navigate = useNavigate();
  const { invoiceId } = useParams<{ invoiceId: string }>();
  const isEdit = !!invoiceId;

  const [invoice, setInvoice] = useState<Invoice | undefined>(undefined);
  const [catalogItems, setCatalogItems] = useState<InvoiceItem[]>([]);
  const [gfsCodes, setGfsCodes] = useState<GfsCode[]>([]);
  const [schedules, setSchedules] = useState<TrainingSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);

  const [customerId, setCustomerId] = useState<number | null>(null);
  const [scheduleId, setScheduleId] = useState('');
  const [issuedDate, setIssuedDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [whtEnabled, setWhtEnabled] = useState(true);
  const [whtRate, setWhtRate] = useState('0');
  const [vatEnabled, setVatEnabled] = useState(true);
  const [vatRate, setVatRate] = useState('18');
  const [payOption, setPayOption] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [minPayAmount, setMinPayAmount] = useState('');
  const keyRef = useRef(0);
  const [lines, setLines] = useState<LineDraft[]>([{ _key: 0, item_id: null, description: '', unit: 'session', quantity: 1, unit_price: 0 }]);
  const [customerType, setCustomerType] = useState<'individual' | 'company' | null>(null);
  const customerTypes = useRef<Map<number, 'individual' | 'company'>>(new Map());
  const [participants, setParticipants] = useState<ParticipantDraft[]>([]);
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      invoicesApi.listItems({ status: 'active' }),
      trainingSchedulesApi.list({ limit: 100 }),
      gfsCodesApi.list({ status: 'active' }),
    ]).then(([itemsRes, schedulesRes, gfsRes]) => {
      setCatalogItems(itemsRes.data);
      setSchedules(schedulesRes.data.results);
      setGfsCodes(gfsRes.data);
    }).catch((err: any) => toast.error('Failed to load lookups', err?.response?.data?.message ?? 'Please try again'));
  }, []);

  useEffect(() => {
    if (!isEdit) { setLoading(false); return; }
    invoicesApi.get(Number(invoiceId)).then(res => {
      const inv = res.data;
      if (inv.status !== 'invoiced') { setLocked(true); setLoading(false); return; }
      setInvoice(inv);
      setCustomerId(inv.customer_id);
      setCustomerType(inv.customer_type ?? null);
      setParticipants((inv.participants ?? []).map(pt => ({
        _key: keyRef.current++, full_name: pt.full_name, mobile: pt.mobile, amount: Number(pt.amount), attendee_id: pt.attendee_id ?? null,
      })));
      setScheduleId(inv.schedule_id ? String(inv.schedule_id) : '');
      setIssuedDate(inv.issued_date?.slice(0, 10) ?? '');
      setDueDate(inv.due_date?.slice(0, 10) ?? '');
      setNotes(inv.notes ?? '');
      setWhtEnabled(!!inv.wht_enabled);
      setWhtRate(String(inv.withholding_tax_rate));
      setVatEnabled(!!inv.vat_enabled);
      setVatRate(String(inv.vat_rate));
      setPayOption(inv.pay_option ?? 1);
      setMinPayAmount(inv.min_pay_amount != null ? String(inv.min_pay_amount) : '');
      setLines(
        inv.line_items?.length
          ? inv.line_items.map(l => ({ _key: keyRef.current++, item_id: l.item_id, schedule_id: l.schedule_id, description: l.description, unit: l.unit, quantity: l.quantity, unit_price: l.unit_price, gfs_code: l.gfs_code }))
          : [{ _key: keyRef.current++, item_id: null, description: '', unit: 'session', quantity: 1, unit_price: 0 }]
      );
      setLoading(false);
    }).catch((err: any) => {
      toast.error('Failed to load invoice', err?.response?.data?.message ?? 'Please try again');
      setLoading(false);
    });
  }, [isEdit, invoiceId]);

  const searchCustomers = async (query: string) => {
    const res = await customersApi.list({ search: query || undefined, limit: 10, status: 'active' });
    return res.data.results.map(c => {
      customerTypes.current.set(c.customer_id, c.customer_type);
      return {
      id: c.customer_id,
      label: c.customer_type === 'company' ? (c.company_name || '—') : (c.full_name || '—'),
      sublabel: c.contact_phone || c.contact_email || undefined,
    }; });
  };

  const onCustomerChange = (id: number | null) => {
    const type = id ? (customerTypes.current.get(id) ?? null) : null;
    if (participants.length && type !== 'company') {
      toast.info('Participants cleared', 'Participants are only available for company customers');
      setParticipants([]);
    } else if (id !== customerId) {
      setParticipants([]); // a different company — previous names no longer apply
    }
    setCustomerId(id);
    setCustomerType(type);
  };

  const addParticipant = () => setParticipants(ps => [...ps, { _key: keyRef.current++, full_name: '', mobile: '', amount: '' }]);
  const updateParticipant = (key: number, patch: Partial<ParticipantDraft>) =>
    setParticipants(ps => ps.map(p => p._key === key ? { ...p, ...patch } : p));
  const removeParticipant = (key: number) => setParticipants(ps => ps.filter(p => p._key !== key));

  // Pull the named attendees of THIS company's enrollment(s) in the selected schedule.
  const importFromSchedule = async () => {
    if (!scheduleId || !customerId) return;
    setImporting(true);
    try {
      const enrolled = (await trainingSchedulesApi.listParticipants(Number(scheduleId)))
        .data.filter(p => p.customer_id === customerId);
      if (!enrolled.length) { toast.error('Nothing to import', 'This company is not enrolled in the selected schedule'); return; }
      const attendees = (await Promise.all(enrolled.map(p => trainingSchedulesApi.listAttendees(p.participant_id)))).flatMap(r => r.data);
      const existing = new Set(participants.map(p => p.attendee_id).filter(Boolean));
      const fresh = attendees.filter(a => !existing.has(a.attendee_id));
      if (!fresh.length) { toast.error('Nothing to import', 'No new attendees found for this company'); return; }
      setParticipants(ps => [...ps, ...fresh.map(a => ({
        _key: keyRef.current++, full_name: a.full_name, mobile: a.mobile ?? '', amount: '' as const, attendee_id: a.attendee_id,
      }))]);
      toast.success(`Imported ${fresh.length} attendee(s)`, 'Mobile is required — fill any missing numbers and set amounts');
    } catch (err: any) {
      toast.error('Import failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setImporting(false); }
  };

  const addLine = () => setLines(ls => [...ls, { _key: keyRef.current++, item_id: null, description: '', unit: 'session', quantity: 1, unit_price: 0 }]);
  const updateLine = (key: number, updated: LineDraft) => setLines(ls => ls.map(l => l._key === key ? updated : l));
  const removeLine = (key: number) => setLines(ls => ls.length > 1 ? ls.filter(l => l._key !== key) : ls);

  const isCompany = customerType === 'company';
  const participantsTotal = isCompany ? participants.reduce((s, p) => s + (Number(p.amount) || 0), 0) : 0;
  const subtotal = lines.reduce((s, l) => s + (l.quantity || 0) * (l.unit_price || 0), 0) + participantsTotal;
  const vatAmount = vatEnabled ? subtotal * (Number(vatRate) / 100) : 0;
  const whtAmount = whtEnabled ? subtotal * (Number(whtRate) / 100) : 0;
  const total = subtotal + vatAmount - whtAmount;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) { setError('Customer is required'); return; }
    if (!issuedDate) { setError('Issued date is required'); return; }
    const validLines = lines.filter(l => l.description.trim() && l.quantity > 0);
    const activeParticipants = isCompany ? participants : [];
    if (!validLines.length && !activeParticipants.length) { setError('At least one line item or participant is required'); return; }
    for (const [i, p] of activeParticipants.entries()) {
      if (!p.full_name.trim() || !p.mobile.trim() || p.amount === '' || Number(p.amount) < 0) {
        setError(`Participant ${i + 1}: full name, mobile and amount are required`); return;
      }
    }
    if (validLines.length > 1 && [2, 5].includes(payOption)) {
      setError('Partial and Limited payment need a one-line invoice (GePG refuses them otherwise). Pick Full, Exact or Any amount, or reduce to one line.');
      return;
    }

    setSaving(true); setError('');
    try {
      const payload = {
        customer_id: customerId,
        schedule_id: scheduleId ? Number(scheduleId) : null,
        issued_date: issuedDate,
        due_date: dueDate || null,
        wht_enabled: whtEnabled,
        withholding_tax_rate: Number(whtRate) || 0,
        vat_enabled: vatEnabled,
        vat_rate: Number(vatRate) || 0,
        pay_option: payOption,
        min_pay_amount: [2, 4, 5].includes(payOption) && minPayAmount ? Number(minPayAmount) : null,
        notes: notes || null,
        line_items: validLines.map(({ _key, ...rest }) => rest),
        participants: activeParticipants.map(({ _key, amount, ...rest }, idx) => ({ ...rest, amount: Number(amount), sort_order: idx })),
      };
      const res = isEdit
        ? await invoicesApi.update(Number(invoiceId), payload)
        : await invoicesApi.create(payload);
      toast.success(isEdit ? 'Invoice updated' : 'Invoice created');
      navigate(`/invoices/${res.data.invoice_id}`);
    } catch (err: any) {
      const m = err?.response?.data?.message ?? 'Failed to save invoice';
      toast.error('Save failed', m);
      setError(m);
    } finally { setSaving(false); }
  };

  if (loading) return <div className="h-60 flex items-center justify-center text-gray-400 text-sm">Loading...</div>;

  if (locked) {
    return (
      <div className="max-w-2xl mx-auto text-center py-20">
        <p className="text-gray-500 dark:text-gray-400 mb-4">This invoice is no longer editable — only invoices still in "invoiced" status can be edited.</p>
        <button onClick={() => navigate(-1)} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">← Go Back</button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Back
        </button>
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">{isEdit ? `Edit Invoice ${invoice?.invoice_number ?? ''}` : 'New Invoice'}</h1>
      </div>

      <form onSubmit={save} className="space-y-5">
        {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">{error}</p>}

        <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 space-y-4">
          <SearchableSelect
            label="Customer" required
            placeholder="Search customers by name, phone, email..."
            value={customerId}
            initialLabel={invoice ? customerName(invoice) : null}
            onChange={(id) => onCustomerChange(id)}
            search={searchCustomers}
          />
          <div className="grid grid-cols-3 gap-3">
            <FormSelect label="Training Schedule (optional)" value={scheduleId} onChange={e => setScheduleId(e.target.value)}>
              <option value="">— None —</option>
              {schedules.map(s => <option key={s.schedule_id} value={s.schedule_id}>{s.module_name} — {s.start_date?.slice(0, 10)}</option>)}
            </FormSelect>
            <FormDateInput id="invoice-issued-date" label="Issued Date" required value={issuedDate} onChange={setIssuedDate} />
            <FormDateInput id="invoice-due-date" label="Due Date" value={dueDate} onChange={setDueDate} />
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5">
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Line Items</label>
          <div className="space-y-2">
            {lines.map(l => (
              <LineItemRow key={l._key} line={l} catalogItems={catalogItems} gfsCodes={gfsCodes} onChange={u => updateLine(l._key, u)} onRemove={() => removeLine(l._key)} />
            ))}
          </div>
          <button type="button" onClick={addLine} className="mt-2 text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline">+ Add Line</button>
        </div>

        {isCompany && (
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5">
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">Participants (optional)</label>
              <button type="button" onClick={importFromSchedule} disabled={!scheduleId || importing}
                title={scheduleId ? 'Import this company\'s attendees from the selected schedule' : 'Select a training schedule first'}
                className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline disabled:opacity-40 disabled:no-underline">
                {importing ? 'Importing...' : 'Import from schedule'}
              </button>
            </div>
            <p className="text-xs text-gray-400 mb-2">Named people being billed for. Their amounts are added on top of the line items above.</p>
            <div className="space-y-2">
              {participants.map(p => (
                <div key={p._key} className="grid grid-cols-12 gap-2 items-start p-2 rounded-lg bg-gray-50 dark:bg-gray-800/50">
                  <input value={p.full_name} onChange={e => updateParticipant(p._key, { full_name: e.target.value })} placeholder="Full name"
                    className="col-span-5 rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1.5 text-xs dark:bg-gray-900 dark:text-white" />
                  <input value={p.mobile} onChange={e => updateParticipant(p._key, { mobile: e.target.value })} placeholder="Mobile number"
                    className="col-span-3 rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1.5 text-xs dark:bg-gray-900 dark:text-white" />
                  <input type="number" min="0" value={p.amount} onChange={e => updateParticipant(p._key, { amount: e.target.value === '' ? '' : Number(e.target.value) })} placeholder="Amount"
                    className="col-span-3 rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1.5 text-xs dark:bg-gray-900 dark:text-white" />
                  <div className="col-span-1 text-right pt-1.5">
                    <button type="button" onClick={() => removeParticipant(p._key)} className="text-red-500 hover:text-red-600 text-xs">✕</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between mt-2">
              <button type="button" onClick={addParticipant} className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline">+ Add Participant</button>
              {participants.length > 0 && <span className="text-xs text-gray-500">Participants total: {money(participantsTotal)}</span>}
            </div>
          </div>
        )}

        <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5">
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-3">Taxes</label>
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <input type="checkbox" checked={whtEnabled} onChange={e => setWhtEnabled(e.target.checked)} className="rounded" />
                Apply Withholding Tax (WHT)
              </label>
              {whtEnabled && (
                <div className="flex items-center gap-2 pl-6">
                  <input type="number" step="0.01" value={whtRate} onChange={e => setWhtRate(e.target.value)}
                    className="w-24 rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1.5 text-sm dark:bg-gray-900 dark:text-white" />
                  <span className="text-sm text-gray-500">%</span>
                </div>
              )}
            </div>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <input type="checkbox" checked={vatEnabled} onChange={e => setVatEnabled(e.target.checked)} className="rounded" />
                Apply VAT
              </label>
              {vatEnabled && (
                <div className="flex items-center gap-2 pl-6">
                  <input type="number" step="0.01" value={vatRate} onChange={e => setVatRate(e.target.value)}
                    className="w-24 rounded-md border border-gray-300 dark:border-gray-700 px-2 py-1.5 text-sm dark:bg-gray-900 dark:text-white" />
                  <span className="text-sm text-gray-500">%</span>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
            <FormSelect label="GePG Payment Option" value={payOption} onChange={e => setPayOption(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}>
              <option value={1}>Full — paid in one go</option>
              <option value={3}>Exact amount only</option>
              <option value={2}>Partial / instalments (single line only)</option>
              <option value={4}>Any amount</option>
              <option value={5}>Limited (single line only)</option>
            </FormSelect>
            {[2, 4, 5].includes(payOption) && (
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Smallest instalment allowed</label>
                <input type="number" step="0.01" value={minPayAmount} onChange={e => setMinPayAmount(e.target.value)} placeholder="e.g. 10000"
                  className="w-full rounded-md border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white" />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
            <FormTextArea label="Notes" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Bank details, payment instructions..." />
            <div className="rounded-lg bg-gray-50 dark:bg-gray-800/50 p-3 text-sm space-y-1 h-fit">
              <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>Subtotal</span><span>{money(subtotal)}</span></div>
              {vatEnabled && <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>+ VAT ({vatRate}%)</span><span>{money(vatAmount)}</span></div>}
              {whtEnabled && <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>− WHT ({whtRate}%)</span><span>-{money(whtAmount)}</span></div>}
              <div className="flex justify-between font-semibold text-gray-800 dark:text-white border-t border-gray-200 dark:border-gray-700 pt-1"><span>Total</span><span>{money(total)}</span></div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={() => navigate(-1)} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
          <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
            {saving ? 'Saving...' : isEdit ? 'Update Invoice' : 'Create Invoice'}
          </button>
        </div>
      </form>
    </div>
  );
}
