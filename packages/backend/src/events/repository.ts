import type { LumenEvent, MetricsSummary } from './types';

export interface EventRepository {
  saveMany(events: LumenEvent[]): Promise<void>;
  findRecent(limit: number): Promise<LumenEvent[]>;
  summarize(): Promise<MetricsSummary>;
}
