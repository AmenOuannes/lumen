import type { EventRepository } from './repository.js';
import type {
  EventFilters,
  EventPage,
  EventPagination,
  LumenEvent,
  MetricsSummary,
} from './types.js';

export class InMemoryEventRepository implements EventRepository {
  private events: LumenEvent[] = [];

  async saveMany(events: LumenEvent[]): Promise<void> {
    this.events.push(...events);
  }

  async findMany(
    filters: EventFilters,
    pagination: EventPagination,
  ): Promise<EventPage> {
    const filtered = this.events.filter((event) =>
      matchesFilters(event, filters),
    );
    const events = filtered
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
          b.traceId.localeCompare(a.traceId),
      )
      .slice(pagination.offset, pagination.offset + pagination.limit);

    return { events, total: filtered.length };
  }

  async summarize(
    filters: EventFilters = {},
    groupBy?: 'model',
  ): Promise<MetricsSummary> {
    const filtered = this.events.filter((event) =>
      matchesFilters(event, filters),
    );
    const summary = summarizeEvents(filtered);

    if (groupBy === 'model') {
      const groups: Record<string, MetricsSummary> = {};
      for (const model of new Set(
        filtered.map((event) => event.response.model),
      )) {
        groups[model] = summarizeEvents(
          filtered.filter((event) => event.response.model === model),
        );
      }
      summary.groups = groups;
    }

    return summary;
  }

  getEvents(): LumenEvent[] {
    return this.events;
  }

  clear(): void {
    this.events = [];
  }
}

function matchesFilters(event: LumenEvent, filters: EventFilters): boolean {
  const createdAt = new Date(event.createdAt).getTime();
  const from = filters.from?.getTime();
  const to = filters.to?.getTime();

  return (
    (!filters.provider || event.response.provider === filters.provider) &&
    (!filters.model || event.response.model === filters.model) &&
    (!filters.status || event.response.status === filters.status) &&
    (from === undefined || createdAt >= from) &&
    (to === undefined || createdAt < to)
  );
}

function summarizeEvents(events: LumenEvent[]): MetricsSummary {
  const totalEvents = events.length;
  if (totalEvents === 0) {
    return {
      totalEvents: 0,
      totalCostUsd: 0,
      avgLatencyMs: 0,
      errorRate: 0,
      totalTokens: 0,
    };
  }

  const totalCostUsd = events.reduce((sum, e) => sum + e.response.costUsd, 0);
  const totalLatencyMs = events.reduce(
    (sum, e) => sum + e.response.latencyMs,
    0,
  );
  const totalTokens = events.reduce(
    (sum, e) => sum + e.response.totalTokens,
    0,
  );
  const errorCount = events.filter((e) => e.response.status === 'error').length;

  return {
    totalEvents,
    totalCostUsd,
    avgLatencyMs: totalLatencyMs / totalEvents,
    errorRate: errorCount / totalEvents,
    totalTokens,
  };
}
