import { useEffect, useState } from 'react';
import { Clock3, Monitor, Users } from 'lucide-react';
import LiveStatusBadge from '../../components/common/LiveStatusBadge.jsx';
import useSocketConnection from '../../hooks/useSocketConnection.js';
import { getDepartments } from '../../services/departmentService.js';
import { getPublicQueueStatus } from '../../services/queueService.js';
import {
  getSocket,
  joinPublicDisplay,
  leavePublicDisplay,
} from '../../services/socketService.js';

const QueueStatus = () => {
  const socketStatus = useSocketConnection();
  const [departments, setDepartments] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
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
      setError(requestError.response?.data?.message || 'Unable to load queue status.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    joinPublicDisplay();
    const socket = getSocket();
    const refresh = () => load();
    socket.on('queue:updated', refresh);
    socket.on('counter:updated', refresh);
    return () => {
      socket.off('queue:updated', refresh);
      socket.off('counter:updated', refresh);
      leavePublicDisplay();
    };
  }, []);

  return (
    <main className="mx-auto max-w-5xl px-4 pb-24 pt-5 sm:px-6 sm:pb-8">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">Live status</p>
          <h1 className="mt-2 text-2xl font-bold">Department queues</h1>
        </div>
        <LiveStatusBadge status={socketStatus} />
      </div>
      {error && <p className="mt-4 rounded-lg bg-error/10 px-4 py-3 text-sm text-error" role="alert">{error}</p>}
      {loading ? (
        <p className="mt-6 text-sm text-slate-500" role="status">Loading live queues…</p>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {departments.map((department) => {
            const status = statuses[department._id];
            const serving = status?.nowServing?.[0];
            return (
              <article key={department._id} className="rounded-xl border border-slate-200 bg-cards p-5">
                <div className="flex items-start justify-between gap-3">
                  <div><p className="font-bold">{department.name}</p><p className="text-xs text-slate-500">{department.code}</p></div>
                  {department.acceptingTokens === false && <span className="rounded-full bg-error/10 px-2 py-1 text-xs font-semibold text-error">Paused</span>}
                </div>
                {serving ? (
                  <div className="mt-4 flex items-center gap-3 rounded-lg bg-primary/10 p-3 text-primary">
                    <Monitor aria-hidden="true" size={20} />
                    <div><p className="text-xs font-semibold uppercase">Now {serving.status.toLowerCase()}</p><p className="text-2xl font-black">{serving.tokenNumber}</p></div>
                  </div>
                ) : (
                  <p className="mt-4 rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">No active call</p>
                )}
                <div className="mt-4 flex gap-5 text-sm text-slate-600">
                  <span className="inline-flex items-center gap-1"><Users aria-hidden="true" size={16} /> {status?.waitingCount ?? 0} waiting</span>
                  <span className="inline-flex items-center gap-1"><Clock3 aria-hidden="true" size={16} /> {status?.estimatedWaitMinutes ?? 0} min est.</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
};
export default QueueStatus;
