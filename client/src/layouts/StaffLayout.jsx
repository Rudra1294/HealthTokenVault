import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getCounters } from '../services/counterService.js';

const StaffLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [assignedCounter, setAssignedCounter] = useState(null);

  useEffect(() => {
    if (!user) return;
    getCounters()
      .then((counters) => {
        const assigned = counters.find((counter) => {
          const assignedId = counter.assignedStaffId?._id || counter.assignedStaffId?.id || counter.assignedStaffId;
          return String(assignedId) === String(user._id || user.id);
        });
        setAssignedCounter(assigned || null);
      })
      .catch(() => setAssignedCounter(null));
  }, [user]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-background text-secondary">
      <header className="flex min-h-16 items-center justify-between border-b border-slate-200 bg-cards px-5 py-3 lg:px-8">
        <div className="flex items-center gap-5">
          <NavLink to="/staff" className="font-bold text-secondary">HealthTokenVault</NavLink>
          {assignedCounter && (
            <span className="hidden rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary sm:inline">
              {assignedCounter.departmentId?.name || 'Department'} · Counter {assignedCounter.counterNumber}
            </span>
          )}
        </div>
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
      <nav className="border-b border-slate-200 bg-cards px-5 lg:px-8">
        <NavLink
          to="/staff"
          end
          className={({ isActive }) => `inline-flex items-center gap-2 border-b-2 px-1 py-3 text-sm font-semibold ${isActive ? 'border-primary text-primary' : 'border-transparent text-slate-500'}`}
        >
          <LayoutDashboard aria-hidden="true" size={16} /> Counter dashboard
        </NavLink>
      </nav>
      <Outlet />
    </div>
  );
};

export default StaffLayout;
