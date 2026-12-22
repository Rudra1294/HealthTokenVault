import { Navigate, Route, Routes, Link, useNavigate } from 'react-router-dom';
import { LogOut, UserRound } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import Departments from './pages/admin/Departments.jsx';
import Counters from './pages/admin/Counters.jsx';
import StaffManagement from './pages/admin/StaffManagement.jsx';
import ReceptionLayout from './layouts/ReceptionLayout.jsx';
import ReceptionDashboard from './pages/reception/ReceptionDashboard.jsx';
import RegisterWalkIn from './pages/reception/RegisterWalkIn.jsx';
import StaffLayout from './layouts/StaffLayout.jsx';
import CounterDashboard from './pages/staff/CounterDashboard.jsx';
import PatientLayout from './layouts/PatientLayout.jsx';
import JoinQueue from './pages/patient/JoinQueue.jsx';
import MyToken from './pages/patient/MyToken.jsx';
import QueueStatus from './pages/patient/QueueStatus.jsx';
import PublicDisplay from './pages/display/PublicDisplay.jsx';

const roleHomeRoutes = {
  PATIENT: '/patient',
  RECEPTIONIST: '/reception',
  STAFF: '/staff',
  ADMIN: '/admin',
};

const RoleHome = ({ title }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate('/login', { replace: true });
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5 py-10 text-secondary">
      <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-cards p-8 shadow-sm sm:p-10">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <UserRound aria-hidden="true" size={24} />
        </div>
        <p className="mt-6 text-sm font-semibold uppercase tracking-[0.14em] text-primary">HealthTokenVault</p>
        <h1 className="mt-2 text-3xl font-bold">{title}</h1>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <span className="font-medium">{user.name}</span>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold tracking-wide text-primary">
            {user.role}
          </span>
        </div>
        <p className="mt-4 text-sm text-slate-600">Your dashboard is ready. Queue tools will appear here.</p>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-8 inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
        >
          <LogOut aria-hidden="true" size={17} />
          Log out
        </button>
      </section>
    </main>
  );
};

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<Navigate to="/login" replace />} />
    <Route path="/login" element={<Login />} />
    <Route path="/register" element={<Register />} />
    <Route path="/display" element={<PublicDisplay />} />
    <Route element={<ProtectedRoute allowedRoles={['PATIENT']} />}>
      <Route element={<PatientLayout />}>
        <Route path="/patient" element={<JoinQueue />} />
        <Route path="/patient/my-token" element={<MyToken />} />
        <Route path="/patient/status" element={<QueueStatus />} />
      </Route>
    </Route>
    <Route element={<ProtectedRoute allowedRoles={['RECEPTIONIST', 'ADMIN']} />}>
      <Route element={<ReceptionLayout />}>
        <Route path="/reception" element={<ReceptionDashboard />} />
        <Route path="/reception/walk-in" element={<RegisterWalkIn />} />
      </Route>
    </Route>
    <Route element={<ProtectedRoute allowedRoles={['STAFF']} />}>
      <Route element={<StaffLayout />}>
        <Route path="/staff" element={<CounterDashboard />} />
      </Route>
    </Route>
    <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
      <Route element={<AdminLayout />}>
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/departments" element={<Departments />} />
        <Route path="/admin/counters" element={<Counters />} />
        <Route path="/admin/staff" element={<StaffManagement />} />
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/login" replace />} />
  </Routes>
);

const App = () => (
  <AuthProvider>
    <AppRoutes />
  </AuthProvider>
);

export default App;
