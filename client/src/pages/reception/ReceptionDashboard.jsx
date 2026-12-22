import { useCallback, useEffect, useMemo, useState } from 'react';
import { Printer, RefreshCw, Search } from 'lucide-react';
import StatusBadge from '../../components/tokens/StatusBadge.jsx';
import PrintableTokenCard from '../../components/tokens/PrintableTokenCard.jsx';
import { getDepartments } from '../../services/departmentService.js';
import { cancelTicket, getTickets } from '../../services/ticketService.js';
import { getDepartmentQueue } from '../../services/queueService.js';
import LiveStatusBadge from '../../components/common/LiveStatusBadge.jsx';
import useSocketConnection from '../../hooks/useSocketConnection.js';
import {
  getSocket,
  joinDepartmentRoom,
  leaveDepartmentRoom,
} from '../../services/socketService.js';

const today = () => new Date().toISOString().slice(0, 10);

const ReceptionDashboard = () => {
  const [departments, setDepartments] = useState([]);
  const [departmentId, setDepartmentId] = useState('');
  const [tickets, setTickets] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [printedTicket, setPrintedTicket] = useState(null);
  const socketStatus = useSocketConnection();

  useEffect(() => {
    getDepartments()
      .then((items) => setDepartments(items))
      .catch((requestError) => setError(requestError.response?.data?.message || 'Unable to load departments.'));
  }, []);

  const loadQueue = useCallback(async (id = departmentId) => {
    setLoading(true);
    setError('');
    try {
      if (id) {
        setTickets(await getDepartmentQueue(id));
      } else {
        setTickets(await getTickets({ queueDate: today() }));
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load the queue.');
    } finally {
      setLoading(false);
    }
  }, [departmentId]);

  useEffect(() => {
    loadQueue('');
  }, []);

  useEffect(() => {
    if (!departmentId) return undefined;

    joinDepartmentRoom(departmentId);
    const socket = getSocket();
    const handleQueueUpdate = () => loadQueue(departmentId);
    const handleCounterUpdate = () => loadQueue(departmentId);
    socket.on('queue:updated', handleQueueUpdate);
    socket.on('counter:updated', handleCounterUpdate);

    return () => {
      socket.off('queue:updated', handleQueueUpdate);
      socket.off('counter:updated', handleCounterUpdate);
      leaveDepartmentRoom(departmentId);
    };
  }, [departmentId, loadQueue]);

  const filteredTickets = useMemo(() => {
    const term = search.trim().toLowerCase();
    return [...tickets]
      .filter((ticket) => !term || ticket.tokenNumber?.toLowerCase().includes(term))
      .sort((a, b) => (a.sequenceNumber || 0) - (b.sequenceNumber || 0));
  }, [tickets, search]);

  const counts = useMemo(() => ({
    waiting: tickets.filter((ticket) => ticket.status === 'WAITING').length,
    active: tickets.filter((ticket) => ['CALLED', 'SERVING'].includes(ticket.status)).length,
    completed: tickets.filter((ticket) => ticket.status === 'COMPLETED').length,
  }), [tickets]);

  const handleCancel = async (ticket) => {
    if (!window.confirm(`Cancel ticket ${ticket.tokenNumber}?`)) return;
    setError('');
    try {
      await cancelTicket(ticket._id);
      await loadQueue();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to cancel the ticket.');
    }
  };

  const openPrintable = (ticket) => {
    setPrintedTicket({
      ...ticket,
      departmentName: ticket.departmentId?.name,
    });
  };

  return (
    <main className="p-6 lg:p-8">
      {printedTicket ? (
        <PrintableTokenCard
          ticket={printedTicket}
          departmentName={printedTicket.departmentName}
          onClose={() => setPrintedTicket(null)}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">Daily operations</p>
              <h1 className="mt-2 text-2xl font-bold">Active queues</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <LiveStatusBadge status={socketStatus} />
              <select value={departmentId} onChange={(event) => { setDepartmentId(event.target.value); loadQueue(event.target.value); }} className="rounded-lg border border-slate-300 bg-cards px-3 py-2.5 text-sm outline-none focus:border-primary">
                <option value="">All departments</option>
                {departments.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
              </select>
              <button type="button" onClick={() => loadQueue()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-cards px-3 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-60">
                <RefreshCw aria-hidden="true" size={16} className={loading ? 'animate-spin' : ''} /> Refresh
              </button>
            </div>
          </div>

          {error && <p className="mt-5 rounded-lg bg-error/10 px-4 py-3 text-sm text-error" role="alert">{error}</p>}

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <article className="rounded-xl border border-slate-200 bg-cards p-4"><p className="text-2xl font-bold">{counts.waiting}</p><p className="text-sm text-slate-500">Waiting</p></article>
            <article className="rounded-xl border border-slate-200 bg-cards p-4"><p className="text-2xl font-bold">{counts.active}</p><p className="text-sm text-slate-500">Called / serving</p></article>
            <article className="rounded-xl border border-slate-200 bg-cards p-4"><p className="text-2xl font-bold">{counts.completed}</p><p className="text-sm text-slate-500">Completed today</p></article>
          </div>

          <div className="mt-6">
            <label className="relative block max-w-md">
              <Search aria-hidden="true" size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by token number" className="w-full rounded-lg border border-slate-300 bg-cards py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary" />
            </label>
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-cards">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Token</th><th className="px-4 py-3">Patient</th><th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Entry</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Counter</th>
                  <th className="px-4 py-3">Wait / created</th><th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTickets.map((ticket) => (
                  <tr key={ticket._id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-4 font-bold text-primary">{ticket.tokenNumber}</td>
                    <td className="px-4 py-4 font-medium">{ticket.patientName}</td>
                    <td className="px-4 py-4 text-slate-600">{ticket.patientPhone || '—'}</td>
                    <td className="px-4 py-4"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold">{ticket.entryMethod}</span></td>
                    <td className="px-4 py-4"><StatusBadge status={ticket.status} /></td>
                    <td className="px-4 py-4">{ticket.counterId?.counterName || '—'}</td>
                    <td className="px-4 py-4">{ticket.estimatedWaitMinutes ?? '—'} min / {ticket.createdAt ? new Date(ticket.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                    <td className="px-4 py-4">
                      <div className="flex gap-2">
                        {ticket.status === 'WAITING' && (
                          <button type="button" onClick={() => handleCancel(ticket)} className="rounded-lg border border-error/30 px-3 py-1.5 text-xs font-semibold text-error">Cancel</button>
                        )}
                        <button type="button" onClick={() => openPrintable(ticket)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold">
                          <Printer aria-hidden="true" size={14} /> Ticket
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!loading && filteredTickets.length === 0 && <p className="p-6 text-center text-sm text-slate-500">No tickets found.</p>}
          </div>
        </>
      )}
    </main>
  );
};

export default ReceptionDashboard;
