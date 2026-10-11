interface StatusBadgeProps {
  status: 'success' | 'error';
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const isError = status === 'error';
  return (
    <span
      style={{
        display: 'inline-block',
        fontSize: 11,
        fontWeight: 600,
        padding: '2px 8px',
        borderRadius: 999,
        color: isError ? 'var(--error)' : 'var(--success)',
        background: isError
          ? 'rgba(240,106,106,0.12)'
          : 'rgba(76,195,138,0.12)',
      }}
    >
      {status}
    </span>
  );
}
