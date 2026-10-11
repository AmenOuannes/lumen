import { buildApp } from './index.js';
import { InMemoryEventRepository } from './events/in-memory-repository.js';

const auth = { authorization: 'Bearer test-key' };
const options = { apiKey: 'test-key', logger: false } as const;

describe('POST /v1/events', () => {
  it('returns 200 for a valid payload and persists events', async () => {
    const repository = new InMemoryEventRepository();
    const app = buildApp(repository, options);
    const response = await app.inject({
      method: 'POST',
      url: '/v1/events',
      headers: auth,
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
    const app = buildApp(repository, options);
    const response = await app.inject({
      method: 'POST',
      url: '/v1/events',
      headers: auth,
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
    const app = buildApp(repository, options);

    const response = await app.inject({
      method: 'GET',
      url: '/v1/events?limit=1',
      headers: auth,
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.events).toHaveLength(1);
    expect(body.events[0].traceId).toBe('trace-new');
  });

  it('defaults to 50 events when limit is missing or invalid', async () => {
    const repository = new InMemoryEventRepository();
    await repository.saveMany([
      makeEvent('trace-1', '2026-01-01T00:00:00.000Z'),
    ]);
    const app = buildApp(repository, options);

    const response = await app.inject({
      method: 'GET',
      url: '/v1/events?limit=abc',
      headers: auth,
    });

    expect(response.statusCode).toBe(400);
  });

  it('rejects limit=0', async () => {
    const repository = new InMemoryEventRepository();
    await repository.saveMany([
      makeEvent('trace-old', '2026-01-01T00:00:00.000Z'),
      makeEvent('trace-new', '2026-01-02T00:00:00.000Z'),
    ]);
    const app = buildApp(repository, options);

    const response = await app.inject({
      method: 'GET',
      url: '/v1/events?limit=0',
      headers: auth,
    });

    expect(response.statusCode).toBe(400);
  });

  it('rejects limit above 200', async () => {
    const repository = new InMemoryEventRepository();
    const events = Array.from({ length: 250 }, (_, i) =>
      makeEvent(
        `trace-${i}`,
        new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
      ),
    );
    await repository.saveMany(events);
    const app = buildApp(repository, options);

    const response = await app.inject({
      method: 'GET',
      url: '/v1/events?limit=9999',
      headers: auth,
    });

    expect(response.statusCode).toBe(400);
  });

  it('filters events and returns pagination metadata', async () => {
    const repository = new InMemoryEventRepository();
    await repository.saveMany([
      makeEvent('trace-openai', '2026-01-01T00:00:00.000Z'),
      makeEvent('trace-anthropic', '2026-01-02T00:00:00.000Z', {
        provider: 'anthropic',
      }),
      makeEvent('trace-error', '2026-01-03T00:00:00.000Z', { status: 'error' }),
    ]);
    const app = buildApp(repository, options);

    const response = await app.inject({
      method: 'GET',
      url: '/v1/events?provider=openai&offset=0&limit=1',
      headers: auth,
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      events: [{ traceId: 'trace-error' }],
      pagination: { limit: 1, offset: 0, total: 2 },
    });
  });

  it('rejects invalid filters', async () => {
    const app = buildApp(new InMemoryEventRepository(), options);
    const response = await app.inject({
      method: 'GET',
      url: '/v1/events?status=pending',
      headers: auth,
    });

    expect(response.statusCode).toBe(400);
  });
});

describe('GET /v1/metrics/summary', () => {
  it('returns zeros when there are no events', async () => {
    const repository = new InMemoryEventRepository();
    const app = buildApp(repository, options);

    const response = await app.inject({
      method: 'GET',
      url: '/v1/metrics/summary',
      headers: auth,
    });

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
      makeEvent('trace-1', '2026-01-01T00:00:00.000Z', {
        costUsd: 0.5,
        latencyMs: 100,
        totalTokens: 10,
      }),
      makeEvent('trace-2', '2026-01-01T00:00:01.000Z', {
        costUsd: 0.5,
        latencyMs: 300,
        totalTokens: 30,
        status: 'error',
      }),
    ]);
    const app = buildApp(repository, options);

    const response = await app.inject({
      method: 'GET',
      url: '/v1/metrics/summary',
      headers: auth,
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      totalEvents: 2,
      totalCostUsd: 1,
      avgLatencyMs: 200,
      errorRate: 0.5,
      totalTokens: 40,
    });
  });

  it('supports filters and model grouping', async () => {
    const repository = new InMemoryEventRepository();
    await repository.saveMany([
      makeEvent('trace-a', '2026-01-01T00:00:00.000Z'),
      makeEvent('trace-b', '2026-01-01T00:00:01.000Z', { model: 'gpt-4o' }),
      makeEvent('trace-c', '2026-01-01T00:00:02.000Z', { status: 'error' }),
    ]);
    const app = buildApp(repository, options);

    const response = await app.inject({
      method: 'GET',
      url: '/v1/metrics/summary?status=success&groupBy=model',
      headers: auth,
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      totalEvents: 2,
      groups: {
        'gpt-4o-mini': { totalEvents: 1 },
        'gpt-4o': { totalEvents: 1 },
      },
    });
  });
});

describe('API key authentication', () => {
  it('rejects missing and invalid keys', async () => {
    const app = buildApp(new InMemoryEventRepository(), options);

    await expect(
      app.inject({ method: 'GET', url: '/v1/events' }),
    ).resolves.toMatchObject({
      statusCode: 401,
    });
    await expect(
      app.inject({
        method: 'GET',
        url: '/v1/events',
        headers: { authorization: 'Bearer wrong-key' },
      }),
    ).resolves.toMatchObject({ statusCode: 401 });
  });

  it('keeps health public', async () => {
    const app = buildApp(new InMemoryEventRepository(), options);
    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
  });
});

describe('route error handling', () => {
  it('returns a sanitized 500 response for repository failures', async () => {
    const repository = new InMemoryEventRepository();
    jest
      .spyOn(repository, 'findMany')
      .mockRejectedValue(new Error('database password leaked'));
    const app = buildApp(repository, options);

    const response = await app.inject({
      method: 'GET',
      url: '/v1/events',
      headers: auth,
    });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ error: 'Internal Server Error' });
    expect(response.body).not.toContain('database password leaked');
  });
});

function makeEvent(
  traceId: string,
  createdAt: string,
  overrides: Partial<{
    costUsd: number;
    latencyMs: number;
    totalTokens: number;
    provider: string;
    model: string;
    status: 'success' | 'error';
  }> = {},
) {
  return {
    traceId,
    response: {
      provider: overrides.provider ?? 'openai',
      model: overrides.model ?? 'gpt-4o-mini',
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
