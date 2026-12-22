import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Clock3, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { getDepartments } from '../../services/departmentService.js';
import { getPublicQueueStatus } from '../../services/queueService.js';
import { createTicket } from '../../services/ticketService.js';

const JoinQueue = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [departments, setDepartments] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [departmentId, setDepartmentId] = useState('');
  const [patientName, setPatientName] = useState(user?.name || '');
  const [patientPhone, setPatientPhone] = useState(user?.phone || '');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const items = await getDepartments({ activeOnly: 'true' });
        setDepartments(items);
        const liveStatuses = await Promise.all(items.map(async (department) => {
          try {
            return [department._id, await getPublicQueueStatus(department._id)];
          } catch {
            return [department._id, null];
          }
        }));
        setStatuses(Object.fromEntries(liveStatuses));
      } catch (requestError) {
        setError(requestError.response?.data?.message || 'Unable to load departments.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const selected = departments.find((department) => department._id === departmentId);
    if (!selected) {
      setError('Please select a department.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        departmentId,
        patientName: patientName.trim(),
        entryMethod: 'ONLINE',
      };
      const phone = patientPhone.trim();
      if (phone) payload.patientPhone = phone;
      const ticket = await createTicket(payload);
      navigate('/patient/my-token', { state: { ticketId: ticket._id } });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to join the queue.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 pb-24 pt-5 sm:px-6 sm:pb-8">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">Join a queue</p>
      <h1 className="mt-2 text-2xl font-bold">Choose a department</h1>
      {error && <p className="mt-4 rounded-lg bg-error/10 px-4 py-3 text-sm text-error" role="alert">{error}</p>}
      {loading ? (
        <p className="mt-6 text-sm text-slate-500" role="status">Loading departments…</p>
      ) : (
        <div className="mt-5 grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="grid gap-3 sm:grid-cols-2">
            {departments.map((department) => {
              const status = statuses[department._id];
              const paused = department.acceptingTokens === false;
              return (
                <button
                  key={department._id}
                  type="button"
                  disabled={paused}
                  onClick={() => setDepartmentId(department._id)}
                  className={`rounded-xl border p-4 text-left ${departmentId === department._id ? 'border-primary ring-2 ring-primary/15' : 'border-slate-200'} bg-cards disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  <p className="font-bold">{department.name}</p>
                  <p className="mt-1 text-xs font-semibold text-slate-500">{department.code}</p>
                  {paused && <p className="mt-3 text-sm font-semibold text-error">Paused — not accepting tokens</p>}
                  {status && (
                    <div className="mt-3 flex flex-wrap gap-3 text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1"><Users aria-hidden="true" size={15} /> {status.waitingCount} waiting</span>
                      <span className="inline-flex items-center gap-1"><Clock3 aria-hidden="true" size={15} /> {status.estimatedWaitMinutes} min est.</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          <form onSubmit={handleSubmit} className="h-fit rounded-xl border border-slate-200 bg-cards p-5">
            <div>
              <label htmlFor="patientName" className="mb-1.5 block text-sm font-medium">Patient name</label>
              <input id="patientName" value={patientName} onChange={(event) => setPatientName(event.target.value)} required minLength={2} maxLength={100} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary" />
            </div>
            <div className="mt-4">
              <label htmlFor="patientPhone" className="mb-1.5 block text-sm font-medium">Phone <span className="font-normal text-slate-500">(optional)</span></label>
              <input id="patientPhone" value={patientPhone} onChange={(event) => setPatientPhone(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary" />
            </div>
            <button type="submit" disabled={!departmentId || submitting} className="mt-5 w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? 'Joining…' : 'Join queue'}
            </button>
          </form>
        </div>
      )}
      <div className="mt-6 flex gap-3 rounded-lg bg-warning/10 px-4 py-3 text-sm text-slate-700">
        <AlertTriangle aria-hidden="true" size={18} className="shrink-0 text-warning" />
        <p>HealthTokenVault manages administrative waiting lists, not medical triage. For emergencies, proceed directly to emergency care.</p>
      </div>
    </main>
  );
};
export default JoinQueue;
