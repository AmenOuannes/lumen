import type { PrismaClient } from '@prisma/client';
import { PrismaEventRepository } from './prisma-repository.js';

function createPrismaMock() {
  return {
    event: {
      aggregate: jest.fn(),
      count: jest.fn(),
      createMany: jest.fn(),
      findMany: jest.fn(),
      groupBy: jest.fn(),
    },
  };
}

describe('PrismaEventRepository', () => {
  it('applies filters, pagination, and deterministic ordering', async () => {
    const prisma = createPrismaMock();
    prisma.event.findMany.mockResolvedValue([
      {
        id: 'event-1',
        traceId: 'trace-1',
        spanId: null,
        parentSpanId: null,
        provider: 'openai',
        model: 'gpt-4o-mini',
        promptTokens: 10,
        completionTokens: 5,
        totalTokens: 15,
        costUsd: 0.001,
        latencyMs: 100,
        status: 'success',
        errorMessage: null,
        errorType: null,
        metadata: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        receivedAt: new Date('2026-01-01T00:00:01.000Z'),
      },
    ]);
    prisma.event.count.mockResolvedValue(1);
    const repository = new PrismaEventRepository(
      prisma as unknown as PrismaClient,
    );

    const result = await repository.findMany(
      {
        provider: 'openai',
        status: 'success',
        from: new Date('2026-01-01T00:00:00.000Z'),
        to: new Date('2026-01-02T00:00:00.000Z'),
      },
      { limit: 10, offset: 20 },
    );

    expect(prisma.event.findMany).toHaveBeenCalledWith({
      where: {
        provider: 'openai',
        status: 'success',
        createdAt: {
          gte: new Date('2026-01-01T00:00:00.000Z'),
          lt: new Date('2026-01-02T00:00:00.000Z'),
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: 20,
      take: 10,
    });
    expect(result).toMatchObject({
      total: 1,
      events: [{ traceId: 'trace-1', createdAt: '2026-01-01T00:00:00.000Z' }],
    });
  });

  it('preserves a success filter when counting errors', async () => {
    const prisma = createPrismaMock();
    prisma.event.aggregate.mockResolvedValue({
      _count: { _all: 2 },
      _sum: { costUsd: 1, totalTokens: 40 },
      _avg: { latencyMs: 200 },
    });
    prisma.event.count.mockResolvedValue(0);
    const repository = new PrismaEventRepository(
      prisma as unknown as PrismaClient,
    );

    const summary = await repository.summarize({ status: 'success' });

    expect(prisma.event.count).toHaveBeenCalledWith({
      where: { AND: [{ status: 'success' }, { status: 'error' }] },
    });
    expect(summary.errorRate).toBe(0);
  });

  it('preserves filters for grouped error counts', async () => {
    const prisma = createPrismaMock();
    prisma.event.aggregate.mockResolvedValue({
      _count: { _all: 1 },
      _sum: { costUsd: 0.1, totalTokens: 10 },
      _avg: { latencyMs: 100 },
    });
    prisma.event.count.mockResolvedValue(0);
    prisma.event.groupBy
      .mockResolvedValueOnce([
        {
          model: 'gpt-4o-mini',
          _count: { _all: 1 },
          _sum: { costUsd: 0.1, totalTokens: 10 },
          _avg: { latencyMs: 100 },
        },
      ])
      .mockResolvedValueOnce([]);
    const repository = new PrismaEventRepository(
      prisma as unknown as PrismaClient,
    );

    const summary = await repository.summarize(
      { provider: 'openai', status: 'success' },
      'model',
    );

    expect(prisma.event.groupBy).toHaveBeenLastCalledWith({
      by: ['model'],
      where: {
        AND: [{ provider: 'openai', status: 'success' }, { status: 'error' }],
      },
      _count: { _all: true },
    });
    expect(summary.groups?.['gpt-4o-mini'].errorRate).toBe(0);
  });
});
