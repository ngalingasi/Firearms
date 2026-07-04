import { useEffect, useState, useCallback, useRef } from 'react';
import { invoicesApi, customersApi, trainingSchedulesApi } from '../../api';
import type { Invoice, InvoiceItem, TrainingSchedule, OperatorConfig } from '../../types';
import type { InvoiceListResponse, InvoiceLineItemInput } from '../../api/invoices';
import Modal from '../../components/tpfcs/Modal';
import { FormInput, FormSelect, FormTextArea, FormDateInput } from '../../components/tpfcs/FormField';
import SearchableSelect from '../../components/tpfcs/SearchableSelect';
import { toast } from '../../components/tpfcs/Toast';
import { useAuth } from '../../store/authStore';

const STATUS_STYLES: Record<Invoice['status'], string> = {
  invoiced:  'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400',
  approved:  'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400',
  paid:      'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400',
};

const money = (n: number | undefined | null) => (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const customerName = (inv: Invoice) => inv.customer_company_name || inv.customer_full_name || `Customer #${inv.customer_id}`;

// ── Operator settings modal ─────────────────────────────────────────────────
function OperatorSettingsForm({ onClose }: { onClose: () => void }) {
  const [config, setConfig] = useState<OperatorConfig | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    invoicesApi.getOperatorConfig()
      .then(res => setConfig(res.data))
      .catch((err: any) => toast.error('Failed to load settings', err?.response?.data?.message ?? 'Please try again'));
  }, []);

  const set = (k: keyof OperatorConfig, v: string) => setConfig(c => c ? { ...c, [k]: v } : c);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    try {
      await invoicesApi.updateOperatorConfig(config);
      toast.success('Settings saved');
      onClose();
    } catch (err: any) {
      toast.error('Save failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setSaving(false); }
  };

  if (!config) return <div className="h-40 flex items-center justify-center text-gray-400 text-sm">Loading...</div>;

  return (
    <form onSubmit={save} className="space-y-4">
      <FormInput label="Operator / Company Name" value={config.name} onChange={e => set('name', e.target.value)} />
      <FormTextArea label="Address" value={config.address} onChange={e => set('address', e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <FormInput label="Phone" value={config.phone} onChange={e => set('phone', e.target.value)} />
        <FormInput label="Email" type="email" value={config.email} onChange={e => set('email', e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormInput label="TIN" value={config.tin} onChange={e => set('tin', e.target.value)} />
        <FormInput label="VRN" value={config.vrn} onChange={e => set('vrn', e.target.value)} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <FormInput label="Bank Name" value={config.bank_name} onChange={e => set('bank_name', e.target.value)} />
        <FormInput label="Bank Account" value={config.bank_account} onChange={e => set('bank_account', e.target.value)} />
        <FormInput label="Bank Branch" value={config.bank_branch} onChange={e => set('bank_branch', e.target.value)} />
      </div>
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400">Cancel</button>
        <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </form>
  );
}

// ── Invoice items catalog manager ───────────────────────────────────────────
function ItemsCatalogManager({ items, onChanged, onClose }: { items: InvoiceItem[]; onChanged: () => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [rate, setRate] = useState('');
  const [unit, setUnit] = useState('session');
  const [saving, setSaving] = useState(false);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await invoicesApi.createItem({ name, default_rate: rate ? Number(rate) : 0, unit });
      setName(''); setRate(''); setUnit('session');
      toast.success('Item added');
      onChanged();
    } catch (err: any) {
      toast.error('Failed to add', err?.response?.data?.message ?? 'Please try again');
    } finally { setSaving(false); }
  };

  const toggleStatus = async (item: InvoiceItem) => {
    try {
      await invoicesApi.updateItem(item.item_id, { status: item.status === 'active' ? 'inactive' : 'active' });
      onChanged();
    } catch (err: any) {
      toast.error('Failed to update', err?.response?.data?.message ?? 'Please try again');
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="grid grid-cols-4 gap-2 items-end">
        <div className="col-span-2">
          <FormInput label="Item Name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Handgun Training Fee" />
        </div>
        <FormInput label="Default Rate" type="number" value={rate} onChange={e => setRate(e.target.value)} placeholder="0.00" />
        <FormInput label="Unit" value={unit} onChange={e => setUnit(e.target.value)} placeholder="session" />
        <div className="col-span-4 flex justify-end">
          <button type="submit" disabled={saving || !name.trim()} className="px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
            Add Item
          </button>
        </div>
      </form>

      <div className="divide-y divide-gray-100 dark:divide-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg max-h-72 overflow-y-auto">
        {items.length === 0 ? (
          <p className="px-4 py-6 text-sm text-gray-400 text-center">No catalog items yet</p>
        ) : items.map(item => (
          <div key={item.item_id} className="flex items-center justify-between px-4 py-2.5">
            <div>
              <p className="text-sm font-medium text-gray-800 dark:text-white">{item.name}</p>
              <p className="text-xs text-gray-400">{money(item.default_rate)} / {item.unit}</p>
            </div>
            <button onClick={() => toggleStatus(item)}
              className={`px-2 py-0.5 text-xs font-medium rounded-full ${item.status === 'active' ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400'}`}>
              {item.status}
            </button>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <button onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400">Done</button>
      </div>
    </div>
  );
}

// ── Line item row editor (used inside the invoice form) ─────────────────────
type LineDraft = InvoiceLineItemInput & { _key: number };

function LineItemRow({ line, catalogItems, onChange, onRemove }: {
  line: LineDraft; catalogItems: InvoiceItem[]; onChange: (l: LineDraft) => void; onRemove: () => void;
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
    </div>
  );
}

// ── Create / edit invoice form ──────────────────────────────────────────────
function InvoiceForm({ invoice, catalogItems, schedules, onSaved, onClose }: {
  invoice?: Invoice; catalogItems: InvoiceItem[]; schedules: TrainingSchedule[];
  onSaved: () => void; onClose: () => void;
}) {
  const isEdit = !!invoice;
  const [customerId, setCustomerId] = useState<number | null>(invoice?.customer_id ?? null);
  const [scheduleId, setScheduleId] = useState(invoice?.schedule_id ? String(invoice.schedule_id) : '');
  const [issuedDate, setIssuedDate] = useState(invoice?.issued_date?.slice(0, 10) ?? new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(invoice?.due_date?.slice(0, 10) ?? '');
  const [whtRate, setWhtRate] = useState(invoice ? String(invoice.withholding_tax_rate) : '0');
  const [notes, setNotes] = useState(invoice?.notes ?? '');
  const keyRef = useRef(0);
  const [lines, setLines] = useState<LineDraft[]>(() =>
    invoice?.line_items?.length
      ? invoice.line_items.map(l => ({ _key: keyRef.current++, item_id: l.item_id, schedule_id: l.schedule_id, description: l.description, unit: l.unit, quantity: l.quantity, unit_price: l.unit_price }))
      : [{ _key: keyRef.current++, item_id: null, description: '', unit: 'session', quantity: 1, unit_price: 0 }]
  );
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const searchCustomers = async (query: string) => {
    const res = await customersApi.list({ search: query || undefined, limit: 10, status: 'active' });
    return res.data.results.map(c => ({
      id: c.customer_id,
      label: c.customer_type === 'company' ? (c.company_name || '—') : (c.full_name || '—'),
      sublabel: c.contact_phone || c.contact_email || undefined,
    }));
  };

  const addLine = () => setLines(ls => [...ls, { _key: keyRef.current++, item_id: null, description: '', unit: 'session', quantity: 1, unit_price: 0 }]);
  const updateLine = (key: number, updated: LineDraft) => setLines(ls => ls.map(l => l._key === key ? updated : l));
  const removeLine = (key: number) => setLines(ls => ls.length > 1 ? ls.filter(l => l._key !== key) : ls);

  const subtotal = lines.reduce((s, l) => s + (l.quantity || 0) * (l.unit_price || 0), 0);
  const whtAmount = subtotal * (Number(whtRate) / 100);
  const total = subtotal - whtAmount;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) { setError('Customer is required'); return; }
    if (!issuedDate)  { setError('Issued date is required'); return; }
    const validLines = lines.filter(l => l.description.trim() && l.quantity > 0);
    if (!validLines.length) { setError('At least one valid line item is required'); return; }

    setSaving(true); setError('');
    try {
      const payload = {
        customer_id: customerId,
        schedule_id: scheduleId ? Number(scheduleId) : null,
        issued_date: issuedDate,
        due_date: dueDate || null,
        withholding_tax_rate: Number(whtRate) || 0,
        notes: notes || null,
        line_items: validLines.map(({ _key, ...rest }) => rest),
      };
      if (isEdit) await invoicesApi.update(invoice!.invoice_id, payload);
      else        await invoicesApi.create(payload);
      toast.success(isEdit ? 'Invoice updated' : 'Invoice created');
      onSaved(); onClose();
    } catch (err: any) {
      const m = err?.response?.data?.message ?? 'Failed to save invoice';
      toast.error('Save failed', m);
      setError(m);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">{error}</p>}

      <SearchableSelect
        label="Customer" required
        placeholder="Search customers by name, phone, email..."
        value={customerId}
        initialLabel={invoice ? customerName(invoice) : null}
        onChange={(id) => setCustomerId(id)}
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

      <div>
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Line Items</label>
        <div className="space-y-2">
          {lines.map(l => (
            <LineItemRow key={l._key} line={l} catalogItems={catalogItems} onChange={u => updateLine(l._key, u)} onRemove={() => removeLine(l._key)} />
          ))}
        </div>
        <button type="button" onClick={addLine} className="mt-2 text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline">+ Add Line</button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <FormTextArea label="Notes" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Bank details, payment instructions..." />
        <div className="space-y-2">
          <FormInput label="Withholding Tax Rate (%)" type="number" value={whtRate} onChange={e => setWhtRate(e.target.value)} />
          <div className="rounded-lg bg-gray-50 dark:bg-gray-800/50 p-3 text-sm space-y-1">
            <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>WHT</span><span>-{money(whtAmount)}</span></div>
            <div className="flex justify-between font-semibold text-gray-800 dark:text-white border-t border-gray-200 dark:border-gray-700 pt-1"><span>Total</span><span>{money(total)}</span></div>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
        <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
          {saving ? 'Saving...' : isEdit ? 'Update Invoice' : 'Create Invoice'}
        </button>
      </div>
    </form>
  );
}

// ── Invoice detail modal ────────────────────────────────────────────────────
function InvoiceDetail({ invoiceId, canManage, onClose, onChanged }: {
  invoiceId: number; canManage: boolean; onClose: () => void; onChanged: () => void;
}) {
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelBox, setShowCancelBox] = useState(false);
  const evidenceInputRef = useRef<HTMLInputElement>(null);
  const receiptInputRef  = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await invoicesApi.get(invoiceId);
      setInvoice(res.data);
    } catch (err: any) {
      toast.error('Failed to load invoice', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [invoiceId]);

  useEffect(() => { load(); }, [load]);

  const approve = async () => {
    setBusy(true);
    try { await invoicesApi.approve(invoiceId); toast.success('Invoice approved'); await load(); onChanged(); }
    catch (err: any) { toast.error('Approve failed', err?.response?.data?.message ?? 'Please try again'); }
    finally { setBusy(false); }
  };

  const cancel = async () => {
    setBusy(true);
    try { await invoicesApi.cancel(invoiceId, cancelReason || undefined); toast.success('Invoice cancelled'); setShowCancelBox(false); await load(); onChanged(); }
    catch (err: any) { toast.error('Cancel failed', err?.response?.data?.message ?? 'Please try again'); }
    finally { setBusy(false); }
  };

  const markPaid = async () => {
    setBusy(true);
    try { await invoicesApi.markPaid(invoiceId); toast.success('Invoice marked as paid'); await load(); onChanged(); }
    catch (err: any) { toast.error('Failed', err?.response?.data?.message ?? 'Please try again'); }
    finally { setBusy(false); }
  };

  const upload = async (kind: 'evidence' | 'receipt', file: File) => {
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append(kind, file);
      if (kind === 'evidence') await invoicesApi.uploadEvidence(invoiceId, formData);
      else                     await invoicesApi.uploadReceipt(invoiceId, formData);
      toast.success(`${kind === 'evidence' ? 'Payment evidence' : 'Receipt'} uploaded`);
      await load();
    } catch (err: any) {
      toast.error('Upload failed', err?.response?.data?.message ?? 'Please try again');
    } finally { setBusy(false); }
  };

  if (loading || !invoice) return <div className="h-60 flex items-center justify-center text-gray-400 text-sm">Loading...</div>;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-lg font-bold text-gray-800 dark:text-white font-mono">{invoice.invoice_number}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">{customerName(invoice)}</p>
        </div>
        <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${STATUS_STYLES[invoice.status]}`}>{invoice.status}</span>
      </div>

      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-xs text-gray-400">Issued</p>
          <p className="text-gray-800 dark:text-white">{invoice.issued_date?.slice(0, 10)}</p>
        </div>
        <div>
          <p className="text-xs text-gray-400">Due</p>
          <p className="text-gray-800 dark:text-white">{invoice.due_date?.slice(0, 10) ?? '—'}</p>
        </div>
      </div>

      <div>
        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Line Items</p>
        <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 dark:bg-gray-800/50">
              <tr>
                <th className="px-3 py-2 text-left text-gray-500 dark:text-gray-400">Description</th>
                <th className="px-3 py-2 text-right text-gray-500 dark:text-gray-400">Qty</th>
                <th className="px-3 py-2 text-right text-gray-500 dark:text-gray-400">Unit Price</th>
                <th className="px-3 py-2 text-right text-gray-500 dark:text-gray-400">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {invoice.line_items?.map(l => (
                <tr key={l.line_id}>
                  <td className="px-3 py-2 text-gray-700 dark:text-gray-300">{l.description}</td>
                  <td className="px-3 py-2 text-right text-gray-600 dark:text-gray-400">{l.quantity} {l.unit}</td>
                  <td className="px-3 py-2 text-right text-gray-600 dark:text-gray-400">{money(l.unit_price)}</td>
                  <td className="px-3 py-2 text-right text-gray-800 dark:text-white">{money(l.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-2 space-y-1 text-sm max-w-xs ml-auto">
          <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>Subtotal</span><span>{money(invoice.subtotal)}</span></div>
          <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>WHT ({invoice.withholding_tax_rate}%)</span><span>-{money(invoice.withholding_tax_amount)}</span></div>
          <div className="flex justify-between font-semibold text-gray-800 dark:text-white border-t border-gray-200 dark:border-gray-700 pt-1"><span>Total</span><span>{money(invoice.total_amount)}</span></div>
        </div>
      </div>

      {invoice.notes && (
        <div>
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Notes</p>
          <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{invoice.notes}</p>
        </div>
      )}

      {invoice.payments && invoice.payments.length > 0 && (
        <div>
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Payment Documents</p>
          <ul className="space-y-1">
            {invoice.payments.map(p => (
              <li key={p.payment_id} className="text-xs text-gray-600 dark:text-gray-400 flex items-center justify-between">
                <span className="capitalize">{p.document_type}{p.evidence_name ? `: ${p.evidence_name}` : ''}</span>
                <span className="text-gray-400">{p.paid_by_name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {invoice.status === 'cancelled' && invoice.cancellation_reason && (
        <p className="text-sm text-red-500">Cancellation reason: {invoice.cancellation_reason}</p>
      )}

      {canManage && (
        <div className="border-t border-gray-200 dark:border-gray-700 pt-4 space-y-3">
          {showCancelBox && (
            <div className="space-y-2">
              <FormTextArea label="Cancellation reason (optional)" value={cancelReason} onChange={e => setCancelReason(e.target.value)} />
              <div className="flex gap-2">
                <button onClick={cancel} disabled={busy} className="px-3 py-1.5 text-xs bg-red-500 text-white rounded-md hover:bg-red-600 disabled:opacity-50">Confirm Cancel</button>
                <button onClick={() => setShowCancelBox(false)} className="px-3 py-1.5 text-xs border border-gray-300 dark:border-gray-700 rounded-md text-gray-600 dark:text-gray-400">Back</button>
              </div>
            </div>
          )}
          {!showCancelBox && (
            <div className="flex flex-wrap gap-2">
              {invoice.status === 'invoiced' && (
                <>
                  <button onClick={approve} disabled={busy} className="px-3 py-1.5 text-xs bg-brand-500 text-white rounded-md hover:bg-brand-600 disabled:opacity-50">Approve</button>
                  <button onClick={() => setShowCancelBox(true)} disabled={busy} className="px-3 py-1.5 text-xs border border-red-300 text-red-600 dark:border-red-800 dark:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-50">Cancel Invoice</button>
                </>
              )}
              {invoice.status === 'approved' && (
                <>
                  <button onClick={markPaid} disabled={busy} className="px-3 py-1.5 text-xs bg-green-500 text-white rounded-md hover:bg-green-600 disabled:opacity-50">Mark as Paid</button>
                  <button onClick={() => evidenceInputRef.current?.click()} disabled={busy} className="px-3 py-1.5 text-xs border border-gray-300 dark:border-gray-700 rounded-md text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50">Upload Payment Evidence</button>
                  <button onClick={() => setShowCancelBox(true)} disabled={busy} className="px-3 py-1.5 text-xs border border-red-300 text-red-600 dark:border-red-800 dark:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-50">Cancel Invoice</button>
                </>
              )}
              {invoice.status === 'paid' && (
                <button onClick={() => receiptInputRef.current?.click()} disabled={busy} className="px-3 py-1.5 text-xs border border-gray-300 dark:border-gray-700 rounded-md text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50">Upload Receipt</button>
              )}
            </div>
          )}
          <input ref={evidenceInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) upload('evidence', f); e.target.value = ''; }} />
          <input ref={receiptInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) upload('receipt', f); e.target.value = ''; }} />
        </div>
      )}

      <div className="flex justify-end pt-2">
        <button onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Close</button>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function InvoicesPage() {
  const { isSuperAdmin, user } = useAuth();
  const canManage = isSuperAdmin || user?.role === 'finance_officer';

  const [data,        setData]        = useState<InvoiceListResponse | null>(null);
  const [catalogItems,setCatalogItems]= useState<InvoiceItem[]>([]);
  const [schedules,   setSchedules]   = useState<TrainingSchedule[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState('');
  const [statusFilter,setStatusFilter]= useState('');
  const [page,        setPage]        = useState(1);
  const [modal,       setModal]       = useState<'create' | 'edit' | 'detail' | 'items' | 'settings' | null>(null);
  const [selected,    setSelected]    = useState<Invoice | null>(null);

  const loadLookups = useCallback(async () => {
    try {
      const [itemsRes, schedulesRes] = await Promise.all([
        invoicesApi.listItems({ status: 'active' }),
        trainingSchedulesApi.list({ limit: 100 }),
      ]);
      setCatalogItems(itemsRes.data);
      setSchedules(schedulesRes.data.results);
    } catch (err: any) {
      toast.error('Failed to load lookups', err?.response?.data?.message ?? 'Please try again');
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await invoicesApi.list({
        page, limit: 12,
        search: search || undefined,
        status: statusFilter || undefined,
      });
      setData(res.data);
    } catch (err: any) {
      toast.error('Failed to load invoices', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, [page, search, statusFilter]);

  useEffect(() => { loadLookups(); }, [loadLookups]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Invoices</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{data?.totalResults ?? 0} total invoices</p>
        </div>
        <div className="flex gap-2">
          {isSuperAdmin && (
            <button onClick={() => setModal('settings')} className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
              Operator Settings
            </button>
          )}
          {canManage && (
            <>
              <button onClick={() => setModal('items')} className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
                Manage Items
              </button>
              <button onClick={() => { setSelected(null); setModal('create'); }} className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                New Invoice
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex gap-3 flex-wrap">
        <input type="text" placeholder="Search invoice #, customer..." value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="flex-1 min-w-[200px] rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400" />
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-2 text-sm dark:bg-gray-900 dark:text-white focus:outline-none focus:border-brand-400">
          <option value="">All Statuses</option>
          <option value="invoiced">Invoiced</option>
          <option value="approved">Approved</option>
          <option value="paid">Paid</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Invoice #</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Customer</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Issued</th>
                <th className="px-4 py-3 text-right font-medium text-gray-600 dark:text-gray-400">Total</th>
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
                <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-400">No invoices found</td></tr>
              ) : data.results.map(inv => (
                <tr key={inv.invoice_id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-gray-800 dark:text-white">{inv.invoice_number}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{customerName(inv)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{inv.issued_date?.slice(0, 10)}</td>
                  <td className="px-4 py-3 text-right text-gray-800 dark:text-white font-medium">{money(inv.total_amount)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${STATUS_STYLES[inv.status]}`}>{inv.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => { setSelected(inv); setModal('detail'); }} className="px-2.5 py-1 text-xs text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10 rounded-md">View</button>
                      {canManage && inv.status === 'invoiced' && (
                        <button onClick={() => { setSelected(inv); setModal('edit'); }} className="px-2.5 py-1 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-md">Edit</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700 text-sm">
            <div className="text-gray-500 dark:text-gray-400">
              Subtotal: {money(data.grand_subtotal)} · WHT: -{money(data.grand_wht)} · <strong className="text-gray-800 dark:text-white">Total: {money(data.grand_total)}</strong>
            </div>
            {data.totalPages > 1 && (
              <div className="flex gap-2">
                <button onClick={() => setPage(p => p - 1)} disabled={page === 1} className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700 disabled:opacity-40">Previous</button>
                <button onClick={() => setPage(p => p + 1)} disabled={page >= data.totalPages} className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700 disabled:opacity-40">Next</button>
              </div>
            )}
          </div>
        )}
      </div>

      <Modal isOpen={modal === 'create'} onClose={() => setModal(null)} title="New Invoice" size="xl">
        <InvoiceForm catalogItems={catalogItems} schedules={schedules} onSaved={load} onClose={() => setModal(null)} />
      </Modal>
      <Modal isOpen={modal === 'edit' && !!selected} onClose={() => setModal(null)} title="Edit Invoice" size="xl">
        {selected && <InvoiceForm invoice={selected} catalogItems={catalogItems} schedules={schedules} onSaved={load} onClose={() => setModal(null)} />}
      </Modal>
      <Modal isOpen={modal === 'detail' && !!selected} onClose={() => setModal(null)} title="Invoice Detail" size="lg">
        {selected && <InvoiceDetail invoiceId={selected.invoice_id} canManage={canManage} onChanged={load} onClose={() => setModal(null)} />}
      </Modal>
      <Modal isOpen={modal === 'items'} onClose={() => setModal(null)} title="Manage Invoice Items" size="md">
        <ItemsCatalogManager items={catalogItems} onChanged={loadLookups} onClose={() => setModal(null)} />
      </Modal>
      <Modal isOpen={modal === 'settings'} onClose={() => setModal(null)} title="Operator Settings" size="md">
        <OperatorSettingsForm onClose={() => setModal(null)} />
      </Modal>
    </div>
  );
}
