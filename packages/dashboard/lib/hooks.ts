'use client';

import { fetchEvents, fetchSummary } from './api';
import { usePolling } from './use-polling';

const POLL_INTERVAL_MS = 3000;

export function useSummary() {
  return usePolling(fetchSummary, POLL_INTERVAL_MS);
}

export function useEvents(limit = 50) {
  return usePolling(() => fetchEvents(limit), POLL_INTERVAL_MS);
}
