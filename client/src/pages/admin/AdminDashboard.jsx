import { useEffect, useState } from 'react';
import { Building2, Gauge, UsersRound } from 'lucide-react';
import { getDepartments } from '../../services/departmentService.js';
import { getCounters } from '../../services/counterService.js';
import { getStaff } from '../../services/adminService.js';

const StatCard = ({ icon: Icon, label, value, color }) => (
  <article className="rounded-xl border border-slate-200 bg-cards p-5">
    <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-lg ${color}`}>
      <Icon aria-hidden="true" size={20} />
    </div>
    <p className="text-3xl font-bold text-secondary">{value}</p>
    <p className="mt-1 text-sm text-slate-500">{label}</p>
  </article>
);

const AdminDashboard = () => {
  const [counts, setCounts] = useState({ departments: 0, counters: 0, staff: 0 });
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([getDepartments(), getCounters(), getStaff()])
      .then(([departments, counters, staff]) => {
        setCounts({
          departments: departments.length,
          counters: counters.filter((counter) => counter.isActive).length,
          staff: staff.length,
        });
      })
      .catch((requestError) => {
        setError(requestError.response?.data?.message || 'Unable to load admin overview.');
      });
  }, []);

  return (
    <main className="p-6 lg:p-8">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">Operations</p>
        <h1 className="mt-2 text-2xl font-bold">Admin overview</h1>
      </div>
      {error && <p className="mt-5 rounded-lg bg-error/10 px-4 py-3 text-sm text-error" role="alert">{error}</p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard icon={Building2} label="Total departments" value={counts.departments} color="bg-primary/10 text-primary" />
        <StatCard icon={Gauge} label="Active counters" value={counts.counters} color="bg-success/10 text-success" />
        <StatCard icon={UsersRound} label="Staff and reception" value={counts.staff} color="bg-warning/10 text-warning" />
      </div>
    </main>
  );
};

export default AdminDashboard;
