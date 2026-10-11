import type { LumenEvent, MetricsSummary } from './types';

async function get<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(
      `API request failed: ${response.status} ${response.statusText}`,
    );
  }
  return response.json() as Promise<T>;
}

export function fetchEvents(limit = 50): Promise<{ events: LumenEvent[] }> {
  return get<{ events: LumenEvent[] }>(`/api/events?limit=${limit}`);
}

export function fetchSummary(): Promise<MetricsSummary> {
  return get<MetricsSummary>('/api/metrics/summary');
}
