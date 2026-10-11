import { EventService } from './service.js';
import { InMemoryEventRepository } from './in-memory-repository.js';
import { ValidationErrorException } from './types.js';
import type { LumenEvent } from './types.js';

function createEvent(overrides: Partial<LumenEvent> = {}): LumenEvent {
  return {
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
    ...overrides,
  };
}

describe('EventService', () => {
  let repository: InMemoryEventRepository;
  let service: EventService;

  beforeEach(() => {
    repository = new InMemoryEventRepository();
    service = new EventService(repository);
  });

  it('persists valid events and returns count', async () => {
    const count = await service.ingest({ events: [createEvent()] });

    expect(count).toBe(1);
    expect(repository.getEvents()).toHaveLength(1);
  });

  it('throws validation error for invalid events without persisting', async () => {
    await expect(service.ingest({ events: [{}] })).rejects.toBeInstanceOf(
      ValidationErrorException,
    );
    expect(repository.getEvents()).toHaveLength(0);
  });

  describe('findRecent', () => {
    it('returns events newest-first up to the limit', async () => {
      await service.ingest({
        events: [
          createEvent({
            traceId: 'trace-old',
            createdAt: '2026-01-01T00:00:00.000Z',
          }),
          createEvent({
            traceId: 'trace-mid',
            createdAt: '2026-01-02T00:00:00.000Z',
          }),
          createEvent({
            traceId: 'trace-new',
            createdAt: '2026-01-03T00:00:00.000Z',
          }),
        ],
      });

      const events = await service.findRecent(2);

      expect(events.map((e) => e.traceId)).toEqual(['trace-new', 'trace-mid']);
    });

    it('returns all events when limit exceeds count', async () => {
      await service.ingest({ events: [createEvent()] });

      const events = await service.findRecent(50);

      expect(events).toHaveLength(1);
    });
  });

  describe('summarize', () => {
    it('returns zeros when there are no events', async () => {
      const summary = await service.summarize();

      expect(summary).toEqual({
        totalEvents: 0,
        totalCostUsd: 0,
        avgLatencyMs: 0,
        errorRate: 0,
        totalTokens: 0,
      });
    });

    it('aggregates cost, latency, tokens, and error rate', async () => {
      await service.ingest({
        events: [
          createEvent({
            response: {
              ...createEvent().response,
              costUsd: 0.5,
              latencyMs: 100,
              totalTokens: 10,
            },
          }),
          createEvent({
            response: {
              ...createEvent().response,
              costUsd: 0.5,
              latencyMs: 300,
              totalTokens: 30,
              status: 'error',
            },
          }),
        ],
      });

      const summary = await service.summarize();

      expect(summary).toEqual({
        totalEvents: 2,
        totalCostUsd: 1,
        avgLatencyMs: 200,
        errorRate: 0.5,
        totalTokens: 40,
      });
    });
  });
});
