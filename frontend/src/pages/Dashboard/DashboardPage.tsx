import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { dashboardApi } from '../../api';
import type { DashboardData } from '../../api/dashboard';
import PageMeta from '../../components/common/PageMeta';
import { toast } from '../../components/tpfcs/Toast';

const money = (n: number | undefined | null) => (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (d: string | null | undefined) => d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

function StatCard({ label, value, sub, icon, onClick }: { label: string; value: string | number; sub?: string; icon: React.ReactNode; onClick?: () => void }) {
  return (
    <div onClick={onClick}
      className={`rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 ${onClick ? 'cursor-pointer hover:border-brand-300 dark:hover:border-brand-700 transition-colors' : ''}`}>
      <div className="flex items-center justify-between mb-3">
        <div className="w-10 h-10 rounded-lg bg-brand-50 dark:bg-brand-500/10 flex items-center justify-center text-brand-600 dark:text-brand-400">
          {icon}
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-800 dark:text-white">{value}</p>
      <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{label}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}

const Icons = {
  Customers: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m9-4.13a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 6v0h14v0a7 7 0 00-7-6z" /></svg>,
  Weapons:   <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M6 12h12M6 12a2 2 0 00-2 2v1a2 2 0 002 2h1v-5H6zm12 0a2 2 0 012 2v1a2 2 0 01-2 2h-1v-5h1zM9 12V9a1 1 0 011-1h4a1 1 0 011 1v3" /></svg>,
  Instructors: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.42A12.02 12.02 0 0121 12c0 2.5-.9 4.79-2.4 6.56M12 14l-6.16-3.42A12.02 12.02 0 003 12c0 2.5.9 4.79 2.4 6.56M12 14v7" /></svg>,
  Modules:   <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>,
  Outstanding: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
  Expenses:  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h1m4 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H10a2 2 0 00-2 2v6a2 2 0 002 2z" /></svg>,
  PassRate:  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
};

const SCHEDULE_STATUS_STYLES: Record<string, string> = {
  scheduled: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400',
  ongoing:   'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400',
};

export default function DashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardApi.get()
      .then(res => setData(res.data))
      .catch((err: any) => toast.error('Failed to load dashboard', err?.response?.data?.message ?? 'Please try again'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="h-96 flex items-center justify-center text-gray-400 text-sm">Loading dashboard...</div>;
  }

  if (!data) {
    return <div className="h-96 flex items-center justify-center text-gray-400 text-sm">Unable to load dashboard data.</div>;
  }

  const { overview, upcoming_schedules, results, finance } = data;

  return (
    <>
      <PageMeta title="Dashboard | Firearm Training Management" description="Overview of customers, weapons, training activity, and billing." />

      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Dashboard</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Overview of training operations</p>
        </div>

        {/* Core operational stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Active Customers" value={overview.customers.total} icon={Icons.Customers}
            sub={`${overview.customers.individuals} individuals · ${overview.customers.companies} companies`}
            onClick={() => navigate('/customers')} />
          <StatCard label="Registered Weapons" value={overview.weapons.total} icon={Icons.Weapons}
            sub={`${overview.weapons.available} available · ${overview.weapons.under_maintenance} in maintenance`}
            onClick={() => navigate('/weapons')} />
          <StatCard label="Active Instructors" value={overview.instructors} icon={Icons.Instructors}
            sub={`${overview.centers} training center${overview.centers === 1 ? '' : 's'}`}
            onClick={() => navigate('/instructors')} />
          <StatCard label="Active Modules" value={overview.modules} icon={Icons.Modules}
            onClick={() => navigate('/training-modules')} />
        </div>

        {/* Finance stats — only rendered when the backend actually returned them (role-gated) */}
        {finance && (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard label="Outstanding Invoices" value={money(finance.outstanding.amount)} icon={Icons.Outstanding}
              sub={`${finance.outstanding.count} unpaid · This month: ${money(finance.this_month.invoiced)}`}
              onClick={() => navigate('/invoices')} />
            <StatCard label="Paid This Period" value={money(finance.paid.amount)} icon={Icons.Outstanding}
              sub={`${finance.paid.count} invoice${finance.paid.count === 1 ? '' : 's'} settled`}
              onClick={() => navigate('/invoices')} />
            <StatCard label="Total Expenses" value={money(finance.expenses.amount)} icon={Icons.Expenses}
              sub={`This month: ${money(finance.this_month.expenses)}`}
              onClick={() => navigate('/expenses')} />
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Upcoming schedules */}
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-800 dark:text-white">Upcoming Training Schedules</h2>
              <button onClick={() => navigate('/training-schedules')} className="text-xs text-brand-600 dark:text-brand-400 hover:underline">View all</button>
            </div>
            {upcoming_schedules.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">No upcoming schedules</p>
            ) : (
              <div className="space-y-3">
                {upcoming_schedules.map(s => (
                  <div key={s.schedule_id} className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3 last:border-0 last:pb-0">
                    <div>
                      <p className="text-sm font-medium text-gray-800 dark:text-white">{s.module_name}</p>
                      <p className="text-xs text-gray-400">{s.center_name ?? '—'} · {s.instructor_name ?? 'Unassigned'}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-600 dark:text-gray-400">{fmtDate(s.start_date)}</p>
                      <span className={`inline-block mt-1 px-2 py-0.5 text-[10px] font-medium rounded-full ${SCHEDULE_STATUS_STYLES[s.status] ?? 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400'}`}>
                        {s.enrolled_count}{s.capacity ? `/${s.capacity}` : ''} enrolled
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Training results */}
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-800 dark:text-white">Training Results</h2>
              <button onClick={() => navigate('/training-results')} className="text-xs text-brand-600 dark:text-brand-400 hover:underline">View all</button>
            </div>

            <div className="flex items-center gap-4 mb-4 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50">
              <div className="w-10 h-10 rounded-lg bg-green-50 dark:bg-green-500/10 flex items-center justify-center text-green-600 dark:text-green-400 flex-shrink-0">
                {Icons.PassRate}
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-800 dark:text-white">
                  {results.this_month.pass_rate !== null ? `${results.this_month.pass_rate}% pass rate` : 'No results yet'} this month
                </p>
                <p className="text-xs text-gray-400">{results.this_month.passed} passed · {results.this_month.failed} failed · {results.this_month.total} total</p>
              </div>
            </div>

            {results.recent.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">No recent results</p>
            ) : (
              <div className="space-y-2">
                {results.recent.map(r => (
                  <div key={r.result_id} className="flex items-center justify-between text-sm">
                    <div>
                      <p className="text-gray-800 dark:text-white">{r.participant_name}</p>
                      <p className="text-xs text-gray-400">{r.module_name}</p>
                    </div>
                    <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${r.pass_status === 'pass' ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400' : r.pass_status === 'fail' ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400'}`}>
                      {r.pass_status ?? 'pending'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
