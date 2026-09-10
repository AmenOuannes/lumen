import { PrismaClient, type Prisma } from '@prisma/client';
import type { EventRepository } from './repository';
import type { LumenEvent, MetricsSummary } from './types';

export class PrismaEventRepository implements EventRepository {
  constructor(private prisma: PrismaClient) {}

  async saveMany(events: LumenEvent[]): Promise<void> {
    const data: Prisma.EventCreateManyInput[] = events.map((event) => ({
      traceId: event.traceId,
      spanId: event.spanId ?? null,
      parentSpanId: event.parentSpanId ?? null,
      provider: event.response.provider,
      model: event.response.model,
      promptTokens: event.response.promptTokens,
      completionTokens: event.response.completionTokens,
      totalTokens: event.response.totalTokens,
      costUsd: event.response.costUsd,
      latencyMs: event.response.latencyMs,
      status: event.response.status,
      errorMessage: event.response.errorMessage ?? null,
      errorType: event.response.errorType ?? null,
      metadata: event.response.metadata as Prisma.InputJsonValue,
      createdAt: event.createdAt,
    }));

    await this.prisma.event.createMany({ data });
  }

  async findRecent(limit: number): Promise<LumenEvent[]> {
    const rows = await this.prisma.event.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return rows.map((row) => ({
      traceId: row.traceId,
      spanId: row.spanId ?? undefined,
      parentSpanId: row.parentSpanId ?? undefined,
      response: {
        provider: row.provider,
        model: row.model,
        promptTokens: row.promptTokens,
        completionTokens: row.completionTokens,
        totalTokens: row.totalTokens,
        costUsd: row.costUsd,
        latencyMs: row.latencyMs,
        status: row.status as LumenEvent['response']['status'],
        errorMessage: row.errorMessage ?? undefined,
        errorType: row.errorType ?? undefined,
        metadata: (row.metadata as Record<string, unknown> | null) ?? undefined,
      },
      createdAt: row.createdAt,
    }));
  }

  async summarize(): Promise<MetricsSummary> {
    const [aggregate, errorCount] = await Promise.all([
      this.prisma.event.aggregate({
        _count: { _all: true },
        _sum: { costUsd: true, totalTokens: true },
        _avg: { latencyMs: true },
      }),
      this.prisma.event.count({ where: { status: 'error' } }),
    ]);

    const totalEvents = aggregate._count._all;
    if (totalEvents === 0) {
      return { totalEvents: 0, totalCostUsd: 0, avgLatencyMs: 0, errorRate: 0, totalTokens: 0 };
    }

    return {
      totalEvents,
      totalCostUsd: aggregate._sum.costUsd ?? 0,
      avgLatencyMs: aggregate._avg.latencyMs ?? 0,
      errorRate: errorCount / totalEvents,
      totalTokens: aggregate._sum.totalTokens ?? 0,
    };
  }
}
