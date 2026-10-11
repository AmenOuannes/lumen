import { PrismaClient, type Prisma } from '@prisma/client';
import type { EventRepository } from './repository.js';
import type {
  EventFilters,
  EventPage,
  EventPagination,
  LumenEvent,
  MetricsSummary,
} from './types.js';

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
      createdAt: new Date(event.createdAt),
    }));

    await this.prisma.event.createMany({ data });
  }

  async findMany(
    filters: EventFilters,
    pagination: EventPagination,
  ): Promise<EventPage> {
    const where = toWhere(filters);
    const [rows, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: pagination.offset,
        take: pagination.limit,
      }),
      this.prisma.event.count({ where }),
    ]);

    return {
      events: rows.map((row) => ({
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
          metadata:
            (row.metadata as Record<string, unknown> | null) ?? undefined,
        },
        createdAt: row.createdAt.toISOString(),
      })),
      total,
    };
  }

  async summarize(
    filters: EventFilters = {},
    groupBy?: 'model',
  ): Promise<MetricsSummary> {
    const where = toWhere(filters);
    const [aggregate, errorCount] = await Promise.all([
      this.prisma.event.aggregate({
        where,
        _count: { _all: true },
        _sum: { costUsd: true, totalTokens: true },
        _avg: { latencyMs: true },
      }),
      this.prisma.event.count({ where: { AND: [where, { status: 'error' }] } }),
    ]);

    const totalEvents = aggregate._count._all;
    if (totalEvents === 0) {
      return {
        totalEvents: 0,
        totalCostUsd: 0,
        avgLatencyMs: 0,
        errorRate: 0,
        totalTokens: 0,
        ...(groupBy === 'model' ? { groups: {} } : {}),
      };
    }

    const summary: MetricsSummary = {
      totalEvents,
      totalCostUsd: aggregate._sum.costUsd ?? 0,
      avgLatencyMs: aggregate._avg.latencyMs ?? 0,
      errorRate: errorCount / totalEvents,
      totalTokens: aggregate._sum.totalTokens ?? 0,
    };

    if (groupBy === 'model') {
      const [modelAggregates, modelErrors] = await Promise.all([
        this.prisma.event.groupBy({
          by: ['model'],
          where,
          _count: { _all: true },
          _sum: { costUsd: true, totalTokens: true },
          _avg: { latencyMs: true },
        }),
        this.prisma.event.groupBy({
          by: ['model'],
          where: { AND: [where, { status: 'error' }] },
          _count: { _all: true },
        }),
      ]);
      const errorsByModel = new Map(
        modelErrors.map((row) => [row.model, row._count._all]),
      );
      summary.groups = Object.fromEntries(
        modelAggregates.map((row) => [
          row.model,
          {
            totalEvents: row._count._all,
            totalCostUsd: row._sum.costUsd ?? 0,
            avgLatencyMs: row._avg.latencyMs ?? 0,
            errorRate: (errorsByModel.get(row.model) ?? 0) / row._count._all,
            totalTokens: row._sum.totalTokens ?? 0,
          },
        ]),
      );
    }

    return summary;
  }
}

function toWhere(filters: EventFilters): Prisma.EventWhereInput {
  return {
    ...(filters.provider ? { provider: filters.provider } : {}),
    ...(filters.model ? { model: filters.model } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.from || filters.to
      ? {
          createdAt: {
            ...(filters.from ? { gte: filters.from } : {}),
            ...(filters.to ? { lt: filters.to } : {}),
          },
        }
      : {}),
  };
}
