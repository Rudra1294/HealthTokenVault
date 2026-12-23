import { useEffect, useMemo, useState } from 'react';
import LiveStatusBadge from '../../components/common/LiveStatusBadge.jsx';
import useSocketConnection from '../../hooks/useSocketConnection.js';
import { getDepartments } from '../../services/departmentService.js';
import { getPublicQueueStatus } from '../../services/queueService.js';
import {
  getSocket,
  joinPublicDisplay,
  leavePublicDisplay,
} from '../../services/socketService.js';

const PublicDisplay = () => {
  const socketStatus = useSocketConnection();
  const [departments, setDepartments] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [departmentId, setDepartmentId] = useState('');
  const [clock, setClock] = useState(new Date());
  const [error, setError] = useState('');

  const load = async () => {
    setError('');
    try {
      const items = await getDepartments({ activeOnly: 'true' });
      setDepartments(items);
      const entries = await Promise.all(items.map(async (department) => {
        try {
          return [department._id, await getPublicQueueStatus(department._id)];
        } catch {
          return [department._id, null];
        }
      }));
      setStatuses(Object.fromEntries(entries));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load queue information.');
    }
  };

  useEffect(() => {
    load();
    joinPublicDisplay();
    const socket = getSocket();
    const refresh = () => load();
    socket.on('queue:updated', refresh);
    socket.on('counter:updated', refresh);
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => {
      socket.off('queue:updated', refresh);
      socket.off('counter:updated', refresh);
      leavePublicDisplay();
      window.clearInterval(timer);
    };
  }, []);

  const visibleDepartments = useMemo(
    () => departmentId
      ? departments.filter((department) => department._id === departmentId)
      : departments,
    [departments, departmentId],
  );

  const servingCards = visibleDepartments.flatMap((department) => {
    const status = statuses[department._id];
    return (status?.nowServing || []).map((ticket) => ({
      ...ticket,
      departmentName: department.name,
      departmentCode: department.code,
    }));
  });
  const recentCards = visibleDepartments.flatMap((department) => {
    const status = statuses[department._id];
    return (status?.recentlyCalled || []).map((ticket) => ({
      ...ticket,
      departmentName: department.name,
    }));
  }).slice(0, 8);

  return (
    <main className="min-h-screen bg-secondary text-white">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-secondary px-5 py-4 lg:px-8">
        <div>
          <p className="text-lg font-black tracking-wide">HealthTokenVault</p>
          <p className="text-xs text-slate-400">Public waiting display</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-xl font-bold tabular-nums">{clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</p>
            <p className="text-xs text-slate-400">{clock.toLocaleDateString()}</p>
          </div>
          <LiveStatusBadge status={socketStatus} />
        </div>
      </header>

      <div className="px-5 py-5 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-bold">Now serving</h1>
          <select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} className="rounded-lg border border-white/20 bg-secondary px-3 py-2 text-sm text-white outline-none">
            <option value="">All departments</option>
            {departments.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
          </select>
        </div>

        {error && <p className="mt-4 rounded-lg bg-error/20 px-4 py-3 text-sm text-white" role="alert">{error}</p>}

        <section className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {servingCards.map((ticket) => (
            <article key={`${ticket.tokenNumber}-${ticket.status}`} className={`relative overflow-hidden rounded-2xl border p-6 ${ticket.status === 'RECALLED' ? 'border-warning bg-warning/20 ring-2 ring-warning/40' : ticket.status === 'CALLED' ? 'border-warning/70 bg-warning/10' : 'border-primary/70 bg-primary/10'}`}>
              {['CALLED', 'RECALLED'].includes(ticket.status) && <span className="absolute right-4 top-4 h-3 w-3 animate-pulse rounded-full bg-warning" aria-hidden="true" />}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-300">{ticket.departmentName} · {ticket.departmentCode}</p>
                  <p className="mt-3 text-6xl font-black tracking-tight">{ticket.tokenNumber}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-black ${ticket.status === 'RECALLED' ? 'bg-warning text-secondary ring-2 ring-warning/50' : ticket.status === 'CALLED' ? 'bg-warning text-secondary' : 'bg-primary text-white'}`}>{ticket.status}</span>
              </div>
              <p className="mt-5 text-lg font-bold">{ticket.counter?.counterName || 'Counter'} · {ticket.counter?.counterNumber ?? '—'}</p>
            </article>
          ))}
          {servingCards.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/20 p-10 text-center text-slate-400 md:col-span-2 xl:col-span-3">
              No active calls
            </div>
          )}
        </section>

        <section className="mt-6">
          <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-slate-400">Recently called</h2>
          <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
            {recentCards.map((ticket, index) => (
              <article key={`${ticket.tokenNumber}-${index}`} className={`min-w-48 rounded-xl border px-4 py-3 ${ticket.status === 'RECALLED' ? 'border-warning/70 bg-warning/15' : 'border-white/10 bg-white/5'}`}>
                <p className="text-2xl font-black">{ticket.tokenNumber}</p>
                <p className="mt-1 text-xs text-slate-400">{ticket.departmentName}</p>
                <p className="mt-1 text-sm font-semibold">{ticket.status} · {ticket.counter?.counterName || 'Counter'} {ticket.counter?.counterNumber ?? ''}</p>
              </article>
            ))}
            {recentCards.length === 0 && <p className="text-sm text-slate-500">No recent calls</p>}
          </div>
        </section>

        <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {visibleDepartments.map((department) => {
            const status = statuses[department._id];
            return (
              <article key={department._id} className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="font-bold">{department.name}</p>
                <div className="mt-3 flex justify-between text-sm text-slate-300">
                  <span>Waiting: <strong className="text-white">{status?.waitingCount ?? 0}</strong></span>
                  <span>Est.: <strong className="text-white">{status?.estimatedWaitMinutes ?? 0} min</strong></span>
                </div>
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
};
export default PublicDisplay;
