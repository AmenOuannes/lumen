import type { LumenEvent, MetricsSummary } from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`);
  if (!response.ok) {
    throw new Error(`API request failed: ${response.status} ${response.statusText}`);
  }
  return response.json() as Promise<T>;
}

export function fetchEvents(limit = 50): Promise<{ events: LumenEvent[] }> {
  return get<{ events: LumenEvent[] }>(`/v1/events?limit=${limit}`);
}

export function fetchSummary(): Promise<MetricsSummary> {
  return get<MetricsSummary>('/v1/metrics/summary');
}
