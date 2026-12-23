import { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import StatusBadge from '../../components/tokens/StatusBadge.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { getCounters, toggleCounterAvailability } from '../../services/counterService.js';
import { getDepartmentQueue, callNextPatient, startServing, completeTicket, markNoShow } from '../../services/queueService.js';
import { getTickets, recallTicket } from '../../services/ticketService.js';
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
  const [noShowTickets, setNoShowTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState('');
  const [error, setError] = useState('');
  const [remarks, setRemarks] = useState('');
  const [now, setNow] = useState(Date.now());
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
        const [departmentQueue, completedTickets, noShowQueue] = await Promise.all([
          getDepartmentQueue(departmentId),
          getTickets({ departmentId, queueDate: today(), status: 'COMPLETED' }),
          getTickets({ departmentId, queueDate: today(), status: 'NO_SHOW' }),
        ]);
        setQueue(departmentQueue);
        setRecent(completedTickets.filter((ticket) => ticket.counterId?._id === assigned._id));
        setNoShowTickets(noShowQueue);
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
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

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
    () => queue.find((ticket) => ticket.counterId?._id === counter?._id && ['CALLED', 'RECALLED', 'SERVING'].includes(ticket.status)),
    [queue, counter],
  );
  const graceCountdown = useMemo(() => {
    if (!activeTicket || !['CALLED', 'RECALLED'].includes(activeTicket.status) || !activeTicket.calledAt) return null;
    const graceMinutes = activeTicket.departmentId?.noShowGraceMinutes ?? counter?.departmentId?.noShowGraceMinutes ?? 2;
    const remainingMs = (graceMinutes * 60 * 1000) - (now - new Date(activeTicket.calledAt).getTime());
    const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
    return {
      seconds: remainingSeconds,
      label: `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`,
    };
  }, [activeTicket, counter, now]);
  const counterHasActiveTicket = Boolean(activeTicket);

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
              {graceCountdown && (
                <div className="mt-5 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-warning">No-show grace countdown</p>
                  <p className="mt-1 text-3xl font-black tabular-nums text-secondary" aria-live="polite">
                    {graceCountdown.label}
                  </p>
                </div>
              )}
              <div className="mt-5 flex flex-wrap gap-2">
                {['CALLED', 'RECALLED'].includes(activeTicket.status) && (
                  <button type="button" onClick={() => runAction('start', () => startServing(activeTicket._id))} disabled={Boolean(actionLoading)} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white">
                    Start Serving
                  </button>
                )}
                {activeTicket.status === 'CALLED' && (
                  <button
                    type="button"
                    onClick={() => runAction('recall', () => recallTicket(activeTicket._id, { counterId: counter._id, remarks }).then(() => setRemarks('')))}
                    disabled={Boolean(actionLoading)}
                    className="rounded-lg border border-primary px-4 py-2.5 text-sm font-semibold text-primary"
                  >
                    Recall Again
                  </button>
                )}
                {['CALLED', 'RECALLED'].includes(activeTicket.status) && (
                  <button
                    type="button"
                    onClick={() => runAction('no-show', () => markNoShow(activeTicket._id, remarks).then(() => setRemarks('')))}
                    disabled={Boolean(actionLoading) || (graceCountdown?.seconds ?? 0) > 0}
                    className="rounded-lg border border-error/40 px-4 py-2.5 text-sm font-semibold text-error disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Mark No-Show
                  </button>
                )}
                {activeTicket.status === 'SERVING' && (
                  <button type="button" onClick={() => runAction('complete', () => completeTicket(activeTicket._id))} disabled={Boolean(actionLoading)} className="rounded-lg bg-success px-4 py-2.5 text-sm font-semibold text-white">
                    Complete Consultation
                  </button>
                )}
              </div>
              {['CALLED', 'RECALLED'].includes(activeTicket.status) && (
                <div className="mt-4">
                  <label htmlFor="no-show-remarks" className="mb-1.5 block text-sm font-medium">Optional remarks</label>
                  <input
                    id="no-show-remarks"
                    value={remarks}
                    onChange={(event) => setRemarks(event.target.value)}
                    placeholder="Reason or staff note"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary"
                  />
                  {graceCountdown?.seconds > 0 && (
                    <p className="mt-2 text-xs text-slate-500">Mark No-Show will unlock when the countdown reaches 00:00.</p>
                  )}
                </div>
              )}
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold">No-Show Queue</h2>
            <p className="mt-1 text-xs text-slate-500">Today's no-show tickets for this department</p>
          </div>
          {counterHasActiveTicket && (
            <p className="rounded-lg bg-warning/10 px-3 py-2 text-xs font-semibold text-warning">
              Recall is unavailable while this counter has an active ticket.
            </p>
          )}
        </div>
        <div className="mt-4 divide-y divide-slate-100">
          {noShowTickets.map((ticket) => (
            <div key={ticket._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-bold text-primary">{ticket.tokenNumber}</p>
                <p className="text-sm text-slate-500">{ticket.patientName}</p>
              </div>
              <button
                type="button"
                onClick={() => runAction('recall-no-show', () => recallTicket(ticket._id, { counterId: counter._id, remarks }).then(() => setRemarks('')))}
                disabled={Boolean(actionLoading) || counterHasActiveTicket}
                title={counterHasActiveTicket ? 'Complete or clear the active ticket before recalling another patient.' : 'Recall this no-show ticket'}
                className="rounded-lg border border-primary px-3 py-2 text-xs font-semibold text-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                Recall
              </button>
            </div>
          ))}
          {noShowTickets.length === 0 && <p className="py-6 text-center text-sm text-slate-500">No no-show tickets today.</p>}
        </div>
      </section>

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
