import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Activity, LockKeyhole, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const roleHomeRoutes = {
  PATIENT: '/patient',
  RECEPTIONIST: '/reception',
  STAFF: '/staff',
  ADMIN: '/admin',
};

const Login = () => {
  const { login, user, loading } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to={roleHomeRoutes[user.role] || '/login'} replace />;
  }

  const handleChange = (event) => {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const authenticatedUser = await login(values);
      navigate(roleHomeRoutes[authenticatedUser.role] || '/login', { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5 py-10 text-secondary">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-cards p-7 shadow-sm sm:p-9">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Activity aria-hidden="true" size={25} />
        </div>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">HealthTokenVault</p>
        <h1 className="mt-2 text-2xl font-bold">Welcome back</h1>
        <p className="mt-2 text-sm text-slate-600">Sign in to continue to your queue dashboard.</p>

        <form className="mt-7 space-y-5" onSubmit={handleSubmit} noValidate>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Email address</label>
            <div className="relative">
              <Mail aria-hidden="true" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={values.email}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium">Password</label>
            <div className="relative">
              <LockKeyhole aria-hidden="true" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={values.password}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
          {error && <p className="rounded-lg bg-error/10 px-3 py-2 text-sm text-error" role="alert">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          New to HealthTokenVault? <Link to="/register" className="font-semibold text-primary hover:underline">Create an account</Link>
        </p>
        <Link to="/display" className="mt-4 block text-center text-sm font-semibold text-primary hover:underline">
          View Public Display Board
        </Link>
      </section>
    </main>
  );
};

export default Login;
