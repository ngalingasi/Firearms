import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { invoicesApi } from '../../api';
import type { OperatorConfig } from '../../types';
import Modal from '../../components/tpfcs/Modal';
import { FormInput, FormTextArea } from '../../components/tpfcs/FormField';
import { toast } from '../../components/tpfcs/Toast';
import { useAuth } from '../../store/authStore';

// ── Operator settings modal — stays a modal (tucked-away admin form, not a CRUD flow) ──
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

function SetupCard({ title, description, onClick }: { title: string; description: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="text-left p-5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 hover:border-brand-300 dark:hover:border-brand-500/50 hover:shadow-sm transition-all">
      <p className="text-sm font-semibold text-gray-800 dark:text-white">{title}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{description}</p>
    </button>
  );
}

export default function InvoiceSetupPage() {
  const navigate = useNavigate();
  const { isSuperAdmin, user } = useAuth();
  const canManageItems = isSuperAdmin || user?.role === 'finance_officer';
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/invoices')} className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Back
        </button>
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Invoice Setup</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {canManageItems && (
          <SetupCard title="Invoice Items" description="The catalog of billable items (training fees, certificates...) offered on an invoice line."
            onClick={() => navigate('/invoices/items')} />
        )}
        {isSuperAdmin && (
          <>
            <SetupCard title="GFS Codes" description="The GePG revenue codes picked on invoice items/lines — add, retire, and check they're linked at the Middleware."
              onClick={() => navigate('/invoices/gfs-codes')} />
            <SetupCard title="Operator Settings" description="Your organisation's name, address, TIN/VRN and bank details, printed on every invoice."
              onClick={() => setSettingsOpen(true)} />
          </>
        )}
      </div>

      <Modal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} title="Operator Settings" size="md">
        <OperatorSettingsForm onClose={() => setSettingsOpen(false)} />
      </Modal>
    </div>
  );
}
