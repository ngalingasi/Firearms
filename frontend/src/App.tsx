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
import Analytics        from "./pages/Dashboard/Analytics";

// ── Firearms domain (Phase 2: Customers + Weapons; Phase 3: Syllabuses;
//    Phase 4: Training Centers + Instructors; Phase 5: Training Modules;
//    Phase 6: Training Schedules + Participants) ─────────────────────────────
import CustomersPage        from "./pages/Customers/CustomersPage";
import WeaponsPage          from "./pages/Weapons/WeaponsPage";
import SyllabusesPage       from "./pages/Syllabuses/SyllabusesPage";
import TrainingCentersPage  from "./pages/TrainingCenters/TrainingCentersPage";
import InstructorsPage      from "./pages/Instructors/InstructorsPage";
import TrainingModulesPage  from "./pages/TrainingModules/TrainingModulesPage";
import TrainingSchedulesPage from "./pages/TrainingSchedules/TrainingSchedulesPage";

// ── Admin / System ────────────────────────────────────────────────────────────
import UsersPage       from "./pages/Users/UsersPage";
import UserProfiles    from "./pages/UserProfiles";

// ── Fallback ──────────────────────────────────────────────────────────────────
import NotFound        from "./pages/OtherPage/NotFound";

// NOTE: Remaining firearms-domain pages (Training Results, Invoices/Billing
// rebuilt against customers) are added phase-by-phase — backend
// models/schema are already in place.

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

              <Route index path="/" element={<Analytics />} />
              <Route path="/customers"        element={<CustomersPage />} />
              <Route path="/weapons"          element={<WeaponsPage />} />
              <Route path="/syllabuses"       element={<SyllabusesPage />} />
              <Route path="/training-centers" element={<TrainingCentersPage />} />
              <Route path="/training-modules"  element={<TrainingModulesPage />} />
              <Route path="/training-schedules" element={<TrainingSchedulesPage />} />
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

          {/* ── Admin only ─────────────────────────────────────────────────── */}
          <Route element={<ProtectedRoute allowedRoles={["training_system_admin", "training_admin"]} />}>
            <Route element={<AppLayout />}>
              <Route path="/users" element={<UsersPage />} />
            </Route>
          </Route>

          {/* ── Fallback ──────────────────────────────────────────────────── */}
          <Route path="*" element={<NotFound />} />

        </Routes>
      </Router>
    </AuthProvider>
  );
}
