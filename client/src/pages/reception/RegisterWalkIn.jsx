import { useEffect, useState } from 'react';
import { ClipboardPlus, RotateCcw } from 'lucide-react';
import PrintableTokenCard from '../../components/tokens/PrintableTokenCard.jsx';
import { getDepartments } from '../../services/departmentService.js';
import { createTicket } from '../../services/ticketService.js';

const RegisterWalkIn = () => {
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState({ departmentId: '', patientName: '', patientPhone: '' });
  const [generated, setGenerated] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getDepartments()
      .then((items) => setDepartments(items.filter((department) => department.isActive && department.acceptingTokens)))
      .catch((requestError) => setError(requestError.response?.data?.message || 'Unable to load departments.'));
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { departmentId, patientName, patientPhone } = form;
      const trimmedPhone = patientPhone.trim();
      const payload = {
        departmentId,
        patientName: patientName.trim(),
        entryMethod: 'RECEPTION',
        ...(trimmedPhone ? { patientPhone: trimmedPhone } : {}),
      };

      const ticket = await createTicket(payload);
      setGenerated({
        ...ticket,
        departmentName: departments.find((department) => department._id === departmentId)?.name,
      });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to register walk-in.');
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setGenerated(null);
    setForm({ departmentId: '', patientName: '', patientPhone: '' });
  };

  if (generated) {
    return (
      <main className="p-6 lg:p-8">
        <PrintableTokenCard ticket={generated} departmentName={generated.departmentName} />
        <div className="mx-auto mt-4 max-w-sm print:hidden">
          <button type="button" onClick={reset} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-cards px-4 py-2.5 text-sm font-semibold">
            <RotateCcw aria-hidden="true" size={16} /> Register Another Walk-In
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="p-6 lg:p-8">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">Walk-in registration</p>
        <h1 className="mt-2 text-2xl font-bold">Register patient</h1>
      </div>
      {error && <p className="mt-5 rounded-lg bg-error/10 px-4 py-3 text-sm text-error" role="alert">{error}</p>}
      {departments.length === 0 && <p className="mt-5 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">No departments are currently active and accepting tokens.</p>}
      <form onSubmit={submit} className="mt-6 max-w-xl rounded-xl border border-slate-200 bg-cards p-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="walkDepartment" className="mb-1.5 block text-sm font-medium">Department</label>
            <select id="walkDepartment" required value={form.departmentId} onChange={(event) => setForm((current) => ({ ...current, departmentId: event.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-primary">
              <option value="">Select department</option>
              {departments.map((department) => <option key={department._id} value={department._id}>{department.name} ({department.code})</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="patientName" className="mb-1.5 block text-sm font-medium">Patient name</label>
            <input id="patientName" required minLength="2" maxLength="100" value={form.patientName} onChange={(event) => setForm((current) => ({ ...current, patientName: event.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-primary" />
          </div>
          <div>
            <label htmlFor="patientPhone" className="mb-1.5 block text-sm font-medium">Phone <span className="font-normal text-slate-500">(optional)</span></label>
            <input id="patientPhone" type="tel" value={form.patientPhone} onChange={(event) => setForm((current) => ({ ...current, patientPhone: event.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-primary" />
          </div>
        </div>
        <button type="submit" disabled={submitting || departments.length === 0} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
          <ClipboardPlus aria-hidden="true" size={16} /> {submitting ? 'Generating ticket…' : 'Generate walk-in ticket'}
        </button>
      </form>
    </main>
  );
};

export default RegisterWalkIn;
