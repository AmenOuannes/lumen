'use client';

import { useEvents } from '@/lib/hooks';
import {
  formatCost,
  formatLatency,
  formatTimestamp,
  formatTokens,
} from '@/lib/format';
import { StatusBadge } from './StatusBadge';

const cellStyle: React.CSSProperties = {
  padding: '10px 14px',
  textAlign: 'left',
  borderBottom: '1px solid var(--border)',
  whiteSpace: 'nowrap',
};

export function EventsTable() {
  const { data, error, loading } = useEvents(50);

  if (error) {
    return (
      <p style={{ color: 'var(--error)', fontSize: 13 }}>
        Could not load events: {error}
      </p>
    );
  }

  if (loading) {
    return (
      <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
        Loading events…
      </p>
    );
  }

  const events = data?.events ?? [];

  if (events.length === 0) {
    return (
      <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
        No events yet. Wrap your LLM client with the Lumen SDK and make a call.
      </p>
    );
  }

  return (
    <div
      style={{
        border: '1px solid var(--border)',
        borderRadius: 10,
        overflow: 'auto',
        background: 'var(--surface)',
      }}
    >
      <table
        style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}
      >
        <thead>
          <tr
            style={{
              color: 'var(--text-muted)',
              fontSize: 11,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
            }}
          >
            <th style={cellStyle}>Time</th>
            <th style={cellStyle}>Status</th>
            <th style={cellStyle}>Provider</th>
            <th style={cellStyle}>Model</th>
            <th style={{ ...cellStyle, textAlign: 'right' }}>Latency</th>
            <th style={{ ...cellStyle, textAlign: 'right' }}>Tokens</th>
            <th style={{ ...cellStyle, textAlign: 'right' }}>Cost</th>
            <th style={cellStyle}>Trace</th>
          </tr>
        </thead>
        <tbody>
          {events.map((event) => (
            <tr key={event.traceId}>
              <td style={{ ...cellStyle, color: 'var(--text-muted)' }}>
                {formatTimestamp(event.createdAt)}
              </td>
              <td style={cellStyle}>
                <StatusBadge status={event.response.status} />
              </td>
              <td style={cellStyle}>{event.response.provider}</td>
              <td style={{ ...cellStyle, fontFamily: 'monospace' }}>
                {event.response.model}
              </td>
              <td
                style={{
                  ...cellStyle,
                  textAlign: 'right',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {formatLatency(event.response.latencyMs)}
              </td>
              <td
                style={{
                  ...cellStyle,
                  textAlign: 'right',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {formatTokens(event.response.totalTokens)}
              </td>
              <td
                style={{
                  ...cellStyle,
                  textAlign: 'right',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {formatCost(event.response.costUsd)}
              </td>
              <td
                style={{
                  ...cellStyle,
                  color: 'var(--text-muted)',
                  fontFamily: 'monospace',
                  fontSize: 11,
                }}
              >
                {event.traceId.slice(0, 8)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
