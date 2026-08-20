import { EventService } from './service';
import { InMemoryEventRepository } from './in-memory-repository';
import { ValidationErrorException } from './types';
import type { LumenEvent } from './types';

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
});
