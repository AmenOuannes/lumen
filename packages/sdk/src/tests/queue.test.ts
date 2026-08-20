import { EventQueue } from '#/queue';
import type { LumenEvent } from '#/types';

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

describe('EventQueue', () => {
  let sendBatch: jest.Mock<Promise<void>, [LumenEvent[]]>;

  beforeEach(() => {
    jest.useFakeTimers();
    sendBatch = jest.fn().mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('stores events without blocking', () => {
    const queue = new EventQueue({ sendBatch });
    const event = createEvent();

    queue.enqueue(event);

    expect(sendBatch).not.toHaveBeenCalled();
  });

  it('flushes when batch size is reached', async () => {
    const queue = new EventQueue({ sendBatch, maxBatchSize: 2 });
    queue.start();

    queue.enqueue(createEvent({ traceId: '1' }));
    queue.enqueue(createEvent({ traceId: '2' }));

    await jest.advanceTimersByTimeAsync(0);

    expect(sendBatch).toHaveBeenCalledTimes(1);
    expect(sendBatch).toHaveBeenCalledWith([
      expect.objectContaining({ traceId: '1' }),
      expect.objectContaining({ traceId: '2' }),
    ]);

    queue.stop();
  });

  it('flushes on interval', async () => {
    const queue = new EventQueue({ sendBatch, flushIntervalMs: 1000 });
    queue.start();

    queue.enqueue(createEvent());
    expect(sendBatch).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(1000);

    expect(sendBatch).toHaveBeenCalledTimes(1);

    queue.stop();
  });

  it('retries failed batches with exponential backoff', async () => {
    sendBatch
      .mockRejectedValueOnce(new Error('network error'))
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce(undefined);

    const queue = new EventQueue({ sendBatch, maxBatchSize: 1, flushIntervalMs: 500 });
    queue.start();

    queue.enqueue(createEvent());
    await jest.advanceTimersByTimeAsync(0);
    expect(sendBatch).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(500);
    expect(sendBatch).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(500);
    expect(sendBatch).toHaveBeenCalledTimes(2);

    await jest.advanceTimersByTimeAsync(1000);
    expect(sendBatch).toHaveBeenCalledTimes(2);

    await jest.advanceTimersByTimeAsync(1000);
    expect(sendBatch).toHaveBeenCalledTimes(3);

    queue.stop();
  });

  it('drops batch after max retries are exceeded', async () => {
    sendBatch.mockRejectedValue(new Error('network error'));

    const queue = new EventQueue({
      sendBatch,
      maxBatchSize: 1,
      flushIntervalMs: 500,
      maxRetries: 2,
      debug: true,
    });
    queue.start();

    queue.enqueue(createEvent());
    await jest.advanceTimersByTimeAsync(0);

    await jest.advanceTimersByTimeAsync(1000);
    await jest.advanceTimersByTimeAsync(2000);
    await jest.advanceTimersByTimeAsync(4000);

    expect(sendBatch).toHaveBeenCalledTimes(3);

    queue.stop();
  });

  it('drops oldest events when queue exceeds max size', async () => {
    const queue = new EventQueue({
      sendBatch,
      maxBatchSize: 5,
      maxQueueSize: 2,
      debug: true,
    });

    queue.enqueue(createEvent({ traceId: '1' }));
    queue.enqueue(createEvent({ traceId: '2' }));
    queue.enqueue(createEvent({ traceId: '3' }));

    queue.stop();
    await jest.advanceTimersByTimeAsync(0);

    expect(sendBatch).toHaveBeenCalledWith([
      expect.objectContaining({ traceId: '2' }),
      expect.objectContaining({ traceId: '3' }),
    ]);
  });

  it('does not throw when sendBatch fails', async () => {
    sendBatch.mockRejectedValue(new Error('network error'));

    const queue = new EventQueue({
      sendBatch,
      maxBatchSize: 1,
      maxRetries: 0,
    });

    expect(() => queue.enqueue(createEvent())).not.toThrow();

    queue.stop();
    await jest.advanceTimersByTimeAsync(0);

    expect(sendBatch).toHaveBeenCalledTimes(1);
  });
});
