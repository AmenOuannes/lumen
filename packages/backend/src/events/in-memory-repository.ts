import type { EventRepository } from './repository';
import type { LumenEvent, MetricsSummary } from './types';

export class InMemoryEventRepository implements EventRepository {
  private events: LumenEvent[] = [];

  async saveMany(events: LumenEvent[]): Promise<void> {
    this.events.push(...events);
  }

  async findRecent(limit: number): Promise<LumenEvent[]> {
    return [...this.events]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async summarize(): Promise<MetricsSummary> {
    const totalEvents = this.events.length;
    if (totalEvents === 0) {
      return { totalEvents: 0, totalCostUsd: 0, avgLatencyMs: 0, errorRate: 0, totalTokens: 0 };
    }

    const totalCostUsd = this.events.reduce((sum, e) => sum + e.response.costUsd, 0);
    const totalLatencyMs = this.events.reduce((sum, e) => sum + e.response.latencyMs, 0);
    const totalTokens = this.events.reduce((sum, e) => sum + e.response.totalTokens, 0);
    const errorCount = this.events.filter((e) => e.response.status === 'error').length;

    return {
      totalEvents,
      totalCostUsd,
      avgLatencyMs: totalLatencyMs / totalEvents,
      errorRate: errorCount / totalEvents,
      totalTokens,
    };
  }

  getEvents(): LumenEvent[] {
    return this.events;
  }

  clear(): void {
    this.events = [];
  }
}
