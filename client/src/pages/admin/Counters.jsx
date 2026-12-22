import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { getDepartments } from '../../services/departmentService.js';
import { getStaff } from '../../services/adminService.js';
import {
  createCounter,
  getCounters,
  toggleCounterAvailability,
  updateCounter,
} from '../../services/counterService.js';

const emptyForm = { counterName: '', counterNumber: 1, departmentId: '', assignedStaffId: '' };

const Counters = () => {
  const [counters, setCounters] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [staff, setStaff] = useState([]);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  const load = async (departmentId = departmentFilter) => {
    try {
      setCounters(await getCounters(departmentId));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load counters.');
    }
  };

  useEffect(() => {
    Promise.all([getDepartments(), getStaff()])
      .then(([departmentsResult, staffResult]) => {
        setDepartments(departmentsResult);
        setStaff(staffResult.filter((account) => account.role === 'STAFF'));
      })
      .catch((requestError) => setError(requestError.response?.data?.message || 'Unable to load form data.'));
    load();
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    try {
      const payload = {
        ...form,
        counterNumber: Number(form.counterNumber),
        assignedStaffId: form.assignedStaffId || null,
      };
      if (editingId) await updateCounter(editingId, payload);
      else await createCounter(payload);
      setForm(emptyForm);
      setEditingId(null);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to save counter.');
    }
  };

  const edit = (counter) => {
    setEditingId(counter._id);
    setForm({
      counterName: counter.counterName,
      counterNumber: counter.counterNumber,
      departmentId: counter.departmentId?._id || counter.departmentId,
      assignedStaffId: counter.assignedStaffId?._id || counter.assignedStaffId || '',
    });
  };

  const toggle = async (counter) => {
    try {
      await toggleCounterAvailability(counter._id, !counter.isAvailable);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update availability.');
    }
  };

  const filterChanged = async (departmentId) => {
    setDepartmentFilter(departmentId);
    try {
      setCounters(await getCounters(departmentId));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to filter counters.');
    }
  };

  return (
    <main className="p-6 lg:p-8">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">Operations</p>
        <h1 className="mt-2 text-2xl font-bold">Counters</h1>
      </div>
      {error && <p className="mt-5 rounded-lg bg-error/10 px-4 py-3 text-sm text-error" role="alert">{error}</p>}
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <section>
          <label htmlFor="departmentFilter" className="mb-2 block text-sm font-medium">Department filter</label>
          <select id="departmentFilter" value={departmentFilter} onChange={(event) => filterChanged(event.target.value)} className="mb-4 w-full max-w-xs rounded-lg border border-slate-300 bg-cards px-3 py-2.5 outline-none focus:border-primary">
            <option value="">All departments</option>
            {departments.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
          </select>
          <div className="grid gap-3">
            {counters.map((counter) => (
              <article key={counter._id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-cards p-4">
                <div>
                  <h2 className="font-bold">{counter.counterName} <span className="text-slate-400">#{counter.counterNumber}</span></h2>
                  <p className="mt-1 text-sm text-slate-500">{counter.departmentId?.name || 'Unknown department'} · {counter.assignedStaffId?.name || 'Unassigned'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => toggle(counter)} className={`rounded-full px-3 py-1 text-xs font-semibold ${counter.isAvailable ? 'bg-success/10 text-success' : 'bg-slate-100 text-slate-500'}`}>
                    {counter.isAvailable ? 'Available' : 'Unavailable'}
                  </button>
                  <button type="button" onClick={() => edit(counter)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold">Edit</button>
                </div>
              </article>
            ))}
            {counters.length === 0 && <p className="rounded-xl border border-slate-200 bg-cards p-6 text-center text-sm text-slate-500">No counters found.</p>}
          </div>
        </section>

        <form onSubmit={submit} className="h-fit rounded-xl border border-slate-200 bg-cards p-5">
          <h2 className="flex items-center gap-2 font-bold"><Plus aria-hidden="true" size={18} /> {editingId ? 'Edit counter' : 'Create counter'}</h2>
          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="counterName" className="mb-1.5 block text-sm font-medium">Counter name</label>
              <input id="counterName" required value={form.counterName} onChange={(event) => setForm((current) => ({ ...current, counterName: event.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-primary" />
            </div>
            <div>
              <label htmlFor="counterNumber" className="mb-1.5 block text-sm font-medium">Counter number</label>
              <input id="counterNumber" type="number" min="1" required value={form.counterNumber} onChange={(event) => setForm((current) => ({ ...current, counterNumber: event.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-primary" />
            </div>
            <div>
              <label htmlFor="departmentId" className="mb-1.5 block text-sm font-medium">Department</label>
              <select id="departmentId" required value={form.departmentId} onChange={(event) => setForm((current) => ({ ...current, departmentId: event.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-primary">
                <option value="">Select department</option>
                {departments.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="assignedStaffId" className="mb-1.5 block text-sm font-medium">Assigned staff</label>
              <select id="assignedStaffId" value={form.assignedStaffId} onChange={(event) => setForm((current) => ({ ...current, assignedStaffId: event.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-primary">
                <option value="">Unassigned</option>
                {staff.map((account) => <option key={account._id} value={account._id}>{account.name}</option>)}
              </select>
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <button type="submit" className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white">{editingId ? 'Save changes' : 'Create counter'}</button>
            {editingId && <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold">Cancel</button>}
          </div>
        </form>
      </div>
    </main>
  );
};

export default Counters;
