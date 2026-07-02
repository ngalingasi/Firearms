import { Link, useLocation } from "react-router";
import { useSidebar } from "../context/SidebarContext";
import { useAuth }    from "../store/authStore";

const Icon = {
  Dashboard: () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>,
  Users:     () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>,
  Profile:   () => <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>,
};

type NavItem = { name: string; icon: React.ReactNode; path: string };

// NOTE: This is a minimal nav for what currently exists (Dashboard, Users,
// Profile). Add entries here as firearms-domain pages (Customers,
// Syllabuses, Weapons, Training Centers/Modules/Schedules, Instructors,
// Training Results, Invoices/Billing) are built.
const BASE_NAV: NavItem[] = [
  { name: "Dashboard", icon: <Icon.Dashboard />, path: "/" },
];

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
  const NAV: NavItem[] = isAdmin ? [...BASE_NAV, ...ADMIN_NAV] : BASE_NAV;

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
