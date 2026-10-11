import { validateEvents } from './validator.js';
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

describe('validateEvents', () => {
  it('accepts a valid events payload', () => {
    const { events, errors } = validateEvents({ events: [createEvent()] });

    expect(errors).toHaveLength(0);
    expect(events).toHaveLength(1);
  });

  it('rejects non-object body', () => {
    const { events, errors } = validateEvents(null);

    expect(events).toHaveLength(0);
    expect(errors).toContainEqual({
      field: 'body',
      message: 'Request body must be an object',
    });
  });

  it('rejects missing events array', () => {
    const { events, errors } = validateEvents({});

    expect(events).toHaveLength(0);
    expect(errors).toContainEqual({
      field: 'events',
      message: 'events must be an array',
    });
  });

  it('rejects events that are not objects', () => {
    const { errors } = validateEvents({ events: [null] });

    expect(errors).toContainEqual({
      field: 'events[0]',
      message: 'Event must be an object',
    });
  });

  it('rejects missing traceId', () => {
    const { errors } = validateEvents({
      events: [createEvent({ traceId: undefined })],
    });

    expect(errors).toContainEqual({
      field: 'events[0].traceId',
      message: 'traceId must be a string',
    });
  });

  it('rejects missing response', () => {
    const { errors } = validateEvents({
      events: [
        createEvent({
          response: undefined as unknown as LumenEvent['response'],
        }),
      ],
    });

    expect(errors).toContainEqual({
      field: 'events[0].response',
      message: 'response must be an object',
    });
  });

  it('rejects invalid status', () => {
    const { errors } = validateEvents({
      events: [
        createEvent({
          response: {
            ...createEvent().response,
            status: 'pending' as 'success',
          },
        }),
      ],
    });

    expect(errors).toContainEqual({
      field: 'events[0].response.status',
      message: 'status must be "success" or "error"',
    });
  });

  it('rejects an invalid creation date', () => {
    const { errors } = validateEvents({
      events: [createEvent({ createdAt: 'not-a-date' })],
    });

    expect(errors).toContainEqual({
      field: 'events[0].createdAt',
      message: 'createdAt must be an ISO date',
    });
  });

  it('rejects non-numeric token fields', () => {
    const { errors } = validateEvents({
      events: [
        createEvent({
          response: {
            ...createEvent().response,
            promptTokens: '10' as unknown as number,
          },
        }),
      ],
    });

    expect(errors).toContainEqual({
      field: 'events[0].response.promptTokens',
      message: 'promptTokens must be a number',
    });
  });
});
