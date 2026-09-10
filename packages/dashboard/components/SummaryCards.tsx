'use client';

import { useSummary } from '@/lib/hooks';
import { formatCost, formatLatency, formatPercent, formatTokens } from '@/lib/format';
import { StatCard } from './StatCard';

export function SummaryCards() {
  const { data, error, loading } = useSummary();

  if (error) {
    return (
      <p style={{ color: 'var(--error)', fontSize: 13 }}>
        Could not load metrics: {error}. Is the backend running on{' '}
        {process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}?
      </p>
    );
  }

  const placeholder = loading ? '—' : undefined;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: 12,
      }}
    >
      <StatCard
        label="Total Cost"
        value={placeholder ?? formatCost(data?.totalCostUsd ?? 0)}
      />
      <StatCard
        label="Avg Latency"
        value={placeholder ?? formatLatency(data?.avgLatencyMs ?? 0)}
      />
      <StatCard
        label="Error Rate"
        value={placeholder ?? formatPercent(data?.errorRate ?? 0)}
      />
      <StatCard
        label="Tokens"
        value={placeholder ?? formatTokens(data?.totalTokens ?? 0)}
        hint={data ? `${data.totalEvents} events` : undefined}
      />
    </div>
  );
}
