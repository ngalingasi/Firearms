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

// ── Admin / System ────────────────────────────────────────────────────────────
import UsersPage       from "./pages/Users/UsersPage";
import UserProfiles    from "./pages/UserProfiles";

// ── Fallback ──────────────────────────────────────────────────────────────────
import NotFound        from "./pages/OtherPage/NotFound";

// NOTE: Firearms-domain pages (Customers, Syllabuses, Topics, Weapons,
// Training Centers, Training Modules, Instructors, Training Schedules,
// Training Results, Invoices/Billing rebuilt against customers) don't exist
// yet — backend models/schema/routes are in place, frontend is next phase.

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
              <Route path="/profile" element={<UserProfiles />} />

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
