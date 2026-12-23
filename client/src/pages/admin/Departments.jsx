import { useEffect, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import {
  createDepartment,
  getDepartments,
  toggleDepartment,
  updateDepartment,
} from '../../services/departmentService.js';

const emptyForm = {
  name: '',
  code: '',
  description: '',
  averageServiceTime: 10,
  noShowGraceMinutes: 2,
  openingTime: '09:00',
  closingTime: '17:00',
};

const Departments = () => {
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadDepartments = async () => {
    setLoading(true);
    try {
      setDepartments(await getDepartments());
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load departments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepartments();
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    try {
      const payload = {
        ...form,
        code: form.code.toUpperCase(),
        averageServiceTime: Number(form.averageServiceTime),
        noShowGraceMinutes: Number(form.noShowGraceMinutes),
      };
      if (editingId) await updateDepartment(editingId, payload);
      else await createDepartment(payload);
      setForm(emptyForm);
      setEditingId(null);
      await loadDepartments();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to save department.');
    }
  };

  const edit = (department) => {
    setEditingId(department._id);
    setForm({
      name: department.name,
      code: department.code,
      description: department.description || '',
      averageServiceTime: department.averageServiceTime,
      noShowGraceMinutes: department.noShowGraceMinutes ?? 2,
      openingTime: department.openingTime || '09:00',
      closingTime: department.closingTime || '17:00',
    });
  };

  const toggle = async (department, field) => {
    setError('');
    try {
      await toggleDepartment(department._id, field);
      await loadDepartments();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update department.');
    }
  };

  return (
    <main className="p-6 lg:p-8">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">Configuration</p>
        <h1 className="mt-2 text-2xl font-bold">Departments</h1>
      </div>
      {error && <p className="mt-5 rounded-lg bg-error/10 px-4 py-3 text-sm text-error" role="alert">{error}</p>}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-cards">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Service time</th>
                <th className="px-4 py-3">No-show grace</th>
                <th className="px-4 py-3">Hours</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((department) => (
                <tr key={department._id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-4 font-semibold">{department.name}</td>
                  <td className="px-4 py-4"><span className="rounded-md bg-primary/10 px-2 py-1 font-bold text-primary">{department.code}</span></td>
                  <td className="px-4 py-4">{department.averageServiceTime} min</td>
                  <td className="px-4 py-4">{department.noShowGraceMinutes ?? 2} min</td>
                  <td className="px-4 py-4">{department.openingTime || '—'}–{department.closingTime || '—'}</td>
                  <td className="px-4 py-4">
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => toggle(department, 'isActive')} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${department.isActive ? 'bg-success/10 text-success' : 'bg-slate-100 text-slate-500'}`}>
                        {department.isActive ? 'Active' : 'Inactive'}
                      </button>
                      <button type="button" onClick={() => toggle(department, 'acceptingTokens')} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${department.acceptingTokens ? 'bg-primary/10 text-primary' : 'bg-warning/10 text-warning'}`}>
                        {department.acceptingTokens ? 'Accepting' : 'Closed'}
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <button type="button" onClick={() => edit(department)} className="inline-flex items-center gap-1.5 text-primary hover:underline">
                      <Pencil aria-hidden="true" size={15} /> Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && departments.length === 0 && <p className="p-6 text-center text-sm text-slate-500">No departments found.</p>}
        </div>

        <form onSubmit={submit} className="h-fit rounded-xl border border-slate-200 bg-cards p-5">
          <h2 className="flex items-center gap-2 font-bold"><Plus aria-hidden="true" size={18} /> {editingId ? 'Edit department' : 'Create department'}</h2>
          <div className="mt-5 space-y-4">
            {[
              ['name', 'Name', 'text'],
              ['code', 'Code', 'text'],
              ['averageServiceTime', 'Average service time (min)', 'number'],
              ['noShowGraceMinutes', 'No-Show Grace Period (minutes)', 'number'],
              ['openingTime', 'Opening time', 'time'],
              ['closingTime', 'Closing time', 'time'],
            ].map(([field, label, type]) => (
              <div key={field}>
                <label htmlFor={field} className="mb-1.5 block text-sm font-medium">{label}</label>
                <input
                  id={field}
                  type={type}
                  min={field === 'noShowGraceMinutes' ? 0 : undefined}
                  max={field === 'noShowGraceMinutes' ? 60 : undefined}
                  required={field !== 'description'}
                  value={form[field]}
                  onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
            ))}
            <div>
              <label htmlFor="description" className="mb-1.5 block text-sm font-medium">Description</label>
              <textarea id="description" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} className="min-h-20 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <button type="submit" className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white">{editingId ? 'Save changes' : 'Create department'}</button>
            {editingId && <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold">Cancel</button>}
          </div>
        </form>
      </div>
    </main>
  );
};

export default Departments;
