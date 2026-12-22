const LiveStatusBadge = ({ status }) => {
  if (status === 'connected') {
    return (
      <span className="inline-flex items-center gap-2 rounded-full bg-success/10 px-3 py-1.5 text-xs font-semibold text-success">
        <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
        Live
      </span>
    );
  }

  if (status === 'connecting') {
    return (
      <span className="inline-flex items-center gap-2 rounded-full bg-warning/10 px-3 py-1.5 text-xs font-semibold text-warning">
        <span className="h-2 w-2 animate-pulse rounded-full bg-warning" aria-hidden="true" />
        Reconnecting...
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-error/10 px-3 py-1.5 text-xs font-semibold text-error">
      <span className="h-2 w-2 rounded-full bg-error" aria-hidden="true" />
      Offline — use Refresh
    </span>
  );
};

export default LiveStatusBadge;
