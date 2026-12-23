import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Clock3, MapPin, Monitor } from 'lucide-react';
import LiveStatusBadge from '../../components/common/LiveStatusBadge.jsx';
import StatusBadge from '../../components/tokens/StatusBadge.jsx';
import useSocketConnection from '../../hooks/useSocketConnection.js';
import {
  getSocket,
  joinDepartmentRoom,
  joinTicketRoom,
  leaveDepartmentRoom,
  leaveTicketRoom,
} from '../../services/socketService.js';
import { cancelTicket, getMyTickets } from '../../services/ticketService.js';
import { getPublicQueueStatus } from '../../services/queueService.js';

const MyToken = () => {
  const location = useLocation();
  const socketStatus = useSocketConnection();
  const [tickets, setTickets] = useState([]);
  const [currentStatus, setCurrentStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setTickets(await getMyTickets());
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load tickets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const activeTicket = useMemo(() => {
    const activeStatuses = ['WAITING', 'CALLED', 'RECALLED', 'SERVING', 'NO_SHOW'];
    if (location.state?.ticketId) {
      const selected = tickets.find((ticket) => ticket._id === location.state.ticketId);
      if (selected) return selected;
    }
    return tickets.find((ticket) => activeStatuses.includes(ticket.status))
      || tickets.find((ticket) => ticket.status === 'COMPLETED');
  }, [tickets, location.state]);

  useEffect(() => {
    if (!activeTicket?.departmentId?._id) {
      setCurrentStatus(null);
      return;
    }
    getPublicQueueStatus(activeTicket.departmentId._id)
      .then(setCurrentStatus)
      .catch(() => setCurrentStatus(null));
  }, [activeTicket]);

  useEffect(() => {
    if (!activeTicket) return undefined;
    const departmentId = activeTicket.departmentId?._id || activeTicket.departmentId;
    joinDepartmentRoom(departmentId);
    joinTicketRoom(activeTicket._id);
    const socket = getSocket();
    const refresh = () => load();
    socket.on('ticket:updated', refresh);
    socket.on('queue:updated', refresh);
    socket.on('counter:updated', refresh);
    return () => {
      socket.off('ticket:updated', refresh);
      socket.off('queue:updated', refresh);
      socket.off('counter:updated', refresh);
      leaveDepartmentRoom(departmentId);
      leaveTicketRoom(activeTicket._id);
    };
  }, [activeTicket?._id]);

  const handleCancel = async () => {
    if (!activeTicket || !window.confirm(`Cancel ticket ${activeTicket.tokenNumber}?`)) return;
    setError('');
    try {
      await cancelTicket(activeTicket._id);
      await load();
    } catch (requestError) {
      setError(requestError.response?.status === 409
        ? 'This ticket status changed and can no longer be cancelled.'
        : requestError.response?.data?.message || 'Unable to cancel the ticket.');
    }
  };

  const pastTickets = tickets.filter((ticket) => ['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(ticket.status));
  const currentlyServing = currentStatus?.nowServing?.[0];

  return (
    <main className="mx-auto max-w-5xl px-4 pb-24 pt-5 sm:px-6 sm:pb-8">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">My ticket</p>
          <h1 className="mt-2 text-2xl font-bold">Queue tracking</h1>
        </div>
        <LiveStatusBadge status={socketStatus} />
      </div>
      {error && <p className="mt-4 rounded-lg bg-error/10 px-4 py-3 text-sm text-error" role="alert">{error}</p>}
      {loading ? (
        <p className="mt-6 text-sm text-slate-500" role="status">Loading tickets…</p>
      ) : activeTicket ? (
        <section className="mt-5 rounded-2xl border border-slate-200 bg-cards p-5 shadow-sm sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-5xl font-black text-primary">{activeTicket.tokenNumber}</p>
              <p className="mt-3 font-semibold">{activeTicket.departmentId?.name}</p>
            </div>
            <StatusBadge status={activeTicket.status} />
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <article className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">Queue position</p>
              <p className="mt-1 text-2xl font-bold">{activeTicket.status === 'WAITING' ? activeTicket.queuePosition : 0}</p>
            </article>
            <article className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">Estimated wait</p>
              <p className="mt-1 text-2xl font-bold">{activeTicket.status === 'WAITING' ? `${activeTicket.estimatedWaitMinutes ?? 0} min` : '—'}</p>
            </article>
            <article className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">Counter</p>
              <p className="mt-1 font-bold">{activeTicket.counterId ? `${activeTicket.counterId.counterName} · ${activeTicket.counterId.counterNumber}` : 'Not assigned'}</p>
            </article>
          </div>
          {currentlyServing && (
            <p className="mt-5 flex items-center gap-2 rounded-lg bg-primary/10 px-4 py-3 text-sm font-semibold text-primary">
              <Monitor aria-hidden="true" size={17} /> Now {currentlyServing.status.toLowerCase()}: {currentlyServing.tokenNumber}
            </p>
          )}
          {activeTicket.status === 'RECALLED' && (
            <p className="mt-5 flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm font-bold text-warning">
              <MapPin aria-hidden="true" size={17} />
              You have been recalled. Please proceed promptly to {activeTicket.counterId ? `Counter ${activeTicket.counterId.counterNumber}` : 'your assigned counter'}.
            </p>
          )}
          {activeTicket.status === 'NO_SHOW' && (
            <p className="mt-5 rounded-lg border border-error/30 bg-error/10 px-4 py-3 text-sm font-semibold text-error">
              This ticket is marked NO_SHOW. Please check with reception or the staff at your department.
            </p>
          )}
          {activeTicket.status === 'WAITING' && (
            <button type="button" onClick={handleCancel} className="mt-5 rounded-lg border border-error/30 px-4 py-2.5 text-sm font-semibold text-error">
              Cancel token
            </button>
          )}
        </section>
      ) : (
        <section className="mt-5 rounded-xl border border-dashed border-slate-300 bg-cards p-8 text-center">
          <Clock3 aria-hidden="true" size={28} className="mx-auto text-slate-400" />
          <p className="mt-3 font-semibold">No active ticket</p>
          <p className="mt-1 text-sm text-slate-500">Join a department queue to create a ticket.</p>
        </section>
      )}
      {pastTickets.length > 0 && (
        <section className="mt-6">
          <h2 className="font-bold">Past tickets</h2>
          <div className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-cards px-4">
            {pastTickets.map((ticket) => (
              <div key={ticket._id} className="flex items-center justify-between py-4">
                <div><p className="font-bold">{ticket.tokenNumber}</p><p className="mt-1 text-sm text-slate-500">{ticket.departmentId?.name}</p></div>
                <StatusBadge status={ticket.status} />
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
};
export default MyToken;
