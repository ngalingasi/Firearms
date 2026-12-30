import { BrowserRouter as Router, Routes, Route } from "react-router";
import { ScrollToTop }   from "./components/common/ScrollToTop";
import { AuthProvider }  from "./context/AuthContext";
import ProtectedRoute    from "./components/tpfcs/ProtectedRoute";
import AppLayout         from "./layout/AppLayout";
import { ToastContainer } from "./components/tpfcs/Toast";

// ── Auth ──────────────────────────────────────────────────────────────────────
import SignIn          from "./pages/AuthPages/SignIn";
import ResetPassword   from "./pages/AuthPages/ResetPassword";
import ChangePassword  from "./pages/AuthPages/ChangePassword";

// ── Dashboard (generic placeholder — replace with a firearms-specific
//    dashboard once that reporting UI is built) ───────────────────────────────
import DashboardPage    from "./pages/Dashboard/DashboardPage";

// ── Firearms domain (Phase 2: Customers + Weapons; Phase 3: Syllabuses;
//    Phase 4: Training Centers + Instructors; Phase 5: Training Modules;
//    Phase 6: Training Schedules + Participants; Phase 7: Training Results;
//    Phase 8: Invoices) — all phases complete ────────────────────────────────
import CustomersPage        from "./pages/Customers/CustomersPage";
import WeaponsPage          from "./pages/Weapons/WeaponsPage";
import SyllabusesPage       from "./pages/Syllabuses/SyllabusesPage";
import TrainingCentersPage  from "./pages/TrainingCenters/TrainingCentersPage";
import InstructorsPage      from "./pages/Instructors/InstructorsPage";
import TrainingModulesPage  from "./pages/TrainingModules/TrainingModulesPage";
import TrainingSchedulesPage from "./pages/TrainingSchedules/TrainingSchedulesPage";
import TrainingResultsPage  from "./pages/TrainingResults/TrainingResultsPage";
import InvoicesPage         from "./pages/Invoices/InvoicesPage";
import InvoiceFormPage      from "./pages/Invoices/InvoiceFormPage";
import InvoiceDetailPage    from "./pages/Invoices/InvoiceDetailPage";
import InvoiceItemsPage     from "./pages/Invoices/InvoiceItemsPage";
import InvoiceSetupPage     from "./pages/Invoices/InvoiceSetupPage";
import GfsCodesPage         from "./pages/Invoices/GfsCodesPage";
import ExpensesPage         from "./pages/Expenses/ExpensesPage";
import ExpenseFormPage      from "./pages/Expenses/ExpenseFormPage";
import ExpenseDetailPage    from "./pages/Expenses/ExpenseDetailPage";
import ExpenseItemsPage     from "./pages/Expenses/ExpenseItemsPage";

// ── Admin / System ────────────────────────────────────────────────────────────
import UsersPage       from "./pages/Users/UsersPage";
import UserProfiles    from "./pages/UserProfiles";

// ── Fallback ──────────────────────────────────────────────────────────────────
import NotFound        from "./pages/OtherPage/NotFound";

// All firearms-domain phases are complete — Customers, Weapons, Syllabuses,
// Training Centers, Instructors, Training Modules, Training Schedules,
// Training Results, and Invoices.

export default function App() {
  return (
    <AuthProvider>
      <ToastContainer />
      <Router>
        <ScrollToTop />
        <Routes>

          {/* ── Public ───────────────────────────────────────────────────── */}
          <Route path="/signin"         element={<SignIn />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* ── Change password (auth required, no shell) ─────────────────── */}
          <Route element={<ProtectedRoute />}>
            <Route path="/change-password" element={<ChangePassword />} />
          </Route>

          {/* ── All authenticated users ───────────────────────────────────── */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>

              <Route index path="/" element={<DashboardPage />} />
              <Route path="/customers"        element={<CustomersPage />} />
              <Route path="/weapons"          element={<WeaponsPage />} />
              <Route path="/syllabuses"       element={<SyllabusesPage />} />
              <Route path="/training-centers" element={<TrainingCentersPage />} />
              <Route path="/training-modules"  element={<TrainingModulesPage />} />
              <Route path="/training-schedules" element={<TrainingSchedulesPage />} />
              <Route path="/training-results"   element={<TrainingResultsPage />} />
              <Route path="/profile"          element={<UserProfiles />} />

            </Route>
          </Route>

          {/* ── Admin + Management/Reporting (matches getInstructors right — see
               backend/config/roles.js) ─────────────────────────────────────── */}
          <Route element={<ProtectedRoute allowedRoles={["training_system_admin", "training_admin", "management_reporting"]} />}>
            <Route element={<AppLayout />}>
              <Route path="/instructors" element={<InstructorsPage />} />
            </Route>
          </Route>

          {/* ── Admin + Finance + Management/Reporting (matches viewInvoices
               right — see backend/config/roles.js) ─────────────────────────── */}
          <Route element={<ProtectedRoute allowedRoles={["training_system_admin", "finance_officer", "management_reporting"]} />}>
            <Route element={<AppLayout />}>
              <Route path="/invoices" element={<InvoicesPage />} />
              <Route path="/invoices/new" element={<InvoiceFormPage />} />
              <Route path="/invoices/setup" element={<InvoiceSetupPage />} />
              <Route path="/invoices/items" element={<InvoiceItemsPage />} />
              <Route path="/invoices/:invoiceId/edit" element={<InvoiceFormPage />} />
              <Route path="/invoices/:invoiceId" element={<InvoiceDetailPage />} />
              <Route path="/expenses" element={<ExpensesPage />} />
              <Route path="/expenses/new" element={<ExpenseFormPage />} />
              <Route path="/expenses/items" element={<ExpenseItemsPage />} />
              <Route path="/expenses/:expenseId/edit" element={<ExpenseFormPage />} />
              <Route path="/expenses/:expenseId" element={<ExpenseDetailPage />} />
            </Route>
          </Route>

          {/* ── Admin only ─────────────────────────────────────────────────── */}
          <Route element={<ProtectedRoute allowedRoles={["training_system_admin", "training_admin"]} />}>
            <Route element={<AppLayout />}>
              <Route path="/users" element={<UsersPage />} />
            </Route>
          </Route>

          {/* ── System admin only (matches manageSystemSettings right) ──────── */}
          <Route element={<ProtectedRoute allowedRoles={["training_system_admin"]} />}>
            <Route element={<AppLayout />}>
              <Route path="/invoices/gfs-codes" element={<GfsCodesPage />} />
            </Route>
          </Route>

          {/* ── Fallback ──────────────────────────────────────────────────── */}
          <Route path="*" element={<NotFound />} />

        </Routes>
      </Router>
    </AuthProvider>
  );
}
