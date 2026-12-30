import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router';
import { invoicesApi, gfsCodesApi, type GfsCode } from '../../api';
import type { InvoiceItem } from '../../types';
import { FormInput, FormSelect } from '../../components/tpfcs/FormField';
import { toast } from '../../components/tpfcs/Toast';

const money = (n: number | undefined | null) => (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function InvoiceItemsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [gfsCodes, setGfsCodes] = useState<GfsCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [rate, setRate] = useState('');
  const [unit, setUnit] = useState('session');
  const [gfsCode, setGfsCode] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [itemsRes, gfsRes] = await Promise.all([
        invoicesApi.listItems(),
        gfsCodesApi.list({ status: 'active' }),
      ]);
      setItems(itemsRes.data);
      setGfsCodes(gfsRes.data);
    } catch (err: any) {
      toast.error('Failed to load items', err?.response?.data?.message ?? 'Please try again');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // A code picked earlier may since have been deactivated — still show it
  // (labelled) so an item doesn't silently lose its selection.
  const gfsOptionsFor = (current?: string | null) => {
    const opts = [...gfsCodes];
    if (current && !opts.some(g => g.code === current)) opts.push({ gfs_id: -1, code: current, description: '(inactive)', status: 'inactive', created_at: '', updated_at: '' });
    return opts;
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await invoicesApi.createItem({ name, default_rate: rate ? Number(rate) : 0, unit, gfs_code: gfsCode || null });
      setName(''); setRate(''); setUnit('session'); setGfsCode('');
      toast.success('Item added');
      load();
    } catch (err: any) {
      toast.error('Failed to add', err?.response?.data?.message ?? 'Please try again');
    } finally { setSaving(false); }
  };

  const toggleStatus = async (item: InvoiceItem) => {
    try {
      await invoicesApi.updateItem(item.item_id, { status: item.status === 'active' ? 'inactive' : 'active' });
      load();
    } catch (err: any) {
      toast.error('Failed to update', err?.response?.data?.message ?? 'Please try again');
    }
  };

  const saveGfsCode = async (item: InvoiceItem, value: string) => {
    const next = value || null;
    if (next === (item.gfs_code ?? null)) return;
    try {
      await invoicesApi.updateItem(item.item_id, { gfs_code: next });
      toast.success('GFS code saved');
      load();
    } catch (err: any) {
      toast.error('Failed to save GFS code', err?.response?.data?.message ?? 'Please try again');
    }
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/invoices/setup')} className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Back
        </button>
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Invoice Items</h1>
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5">
        <form onSubmit={add} className="grid grid-cols-4 gap-2 items-end">
          <div className="col-span-2">
            <FormInput label="Item Name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Handgun Training Fee" />
          </div>
          <FormInput label="Default Rate" type="number" value={rate} onChange={e => setRate(e.target.value)} placeholder="0.00" />
          <FormInput label="Unit" value={unit} onChange={e => setUnit(e.target.value)} placeholder="session" />
          <div className="col-span-2">
            <FormSelect label="GFS Code (GePG revenue code)" value={gfsCode} onChange={e => setGfsCode(e.target.value)}>
              <option value="">— None —</option>
              {gfsCodes.map(g => <option key={g.code} value={g.code}>{g.code} — {g.description}</option>)}
            </FormSelect>
          </div>
          <div className="col-span-4 flex justify-end">
            <button type="submit" disabled={saving || !name.trim()} className="px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50">
              Add Item
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 divide-y divide-gray-100 dark:divide-gray-800">
        {loading ? (
          <p className="px-4 py-6 text-sm text-gray-400 text-center">Loading...</p>
        ) : items.length === 0 ? (
          <p className="px-4 py-6 text-sm text-gray-400 text-center">No catalog items yet</p>
        ) : items.map(item => (
          <div key={item.item_id} className="flex items-center justify-between px-4 py-3 gap-3">
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-800 dark:text-white">{item.name}</p>
              <p className="text-xs text-gray-400">{money(item.default_rate)} / {item.unit}</p>
            </div>
            <select
              value={item.gfs_code ?? ''}
              onChange={e => saveGfsCode(item, e.target.value)}
              title="GePG revenue code billed when this item is used on an invoice"
              className="w-44 px-2 py-1.5 text-xs font-mono border border-gray-200 dark:border-gray-700 rounded-md bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300"
            >
              <option value="">— No GFS code —</option>
              {gfsOptionsFor(item.gfs_code).map(g => <option key={g.code} value={g.code}>{g.code} — {g.description}</option>)}
            </select>
            <button onClick={() => toggleStatus(item)}
              className={`px-2.5 py-1 text-xs font-medium rounded-full ${item.status === 'active' ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400'}`}>
              {item.status}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
