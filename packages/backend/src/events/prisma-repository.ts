import { PrismaClient, type Prisma } from '@prisma/client';
import type { EventRepository } from './repository';
import type { LumenEvent } from './types';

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
}
