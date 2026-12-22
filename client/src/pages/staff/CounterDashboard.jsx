import { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import StatusBadge from '../../components/tokens/StatusBadge.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { getCounters, toggleCounterAvailability } from '../../services/counterService.js';
import { getDepartmentQueue, callNextPatient, startServing, completeTicket } from '../../services/queueService.js';
import { getTickets } from '../../services/ticketService.js';
import LiveStatusBadge from '../../components/common/LiveStatusBadge.jsx';
import useSocketConnection from '../../hooks/useSocketConnection.js';
import {
  getSocket,
  joinCounterRoom,
  joinDepartmentRoom,
  leaveCounterRoom,
  leaveDepartmentRoom,
} from '../../services/socketService.js';

const today = () => new Date().toISOString().slice(0, 10);

const CounterDashboard = () => {
  const { user } = useAuth();
  const [counter, setCounter] = useState(null);
  const [queue, setQueue] = useState([]);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState('');
  const [error, setError] = useState('');
  const socketStatus = useSocketConnection();

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const counters = await getCounters();
      const assigned = counters.find((item) => {
        const assignedId = item.assignedStaffId?._id || item.assignedStaffId?.id || item.assignedStaffId;
        return String(assignedId) === String(user?._id || user?.id);
      });
      setCounter(assigned || null);

      if (assigned?.departmentId?._id || assigned?.departmentId) {
        const departmentId = assigned.departmentId._id || assigned.departmentId;
        const [departmentQueue, completedTickets] = await Promise.all([
          getDepartmentQueue(departmentId),
          getTickets({ departmentId, queueDate: today(), status: 'COMPLETED' }),
        ]);
        setQueue(departmentQueue);
        setRecent(completedTickets.filter((ticket) => ticket.counterId?._id === assigned._id));
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load your counter.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) load();
  }, [user]);

  useEffect(() => {
    if (!counter) return undefined;
    const departmentId = counter.departmentId?._id || counter.departmentId;
    if (!departmentId) return undefined;

    joinDepartmentRoom(departmentId);
    joinCounterRoom(counter._id);
    const socket = getSocket();
    const handleQueueUpdate = () => load();
    const handleCounterUpdate = () => load();
    socket.on('queue:updated', handleQueueUpdate);
    socket.on('counter:updated', handleCounterUpdate);

    return () => {
      socket.off('queue:updated', handleQueueUpdate);
      socket.off('counter:updated', handleCounterUpdate);
      leaveDepartmentRoom(departmentId);
      leaveCounterRoom(counter._id);
    };
  }, [counter]);

  const waiting = useMemo(
    () => queue.filter((ticket) => ticket.status === 'WAITING').sort((a, b) => a.sequenceNumber - b.sequenceNumber),
    [queue],
  );
  const activeTicket = useMemo(
    () => queue.find((ticket) => ticket.counterId?._id === counter?._id && ['CALLED', 'SERVING'].includes(ticket.status)),
    [queue, counter],
  );

  const runAction = async (actionName, action) => {
    setActionLoading(actionName);
    setError('');
    try {
      await action();
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update the queue.');
    } finally {
      setActionLoading('');
    }
  };

  const toggleAvailability = async () => {
    if (!counter) return;
    await runAction('availability', () => toggleCounterAvailability(counter._id, !counter.isAvailable));
  };

  if (loading) {
    return <main className="p-8 text-sm text-slate-500" role="status">Loading your assigned counter…</main>;
  }

  if (!counter) {
    return (
      <main className="p-6 lg:p-8">
        {error && <p className="mb-5 rounded-lg bg-error/10 px-4 py-3 text-sm text-error" role="alert">{error}</p>}
        <section className="rounded-xl border border-slate-200 bg-cards p-8 text-center">
          <h1 className="text-2xl font-bold">No counter assigned</h1>
          <p className="mt-2 text-sm text-slate-600">Ask an Admin to assign you to a counter before starting the queue.</p>
          <button type="button" onClick={load} className="mt-5 inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold">
            <RefreshCw aria-hidden="true" size={16} /> Refresh
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="p-6 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">{counter.departmentId?.name}</p>
          <h1 className="mt-2 text-2xl font-bold">{counter.counterName} · Counter {counter.counterNumber}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LiveStatusBadge status={socketStatus} />
          <button type="button" onClick={toggleAvailability} disabled={Boolean(actionLoading)} className={`rounded-full px-4 py-2 text-sm font-semibold ${counter.isAvailable ? 'bg-success/10 text-success' : 'bg-slate-100 text-slate-500'}`}>
            {counter.isAvailable ? 'Available · Pause' : 'Paused · Make available'}
          </button>
        </div>
      </div>

      {error && <p className="mt-5 rounded-lg bg-error/10 px-4 py-3 text-sm text-error" role="alert">{error}</p>}

      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-cards p-5">
          <h2 className="font-bold">Active patient</h2>
          {activeTicket ? (
            <div className="mt-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-3xl font-black text-primary">{activeTicket.tokenNumber}</p>
                  <p className="mt-2 font-semibold">{activeTicket.patientName}</p>
                </div>
                <StatusBadge status={activeTicket.status} />
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {activeTicket.status === 'CALLED' && (
                  <button type="button" onClick={() => runAction('start', () => startServing(activeTicket._id))} disabled={Boolean(actionLoading)} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white">
                    Start Serving
                  </button>
                )}
                {activeTicket.status === 'SERVING' && (
                  <button type="button" onClick={() => runAction('complete', () => completeTicket(activeTicket._id))} disabled={Boolean(actionLoading)} className="rounded-lg bg-success px-4 py-2.5 text-sm font-semibold text-white">
                    Complete Consultation
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-5 rounded-lg border border-dashed border-slate-300 p-6 text-center">
              <p className="font-semibold">Ready for next patient</p>
              <p className="mt-1 text-sm text-slate-500">Call the next person in the FIFO queue.</p>
            </div>
          )}
          <button type="button" onClick={() => runAction('call', () => callNextPatient(counter._id))} disabled={Boolean(actionLoading) || Boolean(activeTicket)} className="mt-4 w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
            Call Next Patient
          </button>
        </section>

        <section className="rounded-xl border border-slate-200 bg-cards p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Waiting queue</h2>
            <button type="button" onClick={load} className="inline-flex items-center gap-1 text-sm font-semibold text-primary"><RefreshCw aria-hidden="true" size={15} /> Refresh</button>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {waiting.map((ticket) => (
              <div key={ticket._id} className="flex items-center justify-between py-3">
                <div><p className="font-bold text-primary">{ticket.tokenNumber}</p><p className="text-sm text-slate-500">{ticket.patientName}</p></div>
                <span className="text-xs text-slate-500">#{ticket.sequenceNumber}</span>
              </div>
            ))}
            {waiting.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No waiting patients.</p>}
          </div>
        </section>
      </div>

      <section className="mt-5 rounded-xl border border-slate-200 bg-cards p-5">
        <h2 className="font-bold">Recent activity</h2>
        <div className="mt-4 divide-y divide-slate-100">
          {recent.map((ticket) => (
            <div key={ticket._id} className="flex items-center justify-between py-3">
              <div><p className="font-bold">{ticket.tokenNumber}</p><p className="text-sm text-slate-500">{ticket.patientName}</p></div>
              <StatusBadge status={ticket.status} />
            </div>
          ))}
          {recent.length === 0 && <p className="py-6 text-center text-sm text-slate-500">No completed tickets today.</p>}
        </div>
      </section>
    </main>
  );
};

export default CounterDashboard;
