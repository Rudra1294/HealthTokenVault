import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Activity, LockKeyhole, Mail, Phone, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const roleHomeRoutes = {
  PATIENT: '/patient',
  RECEPTIONIST: '/reception',
  STAFF: '/staff',
  ADMIN: '/admin',
};

const validate = (values) => {
  const errors = {};
  if (!values.name.trim()) errors.name = 'Enter your name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = 'Enter a valid email address.';
  if (values.phone && !/^[+()\d\s-]{7,20}$/.test(values.phone)) errors.phone = 'Enter a valid phone number.';
  if (values.password.length < 8 || !/[A-Za-z]/.test(values.password) || !/\d/.test(values.password)) {
    errors.password = 'Use at least 8 characters, including a letter and a number.';
  }
  return errors;
};

const Register = () => {
  const { register, user, loading } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', phone: '', password: '' });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to={roleHomeRoutes[user.role] || '/login'} replace />;
  }

  const handleChange = (event) => {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
    setErrors((current) => ({ ...current, [event.target.name]: '' }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationErrors = validate(values);
    setErrors(validationErrors);
    setApiError('');
    if (Object.keys(validationErrors).length) return;

    setSubmitting(true);
    try {
      const authenticatedUser = await register(values);
      navigate(roleHomeRoutes[authenticatedUser.role] || '/patient', { replace: true });
    } catch (requestError) {
      const responseErrors = requestError.response?.data?.errors;
      if (responseErrors) {
        setErrors(Object.fromEntries(
          Object.entries(responseErrors).map(([field, messages]) => [field, messages[0]]),
        ));
      } else {
        setApiError(requestError.response?.data?.message || 'Unable to create your account. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (field) => `w-full rounded-lg border py-2.5 pl-10 pr-3 outline-none transition focus:ring-2 focus:ring-primary/20 ${
    errors[field] ? 'border-error focus:border-error' : 'border-slate-300 focus:border-primary'
  }`;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5 py-10 text-secondary">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-cards p-7 shadow-sm sm:p-9">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Activity aria-hidden="true" size={25} />
        </div>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">HealthTokenVault</p>
        <h1 className="mt-2 text-2xl font-bold">Create your account</h1>
        <p className="mt-2 text-sm text-slate-600">Register as a patient to manage your visits.</p>

        <form className="mt-7 space-y-4" onSubmit={handleSubmit} noValidate>
          <div>
            <label htmlFor="name" className="mb-1.5 block text-sm font-medium">Full name</label>
            <div className="relative">
              <UserRound aria-hidden="true" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input id="name" name="name" autoComplete="name" value={values.name} onChange={handleChange} className={inputClass('name')} aria-invalid={Boolean(errors.name)} />
            </div>
            {errors.name && <p className="mt-1 text-xs text-error">{errors.name}</p>}
          </div>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Email address</label>
            <div className="relative">
              <Mail aria-hidden="true" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input id="email" name="email" type="email" autoComplete="email" value={values.email} onChange={handleChange} className={inputClass('email')} aria-invalid={Boolean(errors.email)} />
            </div>
            {errors.email && <p className="mt-1 text-xs text-error">{errors.email}</p>}
          </div>
          <div>
            <label htmlFor="phone" className="mb-1.5 block text-sm font-medium">Phone <span className="font-normal text-slate-500">(optional)</span></label>
            <div className="relative">
              <Phone aria-hidden="true" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input id="phone" name="phone" type="tel" autoComplete="tel" value={values.phone} onChange={handleChange} className={inputClass('phone')} aria-invalid={Boolean(errors.phone)} />
            </div>
            {errors.phone && <p className="mt-1 text-xs text-error">{errors.phone}</p>}
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium">Password</label>
            <div className="relative">
              <LockKeyhole aria-hidden="true" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input id="password" name="password" type="password" autoComplete="new-password" value={values.password} onChange={handleChange} className={inputClass('password')} aria-invalid={Boolean(errors.password)} />
            </div>
            {errors.password && <p className="mt-1 text-xs text-error">{errors.password}</p>}
          </div>
          {apiError && <p className="rounded-lg bg-error/10 px-3 py-2 text-sm text-error" role="alert">{apiError}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
          >
            {submitting ? 'Creating account…' : 'Create patient account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already registered? <Link to="/login" className="font-semibold text-primary hover:underline">Sign in</Link>
        </p>
      </section>
    </main>
  );
};

export default Register;
