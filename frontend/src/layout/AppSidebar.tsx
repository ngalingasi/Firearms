import { Link, useLocation } from "react-router";
import { useSidebar } from "../context/SidebarContext";
import { useAuth }    from "../store/authStore";

const Icon = {
  Dashboard: () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>,
  Users:     () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>,
  Profile:   () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>,
  Customers: () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 100-8 4 4 0 000 8zm6 1.13a4 4 0 010 7.74M9 12.13a4 4 0 010 7.74" /></svg>,
  Weapons:   () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M3 21l6-6m0 0l3-3m-3 3l-2-2m9-4l3-3m0 0l3 3m-3-3v6m-6-6h6" /></svg>,
  Syllabus:  () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>,
  Center:    () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M5 21V7l8-4v18M13 21V11l6 3v7M9 9v.01M9 12v.01M9 15v.01" /></svg>,
  Instructor:() => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.42A12.083 12.083 0 0112 21a12.083 12.083 0 01-6.16-10.42L12 14z" /></svg>,
  Module:    () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M9 3v2m6-2v2M4 8h16M4 8v10a2 2 0 002 2h12a2 2 0 002-2V8M4 8l2-4h12l2 4" /></svg>,
  Schedule:  () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>,
  Result:    () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
  Invoice:   () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M9 14l2 2 4-4m6-2a9 9 0 11-18 0 9 9 0 0118 0zM9 9h.01M15 9h.01M12 6v.01" /></svg>,
  Expense:   () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h1m4 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H10a2 2 0 00-2 2v6a2 2 0 002 2z" /></svg>,
};

type NavItem = { name: string; icon: React.ReactNode; path: string };

// NOTE: This nav covers all built pages (Dashboard, Customers, Weapons,
// Syllabuses, Training Centers, Training Modules, Training Schedules,
// Training Results, Instructors, Invoices, Users, Profile) — all firearms
// domain phases are complete.
const BASE_NAV: NavItem[] = [
  { name: "Dashboard", icon: <Icon.Dashboard />, path: "/" },
  { name: "Customers", icon: <Icon.Customers />, path: "/customers" },
];

// finance_officer lacks getWeapons/getSyllabuses/getTrainingCenters/
// getTrainingModules/getTrainingSchedules/getTrainingResults rights — keep
// these off their nav so they don't 403 when clicked. getInstructors is
// narrower still — only training_system_admin, training_admin, and
// management_reporting have it (not even instructor itself). Invoices is
// narrower yet — training_system_admin, finance_officer, and
// management_reporting only. See backend/config/roles.js. Expenses shares
// the exact same visibility scope as Invoices.
const WEAPONS_NAV:      NavItem = { name: "Weapons",         icon: <Icon.Weapons />,    path: "/weapons" };
const SYLLABUS_NAV:     NavItem = { name: "Syllabuses",      icon: <Icon.Syllabus />,   path: "/syllabuses" };
const CENTERS_NAV:      NavItem = { name: "Training Centers",icon: <Icon.Center />,     path: "/training-centers" };
const MODULES_NAV:      NavItem = { name: "Training Modules",icon: <Icon.Module />,     path: "/training-modules" };
const SCHEDULES_NAV:    NavItem = { name: "Training Schedules", icon: <Icon.Schedule />, path: "/training-schedules" };
const RESULTS_NAV:      NavItem = { name: "Training Results",   icon: <Icon.Result />,   path: "/training-results" };
const INSTRUCTORS_NAV:  NavItem = { name: "Instructors",     icon: <Icon.Instructor />, path: "/instructors" };
const INVOICES_NAV:     NavItem = { name: "Invoices",        icon: <Icon.Invoice />,    path: "/invoices" };
const EXPENSES_NAV:     NavItem = { name: "Expenses",        icon: <Icon.Expense />,    path: "/expenses" };

const ADMIN_NAV: NavItem[] = [
  { name: "Users", icon: <Icon.Users />, path: "/users" },
];

const BOTTOM_NAV: NavItem[] = [
  { name: "Profile", icon: <Icon.Profile />, path: "/profile" },
];

export default function AppSidebar() {
  const { isOpen, isExpanded, isMobileOpen, toggleMobileSidebar } = useSidebar();
  const { isSuperAdmin, user } = useAuth();
  const location = useLocation();
  const expanded = isOpen || isExpanded || isMobileOpen;

  const isAdmin = isSuperAdmin || user?.role === 'training_admin';
  const showWeapons     = user?.role !== 'finance_officer';
  const showInstructors = isAdmin || user?.role === 'management_reporting';
  const showInvoices    = isSuperAdmin || user?.role === 'finance_officer' || user?.role === 'management_reporting';
  const NAV: NavItem[] = [
    ...BASE_NAV,
    ...(showWeapons ? [WEAPONS_NAV, SYLLABUS_NAV, CENTERS_NAV, MODULES_NAV, SCHEDULES_NAV, RESULTS_NAV] : []),
    ...(showInstructors ? [INSTRUCTORS_NAV] : []),
    ...(showInvoices ? [INVOICES_NAV, EXPENSES_NAV] : []),
    ...(isAdmin ? ADMIN_NAV : []),
  ];

  const topLabel    = "Firearm Training";
  const topSubLabel = isSuperAdmin                     ? "Training System Admin"
    : user?.role === 'training_admin'                  ? "Training Admin"
    : user?.role === 'instructor'                       ? "Instructor"
    : user?.role === 'finance_officer'                   ? "Finance Officer"
    : user?.role === 'data_entry_officer'                ? "Data Entry Officer"
    : user?.role === 'management_reporting'              ? "Management / Reporting"
    : "Training Management";

  const isActive = (path: string) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  const linkCls = (active: boolean) =>
    `flex items-center gap-3 w-full px-3 py-2 rounded-lg text-[13px] transition-colors ${
      expanded ? "" : "justify-center px-0"
    } ${
      active
        ? "bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400 font-medium"
        : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-800 dark:hover:text-gray-200"
    }`;

  const renderItem = (item: NavItem) => (
    <li key={item.name}>
      <Link to={item.path}
        onClick={() => { if (isMobileOpen) toggleMobileSidebar(); }}
        className={linkCls(isActive(item.path))}>
        {item.icon}
        {expanded && <span>{item.name}</span>}
      </Link>
    </li>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full">

      {/* Brand / Logo */}
      <div className={`flex items-center gap-3 px-4 py-5 border-b border-gray-200 dark:border-gray-700 ${expanded ? "justify-start" : "justify-center"}`}>
        <img
          src="/images/logo/logo.png"
          alt="Logo"
          className="h-8 w-8 rounded object-contain flex-shrink-0"
        />
        {expanded && (
          <div className="overflow-hidden min-w-0">
            <p className="text-[13px] font-bold text-gray-800 dark:text-white leading-tight truncate" title={topLabel}>
              {topLabel}
            </p>
            <p className="text-[10px] text-gray-400 dark:text-gray-500 truncate">
              {topSubLabel}
            </p>
          </div>
        )}
      </div>

      {/* Main nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-0.5">
          {NAV.map(renderItem)}
        </ul>
      </nav>

      {/* Bottom nav */}
      <div className="px-3 py-3 border-t border-gray-200 dark:border-gray-700">
        <ul className="space-y-0.5">
          {BOTTOM_NAV.map(renderItem)}
        </ul>
      </div>

    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-40 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 transition-all duration-300 ${expanded ? "w-64" : "w-[72px]"}`}>
        {sidebarContent}
      </aside>

      {/* Mobile */}
      {isMobileOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={toggleMobileSidebar} />
          <aside className="fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 flex flex-col lg:hidden">
            {sidebarContent}
          </aside>
        </>
      )}
    </>
  );
}
