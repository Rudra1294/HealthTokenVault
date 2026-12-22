import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ClipboardPlus, LayoutList, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const ReceptionLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-background text-secondary lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="border-b border-slate-200 bg-cards px-5 py-5 lg:min-h-screen lg:border-b-0 lg:border-r">
        <div>
          <p className="font-bold text-secondary">HealthTokenVault</p>
          <p className="text-xs text-slate-500">Reception desk</p>
        </div>
        <nav className="mt-5 flex gap-2 lg:mt-8 lg:flex-col" aria-label="Reception navigation">
          <NavLink
            to="/reception"
            end
            className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-primary/10 text-primary' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <LayoutList aria-hidden="true" size={18} /> Active queues
          </NavLink>
          <NavLink
            to="/reception/walk-in"
            className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-primary/10 text-primary' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <ClipboardPlus aria-hidden="true" size={18} /> Register walk-in
          </NavLink>
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="flex min-h-16 items-center justify-between border-b border-slate-200 bg-cards px-6 py-3">
          <p className="font-semibold">Reception dashboard</p>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold">{user?.name}</p>
              <p className="text-xs text-slate-500">{user?.role}</p>
            </div>
            <button type="button" onClick={handleLogout} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50">
              <LogOut aria-hidden="true" size={16} /> <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>
        <Outlet />
      </div>
    </div>
  );
};

export default ReceptionLayout;
