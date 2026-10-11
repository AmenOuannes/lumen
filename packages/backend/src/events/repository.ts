import type {
  EventFilters,
  EventPage,
  EventPagination,
  LumenEvent,
  MetricsSummary,
} from './types.js';

export interface EventRepository {
  saveMany(events: LumenEvent[]): Promise<void>;
  findMany(
    filters: EventFilters,
    pagination: EventPagination,
  ): Promise<EventPage>;
  summarize(filters?: EventFilters, groupBy?: 'model'): Promise<MetricsSummary>;
}
