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
