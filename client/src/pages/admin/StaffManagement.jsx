import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { createStaff, getStaff } from '../../services/adminService.js';

const emptyForm = { name: '', email: '', phone: '', password: '', role: 'STAFF' };

const StaffManagement = () => {
  const [staff, setStaff] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = async () => {
    try {
      setStaff(await getStaff());
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load staff accounts.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      await createStaff(form);
      setForm(emptyForm);
      setMessage('Staff account created successfully.');
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to create staff account.');
    }
  };

  return (
    <main className="p-6 lg:p-8">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">Accounts</p>
        <h1 className="mt-2 text-2xl font-bold">Staff management</h1>
      </div>
      {error && <p className="mt-5 rounded-lg bg-error/10 px-4 py-3 text-sm text-error" role="alert">{error}</p>}
      {message && <p className="mt-5 rounded-lg bg-success/10 px-4 py-3 text-sm text-success" role="status">{message}</p>}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-cards">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th></tr>
            </thead>
            <tbody>
              {staff.map((account) => (
                <tr key={account._id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-4 font-semibold">{account.name}</td>
                  <td className="px-4 py-4">{account.email}</td>
                  <td className="px-4 py-4">{account.phone || '—'}</td>
                  <td className="px-4 py-4"><span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{account.role}</span></td>
                  <td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${account.isActive ? 'bg-success/10 text-success' : 'bg-slate-100 text-slate-500'}`}>{account.isActive ? 'Active' : 'Inactive'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          {staff.length === 0 && <p className="p-6 text-center text-sm text-slate-500">No staff accounts found.</p>}
        </div>

        <form onSubmit={submit} className="h-fit rounded-xl border border-slate-200 bg-cards p-5">
          <h2 className="flex items-center gap-2 font-bold"><Plus aria-hidden="true" size={18} /> Create account</h2>
          <div className="mt-5 space-y-4">
            {[
              ['name', 'Full name', 'text'],
              ['email', 'Email', 'email'],
              ['phone', 'Phone (optional)', 'tel'],
              ['password', 'Password', 'password'],
            ].map(([field, label, type]) => (
              <div key={field}>
                <label htmlFor={field} className="mb-1.5 block text-sm font-medium">{label}</label>
                <input id={field} type={type} required={field !== 'phone'} value={form[field]} onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-primary" />
              </div>
            ))}
            <div>
              <label htmlFor="role" className="mb-1.5 block text-sm font-medium">Role</label>
              <select id="role" value={form.role} onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-primary">
                <option value="STAFF">STAFF</option>
                <option value="RECEPTIONIST">RECEPTIONIST</option>
              </select>
            </div>
          </div>
          <button type="submit" className="mt-5 w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white">Create account</button>
        </form>
      </div>
    </main>
  );
};

export default StaffManagement;
