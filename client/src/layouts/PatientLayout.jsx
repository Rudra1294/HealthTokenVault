import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Activity, ListPlus, Monitor, Ticket, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const PatientLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-background text-secondary">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-cards/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <NavLink to="/patient" className="font-bold text-secondary">HealthTokenVault</NavLink>
          <div className="flex items-center gap-2">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold">{user?.name}</p>
              <p className="text-xs text-slate-500">{user?.role}</p>
            </div>
            <button type="button" onClick={handleLogout} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">
              <LogOut aria-hidden="true" size={16} /> <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>
      <nav className="fixed bottom-0 left-0 right-0 z-20 grid grid-cols-4 border-t border-slate-200 bg-cards px-1 pb-[env(safe-area-inset-bottom)] sm:static sm:mx-auto sm:max-w-5xl sm:border-0 sm:bg-transparent sm:px-4 sm:pt-3" aria-label="Patient navigation">
        {[
          { to: '/patient', label: 'Join', icon: ListPlus, end: true },
          { to: '/patient/my-token', label: 'My Token', icon: Ticket },
          { to: '/patient/status', label: 'Live Status', icon: Activity },
          { to: '/display', label: 'Display', icon: Monitor, external: true },
        ].map(({ to, label, icon: Icon, end, external }) => (
          external ? (
            <NavLink key={to} to={to} className="flex flex-col items-center gap-1 px-2 py-3 text-xs font-semibold text-slate-500 sm:inline-flex sm:flex-row sm:justify-center">
              <Icon aria-hidden="true" size={18} /> {label}
            </NavLink>
          ) : (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex flex-col items-center gap-1 px-2 py-3 text-xs font-semibold sm:inline-flex sm:flex-row sm:justify-center ${isActive ? 'text-primary' : 'text-slate-500'}`}>
              <Icon aria-hidden="true" size={18} /> {label}
            </NavLink>
          )
        ))}
      </nav>
      <Outlet />
    </div>
  );
};

export default PatientLayout;
