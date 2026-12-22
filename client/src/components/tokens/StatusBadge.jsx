const statusStyles = {
  WAITING: 'bg-warning/10 text-warning',
  CALLED: 'bg-primary/10 text-primary',
  SERVING: 'bg-primary/10 text-primary',
  COMPLETED: 'bg-success/10 text-success',
  NO_SHOW: 'bg-error/10 text-error',
  CANCELLED: 'bg-slate-100 text-slate-500',
  RECALLED: 'bg-warning/10 text-warning',
};

const StatusBadge = ({ status }) => (
  <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[status] || 'bg-slate-100 text-slate-500'}`}>
    {status || 'UNKNOWN'}
  </span>
);

export default StatusBadge;
