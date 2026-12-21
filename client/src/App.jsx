import { useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import api from './services/api.js';

const App = () => {
  const [health, setHealth] = useState({ status: 'checking', message: 'Checking backend connection…' });

  const checkHealth = async () => {
    setHealth({ status: 'checking', message: 'Checking backend connection…' });

    try {
      const { data } = await api.get('/health');
      setHealth({
        status: data?.success ? 'connected' : 'error',
        message: data?.message || 'Backend responded with an unexpected status.',
      });
    } catch {
      setHealth({
        status: 'error',
        message: 'Backend is unavailable. Check that the server is running.',
      });
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  const statusStyles = {
    checking: 'bg-warning/10 text-warning',
    connected: 'bg-success/10 text-success',
    error: 'bg-error/10 text-error',
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12 text-secondary">
      <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
        <div className="mb-8 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Activity aria-hidden="true" size={25} />
        </div>
        <p className="mb-2 text-sm font-semibold uppercase tracking-[0.16em] text-primary">
          Clinic queue management
        </p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">HealthTokenVault</h1>
        <p className="mt-3 leading-6 text-slate-600">
          A simple, reliable way to keep clinic queues moving.
        </p>

        <div className="mt-8 rounded-xl border border-slate-200 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Backend status</h2>
            <span className={`rounded-full px-3 py-1 text-sm font-medium ${statusStyles[health.status]}`}>
              {health.status === 'connected' ? 'Connected' : health.status === 'checking' ? 'Checking' : 'Unavailable'}
            </span>
          </div>
          <p className="mt-3 text-sm leading-5 text-slate-600" role="status" aria-live="polite">
            {health.message}
          </p>
          <button
            type="button"
            onClick={checkHealth}
            disabled={health.status === 'checking'}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
          >
            <RefreshCw aria-hidden="true" size={16} className={health.status === 'checking' ? 'animate-spin' : ''} />
            Check connection
          </button>
        </div>
      </section>
    </main>
  );
};

export default App;
