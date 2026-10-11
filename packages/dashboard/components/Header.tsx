export function Header() {
  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px 24px',
        borderBottom: '1px solid var(--border)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span
          style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}
        >
          Lumen
        </span>
        <span
          style={{
            fontSize: 11,
            color: 'var(--text-muted)',
            border: '1px solid var(--border)',
            borderRadius: 999,
            padding: '2px 8px',
          }}
        >
          v0.1
        </span>
      </div>
      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
        LLM Observability
      </span>
    </header>
  );
}
