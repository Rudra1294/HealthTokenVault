import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Building2, Gauge, RefreshCw, UsersRound } from 'lucide-react';
import { getDepartments } from '../../services/departmentService.js';
import { getCounters } from '../../services/counterService.js';
import { getStaff } from '../../services/adminService.js';
import {
  getDashboardStats,
  getDepartmentStats,
  getWaitingTimeStats,
} from '../../services/analyticsService.js';

const today = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const SummaryCard = ({ icon: Icon, label, value, color }) => (
  <article className="rounded-xl border border-slate-200 bg-cards p-5">
    <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-lg ${color}`}>
      <Icon aria-hidden="true" size={20} />
    </div>
    <p className="text-3xl font-bold text-secondary">{value}</p>
    <p className="mt-1 text-sm text-slate-500">{label}</p>
  </article>
);

const KpiCard = ({ label, value, subtitle, color }) => (
  <article className="rounded-xl border border-slate-200 bg-cards p-5">
    <p className="text-sm font-medium text-slate-500">{label}</p>
    <p className={`mt-2 text-3xl font-bold ${color}`}>{value}</p>
    {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
  </article>
);

const ChartPanel = ({ title, data, children, emptyMessage }) => (
  <section className="rounded-xl border border-slate-200 bg-cards p-5">
    <h3 className="font-bold">{title}</h3>
    {data.length === 0 ? (
      <p className="flex min-h-64 items-center justify-center text-sm text-slate-500">{emptyMessage}</p>
    ) : (
      <div className="mt-4 h-72 w-full">{children}</div>
    )}
  </section>
);

const AdminDashboard = () => {
  const [counts, setCounts] = useState({ departments: 0, counters: 0, staff: 0 });
  const [overview, setOverview] = useState(null);
  const [departmentStats, setDepartmentStats] = useState([]);
  const [counterPerformance, setCounterPerformance] = useState([]);
  const [waitingTime, setWaitingTime] = useState(null);
  const [dateMode, setDateMode] = useState('today');
  const [selectedDate, setSelectedDate] = useState(today);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const queueDate = dateMode === 'all' ? 'all' : dateMode === 'custom' ? selectedDate : today();
    try {
      const [departments, counters, staff, dashboard, departmentData, waitingData] = await Promise.all([
        getDepartments(),
        getCounters(),
        getStaff(),
        getDashboardStats(queueDate),
        getDepartmentStats(queueDate),
        getWaitingTimeStats(queueDate),
      ]);
      setCounts({
        departments: departments.length,
        counters: counters.filter((counter) => counter.isActive).length,
        staff: staff.length,
      });
      setOverview(dashboard);
      setDepartmentStats(departmentData.departments || []);
      setCounterPerformance(departmentData.counterPerformance || []);
      setWaitingTime(waitingData);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load admin analytics.');
    } finally {
      setLoading(false);
    }
  }, [dateMode, selectedDate]);

  useEffect(() => {
    load();
  }, [load]);

  const volumeData = departmentStats.map((department) => ({
    name: department.name,
    Served: department.served,
    Waiting: department.waiting,
    'No-Show': department.noShow,
  }));
  const timingData = (waitingTime?.departments || []).map((department) => ({
    name: department.name,
    'Avg Wait (min)': department.averageWaitMinutes,
    'Avg Service (min)': department.averageServiceMinutes,
  }));
  const noTicketData = !loading && overview?.totalTickets === 0;

  return (
    <main className="p-6 lg:p-8">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">Operations</p>
        <h1 className="mt-2 text-2xl font-bold">Admin overview</h1>
      </div>
      {error && <p className="mt-5 rounded-lg bg-error/10 px-4 py-3 text-sm text-error" role="alert">{error}</p>}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard icon={Building2} label="Total departments" value={counts.departments} color="bg-primary/10 text-primary" />
        <SummaryCard icon={Gauge} label="Active counters" value={counts.counters} color="bg-success/10 text-success" />
        <SummaryCard icon={UsersRound} label="Staff and reception" value={counts.staff} color="bg-warning/10 text-warning" />
      </div>

      <section className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">Performance</p>
            <h2 className="mt-1 text-xl font-bold">Queue Analytics</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-300 bg-cards p-1" aria-label="Analytics date range">
              <button
                type="button"
                onClick={() => setDateMode('today')}
                aria-pressed={dateMode === 'today'}
                className={`rounded-md px-3 py-2 text-sm font-semibold ${dateMode === 'today' ? 'bg-primary text-white' : 'text-slate-600'}`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setDateMode('all')}
                aria-pressed={dateMode === 'all'}
                className={`rounded-md px-3 py-2 text-sm font-semibold ${dateMode === 'all' ? 'bg-primary text-white' : 'text-slate-600'}`}
              >
                All Time
              </button>
            </div>
            <label className="sr-only" htmlFor="analytics-date">Select analytics date</label>
            <input
              id="analytics-date"
              type="date"
              value={selectedDate}
              onChange={(event) => {
                setSelectedDate(event.target.value);
                setDateMode('custom');
              }}
              className="rounded-lg border border-slate-300 bg-cards px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-cards px-3 py-2 text-sm font-semibold disabled:opacity-60"
            >
              <RefreshCw aria-hidden="true" size={15} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>

        {loading && <p className="mt-5 text-sm text-slate-500" role="status">Loading queue analytics…</p>}
        {!loading && !error && noTicketData ? (
          <p className="mt-5 rounded-xl border border-dashed border-slate-300 bg-cards p-6 text-center text-sm text-slate-500">
            No ticket data is available for this date range.
          </p>
        ) : (
          <>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard label="Total Patients Served" value={overview?.totalServed ?? '—'} color="text-success" />
              <KpiCard label="Average Wait Time (min)" value={overview?.averageWaitMinutes ?? '—'} color="text-primary" />
              <KpiCard label="Average Service Duration (min)" value={overview?.averageServiceMinutes ?? '—'} color="text-secondary" />
              <KpiCard
                label="No-Show Rate (%)"
                value={overview?.noShowRate ?? '—'}
                subtitle={`${overview?.noShowCount ?? 0} no-shows / ${overview?.calledTickets ?? 0} called`}
                color="text-error"
              />
            </div>

            <div className="mt-5 grid gap-5 xl:grid-cols-2">
              <ChartPanel title="Department Patient Volume" data={volumeData} emptyMessage="No department ticket data for this range.">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={volumeData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Served" fill="#16A34A" />
                    <Bar dataKey="Waiting" fill="#F59E0B" />
                    <Bar dataKey="No-Show" fill="#DC2626" />
                  </BarChart>
                </ResponsiveContainer>
              </ChartPanel>
              <ChartPanel title="Wait vs. Service Time by Department" data={timingData} emptyMessage="No timing data for this range.">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timingData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Avg Wait (min)" fill="#2563EB" />
                    <Bar dataKey="Avg Service (min)" fill="#0F172A" />
                  </BarChart>
                </ResponsiveContainer>
              </ChartPanel>
            </div>

            <section className="mt-5 rounded-xl border border-slate-200 bg-cards p-5">
              <h3 className="font-bold">Counter Performance</h3>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Counter</th>
                      <th className="px-4 py-3">Department</th>
                      <th className="px-4 py-3">Assigned staff</th>
                      <th className="px-4 py-3">Patients served</th>
                      <th className="px-4 py-3">Avg service (min)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {counterPerformance.map((counter) => (
                      <tr key={counter.counterId} className="border-b border-slate-100 last:border-0">
                        <td className="px-4 py-3 font-semibold">{counter.counterName} · {counter.counterNumber}</td>
                        <td className="px-4 py-3">{counter.departmentName || '—'}</td>
                        <td className="px-4 py-3">{counter.staffName || '—'}</td>
                        <td className="px-4 py-3">{counter.servedCount}</td>
                        <td className="px-4 py-3">{counter.averageServiceMinutes}</td>
                      </tr>
                    ))}
                    {counterPerformance.length === 0 && (
                      <tr><td colSpan="5" className="px-4 py-8 text-center text-slate-500">No counter performance data for this range.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </section>
    </main>
  );
};

export default AdminDashboard;
