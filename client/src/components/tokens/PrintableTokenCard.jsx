import { Printer } from 'lucide-react';

const PrintableTokenCard = ({ ticket, departmentName, onClose }) => {
  const queueDate = ticket?.queueDate || new Date().toISOString().slice(0, 10);

  return (
    <div className="print-content">
      <section className="mx-auto max-w-sm rounded-xl border border-slate-300 bg-cards p-6 text-secondary print:max-w-none print:rounded-none print:border-0 print:p-4">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">HealthTokenVault</p>
          <p className="mt-4 text-5xl font-black tracking-tight">{ticket?.tokenNumber}</p>
          <p className="mt-2 text-sm text-slate-500">{departmentName || ticket?.departmentId?.name || 'Department'}</p>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-3 border-y border-slate-200 py-4 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Queue date</dt>
            <dd className="mt-1 font-semibold">{queueDate}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Entry method</dt>
            <dd className="mt-1 font-semibold">{ticket?.entryMethod || 'RECEPTION'}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Queue position</dt>
            <dd className="mt-1 font-semibold">{ticket?.queuePosition ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Estimated wait</dt>
            <dd className="mt-1 font-semibold">{ticket?.estimatedWaitMinutes ?? '—'} min</dd>
          </div>
        </dl>
        <p className="mt-4 text-center text-xs leading-5 text-slate-500">
          HealthTokenVault manages administrative waiting lists, not medical triage.
        </p>
      </section>
      <div className="mt-4 flex justify-end gap-2 print:hidden">
        {onClose && (
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold">
            Close
          </button>
        )}
        <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white">
          <Printer aria-hidden="true" size={16} />
          Print Ticket
        </button>
      </div>
    </div>
  );
};

export default PrintableTokenCard;
