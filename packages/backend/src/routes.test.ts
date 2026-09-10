import { buildApp } from './index';
import { InMemoryEventRepository } from './events/in-memory-repository';

describe('POST /v1/events', () => {
  it('returns 200 for a valid payload and persists events', async () => {
    const repository = new InMemoryEventRepository();
    const app = buildApp(repository);
    const response = await app.inject({
      method: 'POST',
      url: '/v1/events',
      payload: {
        events: [
          {
            traceId: 'trace-1',
            response: {
              provider: 'openai',
              model: 'gpt-4o-mini',
              promptTokens: 10,
              completionTokens: 5,
              totalTokens: 15,
              costUsd: 0.0001,
              latencyMs: 100,
              status: 'success',
            },
            createdAt: new Date().toISOString(),
          },
        ],
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ received: true, count: 1 });
    expect(repository.getEvents()).toHaveLength(1);
  });

  it('returns 400 for an invalid payload without persisting', async () => {
    const repository = new InMemoryEventRepository();
    const app = buildApp(repository);
    const response = await app.inject({
      method: 'POST',
      url: '/v1/events',
      payload: { events: [{}] },
    });

    expect(response.statusCode).toBe(400);
    const body = response.json();
    expect(body.received).toBe(false);
    expect(repository.getEvents()).toHaveLength(0);
  });
});

describe('GET /v1/events', () => {
  it('returns recent events newest-first, respecting limit', async () => {
    const repository = new InMemoryEventRepository();
    await repository.saveMany([
      makeEvent('trace-old', '2026-01-01T00:00:00.000Z'),
      makeEvent('trace-new', '2026-01-02T00:00:00.000Z'),
    ]);
    const app = buildApp(repository);

    const response = await app.inject({ method: 'GET', url: '/v1/events?limit=1' });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.events).toHaveLength(1);
    expect(body.events[0].traceId).toBe('trace-new');
  });

  it('defaults to 50 events when limit is missing or invalid', async () => {
    const repository = new InMemoryEventRepository();
    await repository.saveMany([makeEvent('trace-1', '2026-01-01T00:00:00.000Z')]);
    const app = buildApp(repository);

    const response = await app.inject({ method: 'GET', url: '/v1/events?limit=abc' });

    expect(response.statusCode).toBe(200);
    expect(response.json().events).toHaveLength(1);
  });

  it('clamps limit=0 up to 1', async () => {
    const repository = new InMemoryEventRepository();
    await repository.saveMany([
      makeEvent('trace-old', '2026-01-01T00:00:00.000Z'),
      makeEvent('trace-new', '2026-01-02T00:00:00.000Z'),
    ]);
    const app = buildApp(repository);

    const response = await app.inject({ method: 'GET', url: '/v1/events?limit=0' });

    expect(response.statusCode).toBe(200);
    expect(response.json().events).toHaveLength(1);
  });

  it('clamps limit above 200 down to 200', async () => {
    const repository = new InMemoryEventRepository();
    const events = Array.from({ length: 250 }, (_, i) =>
      makeEvent(`trace-${i}`, new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString()),
    );
    await repository.saveMany(events);
    const app = buildApp(repository);

    const response = await app.inject({ method: 'GET', url: '/v1/events?limit=9999' });

    expect(response.statusCode).toBe(200);
    expect(response.json().events).toHaveLength(200);
  });
});

describe('GET /v1/metrics/summary', () => {
  it('returns zeros when there are no events', async () => {
    const repository = new InMemoryEventRepository();
    const app = buildApp(repository);

    const response = await app.inject({ method: 'GET', url: '/v1/metrics/summary' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      totalEvents: 0,
      totalCostUsd: 0,
      avgLatencyMs: 0,
      errorRate: 0,
      totalTokens: 0,
    });
  });

  it('aggregates cost, latency, tokens, and error rate', async () => {
    const repository = new InMemoryEventRepository();
    await repository.saveMany([
      makeEvent('trace-1', '2026-01-01T00:00:00.000Z', { costUsd: 0.5, latencyMs: 100, totalTokens: 10 }),
      makeEvent('trace-2', '2026-01-01T00:00:01.000Z', {
        costUsd: 0.5,
        latencyMs: 300,
        totalTokens: 30,
        status: 'error',
      }),
    ]);
    const app = buildApp(repository);

    const response = await app.inject({ method: 'GET', url: '/v1/metrics/summary' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      totalEvents: 2,
      totalCostUsd: 1,
      avgLatencyMs: 200,
      errorRate: 0.5,
      totalTokens: 40,
    });
  });
});

function makeEvent(
  traceId: string,
  createdAt: string,
  overrides: Partial<{
    costUsd: number;
    latencyMs: number;
    totalTokens: number;
    status: 'success' | 'error';
  }> = {},
) {
  return {
    traceId,
    response: {
      provider: 'openai',
      model: 'gpt-4o-mini',
      promptTokens: 10,
      completionTokens: 5,
      totalTokens: overrides.totalTokens ?? 15,
      costUsd: overrides.costUsd ?? 0.0001,
      latencyMs: overrides.latencyMs ?? 100,
      status: overrides.status ?? 'success',
    },
    createdAt,
  };
}
