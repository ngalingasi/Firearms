import { useEffect, useState, useRef } from 'react';
import { useNavigate, useParams } from 'react-router';
import { expensesApi, customersApi } from '../../api';
import type { Expense, ExpenseItem } from '../../types';
import type { ExpenseLineItemInput } from '../../api/expenses';
import { FormTextArea, FormDateInput } from '../../components/tpfcs/FormField';
import SearchableSelect from '../../components/tpfcs/SearchableSelect';
import { toast } from '../../components/tpfcs/Toast';

const money = (n: number | undefined | null) => (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const customerName = (exp: Expense) => exp.customer_company_name || exp.customer_full_name || (exp.customer_id ? `Customer #${exp.customer_id}` : '— Internal —');

type LineDraft = ExpenseLineItemInput & { _key: number };

function LineItemRow({ line, catalogItems, onChange, onRemove }: {
  line: LineDraft; catalogItems: ExpenseItem[]; onChange: (l: LineDraft) => void; onRemove: () => void;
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
      <div className="col-span-4">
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
      <div className="col-span-12 text-right -mt-1">
        <button type="button" onClick={onRemove} className="text-red-500 hover:text-red-600 text-xs">✕</button>
      </div>
    </div>
  );
}

export default function ExpenseFormPage() {
  const navigate = useNavigate();
  const { expenseId } = useParams<{ expenseId: string }>();
  const isEdit = !!expenseId;

  const [expense, setExpense] = useState<Expense | undefined>(undefined);
  const [catalogItems, setCatalogItems] = useState<ExpenseItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [customerId, setCustomerId] = useState<number | null>(null);
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const keyRef = useRef(0);
  const [lines, setLines] = useState<LineDraft[]>([{ _key: 0, item_id: null, description: '', unit: 'unit', quantity: 1, unit_price: 0 }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    expensesApi.listItems({ status: 'active' }).then(res => setCatalogItems(res.data))
      .catch((err: any) => toast.error('Failed to load lookups', err?.response?.data?.message ?? 'Please try again'));
  }, []);

  useEffect(() => {
    if (!isEdit) { setLoading(false); return; }
    expensesApi.get(Number(expenseId)).then(res => {
      const exp = res.data;
      setExpense(exp);
      setCustomerId(exp.customer_id ?? null);
      setExpenseDate(exp.expense_date?.slice(0, 10) ?? '');
      setNotes(exp.notes ?? '');
      setLines(
        exp.line_items?.length
          ? exp.line_items.map(l => ({ _key: keyRef.current++, item_id: l.item_id, description: l.description, unit: l.unit, quantity: l.quantity, unit_price: l.unit_price }))
          : [{ _key: keyRef.current++, item_id: null, description: '', unit: 'unit', quantity: 1, unit_price: 0 }]
      );
      setLoading(false);
    }).catch((err: any) => {
      toast.error('Failed to load expense', err?.response?.data?.message ?? 'Please try again');
      setLoading(false);
    });
  }, [isEdit, expenseId]);

  const searchCustomers = async (query: string) => {
    const res = await customersApi.list({ search: query || undefined, limit: 10, status: 'active' });
    return res.data.results.map(c => ({
      id: c.customer_id,
      label: c.customer_type === 'company' ? (c.company_name || '—') : (c.full_name || '—'),
      sublabel: c.contact_phone || c.contact_email || undefined,
    }));
  };

  const addLine = () => setLines(ls => [...ls, { _key: keyRef.current++, item_id: null, description: '', unit: 'unit', quantity: 1, unit_price: 0 }]);
  const updateLine = (key: number, updated: LineDraft) => setLines(ls => ls.map(l => l._key === key ? updated : l));
  const removeLine = (key: number) => setLines(ls => ls.length > 1 ? ls.filter(l => l._key !== key) : ls);

  const total = lines.reduce((s, l) => s + (l.quantity || 0) * (l.unit_price || 0), 0);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseDate) { setError('Expense date is required'); return; }
    const validLines = lines.filter(l => l.description.trim() && l.quantity > 0);
    if (!validLines.length) { setError('At least one valid line item is required'); return; }

    setSaving(true); setError('');
    try {
      const payload = {
        customer_id: customerId,
        expense_date: expenseDate,
        notes: notes || null,
        line_items: validLines.map(({ _key, ...rest }) => rest),
      };
      const res = isEdit
        ? await expensesApi.update(Number(expenseId), payload)
        : await expensesApi.create(payload);
      toast.success(isEdit ? 'Expense updated' : 'Expense created');
      navigate(`/expenses/${res.data.expense_id}`);
    } catch (err: any) {
      const m = err?.response?.data?.message ?? 'Failed to save expense';
      toast.error('Save failed', m);
      setError(m);
    } finally { setSaving(false); }
  };

  if (loading) return <div className="h-60 flex items-center justify-center text-gray-400 text-sm">Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Back
        </button>
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">{isEdit ? `Edit Expense ${expense?.expense_number ?? ''}` : 'New Expense'}</h1>
      </div>

      <form onSubmit={save} className="space-y-5">
        {error && <p className="text-sm text-red-500 bg-red-50 dark:bg-red-500/10 p-3 rounded-lg">{error}</p>}

        <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 space-y-4">
          <SearchableSelect
            label="Customer (optional — leave blank for an internal expense)"
            placeholder="Search customers by name, phone, email..."
            value={customerId}
            initialLabel={expense ? customerName(expense) : null}
            onChange={(id) => setCustomerId(id)}
            search={searchCustomers}
          />
          <FormDateInput id="expense-date" label="Expense Date" required value={expenseDate} onChange={setExpenseDate} />
        </div>

        <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5">
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Line Items</label>
          <div className="space-y-2">
            {lines.map(l => (
              <LineItemRow key={l._key} line={l} catalogItems={catalogItems} onChange={u => updateLine(l._key, u)} onRemove={() => removeLine(l._key)} />
            ))}
          </div>
          <button type="button" onClick={addLine} className="mt-2 text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline">+ Add Line</button>
        </div>

        <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5">
          <div className="grid grid-cols-2 gap-4">
            <FormTextArea label="Notes" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes" />
            <div className="rounded-lg bg-gray-50 dark:bg-gray-800/50 p-3 text-sm h-fit self-end">
              <div className="flex justify-between font-semibold text-gray-800 dark:text-white"><span>Total</span><span>{money(total)}</span></div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={() => navigate(-1)} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
          <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
            {saving ? 'Saving...' : isEdit ? 'Update Expense' : 'Create Expense'}
          </button>
        </div>
      </form>
    </div>
  );
}
