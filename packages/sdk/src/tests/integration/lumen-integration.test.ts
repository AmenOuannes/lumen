import { Lumen } from '#/lumen';

const FLUSH_INTERVAL_MS = 50;
const LONG_FLUSH_INTERVAL_MS = 60_000;
const INITIAL_RETRY_AFTER_MS = 100;
const RETRY_MULTIPLIER = 2;
const RETRY_WAIT_BUFFER_MS = 20;

describe('SDK integration', () => {
  let lumen: Lumen;
  let originalFetch: typeof fetch;

  function createOpenAIClient(response: unknown) {
    return {
      chat: {
        completions: {
          create: jest.fn().mockResolvedValue(response),
        },
      },
    };
  }

  function retryWaitMs(attempt: number): number {
    return (
      INITIAL_RETRY_AFTER_MS * RETRY_MULTIPLIER ** attempt +
      RETRY_WAIT_BUFFER_MS
    );
  }

  beforeEach(() => {
    originalFetch = global.fetch;
    global.fetch = jest.fn().mockResolvedValue({ ok: true } as Response);
  });

  afterEach(async () => {
    jest.useRealTimers();
    await lumen.stop();
    global.fetch = originalFetch;
  });

  it('sends an event to the backend after a wrapped OpenAI call', async () => {
    lumen = new Lumen({
      apiKey: 'test-key',
      apiUrl: 'https://api.lumen.dev',
      maxBatchSize: 1,
    });

    const client = createOpenAIClient({
      model: 'gpt-4o-mini',
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    });

    lumen.wrap(client);
    await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: 'Hello' }],
    });

    await new Promise((resolve) => setImmediate(resolve));

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.lumen.dev/v1/events',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-key',
        }),
      }),
    );

    const requestInit = (global.fetch as jest.Mock).mock.calls[0][1];
    const body = JSON.parse(requestInit.body as string);
    expect(body.events).toHaveLength(1);
    expect(body.events[0].response.provider).toBe('openai');
    expect(body.events[0].response.model).toBe('gpt-4o-mini');
  });

  it('batches multiple events into a single request', async () => {
    lumen = new Lumen({
      apiKey: 'test-key',
      apiUrl: 'https://api.lumen.dev',
      maxBatchSize: 3,
      flushIntervalMs: LONG_FLUSH_INTERVAL_MS,
    });

    const client = createOpenAIClient({
      model: 'gpt-4o-mini',
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    });

    lumen.wrap(client);

    await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: 'Hello 1' }],
    });
    await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: 'Hello 2' }],
    });
    await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: 'Hello 3' }],
    });

    await new Promise((resolve) => setImmediate(resolve));

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const requestInit = (global.fetch as jest.Mock).mock.calls[0][1];
    const body = JSON.parse(requestInit.body as string);
    expect(body.events).toHaveLength(3);
    expect(
      body.events.map(
        (event: { response: { latencyMs: number } }) =>
          event.response.latencyMs,
      ),
    ).toEqual(expect.arrayContaining([expect.any(Number)]));
  });

  it('flushes a single event on interval', async () => {
    lumen = new Lumen({
      apiKey: 'test-key',
      apiUrl: 'https://api.lumen.dev',
      maxBatchSize: 100,
      flushIntervalMs: FLUSH_INTERVAL_MS,
    });

    const client = createOpenAIClient({
      model: 'gpt-4o-mini',
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    });

    lumen.wrap(client);
    await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: 'Hello' }],
    });

    expect(global.fetch).not.toHaveBeenCalled();

    await new Promise((resolve) => setTimeout(resolve, FLUSH_INTERVAL_MS * 2));

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const requestInit = (global.fetch as jest.Mock).mock.calls[0][1];
    const body = JSON.parse(requestInit.body as string);
    expect(body.events).toHaveLength(1);
  });

  it('sends an error event when the wrapped call throws', async () => {
    lumen = new Lumen({
      apiKey: 'test-key',
      apiUrl: 'https://api.lumen.dev',
      maxBatchSize: 1,
    });

    const client = {
      chat: {
        completions: {
          create: jest.fn().mockRejectedValue(new Error('network failure')),
        },
      },
    };

    lumen.wrap(client);

    await expect(
      client.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: 'Hello' }],
      }),
    ).rejects.toThrow('network failure');

    await new Promise((resolve) => setImmediate(resolve));

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const requestInit = (global.fetch as jest.Mock).mock.calls[0][1];
    const body = JSON.parse(requestInit.body as string);
    expect(body.events).toHaveLength(1);
    expect(body.events[0].response.status).toBe('error');
    expect(body.events[0].response.errorMessage).toBe('network failure');
  });

  it('retries failed batches up to maxRetries', async () => {
    global.fetch = jest
      .fn()
      .mockRejectedValueOnce(new Error('backend down'))
      .mockResolvedValueOnce({ ok: true } as Response);

    lumen = new Lumen({
      apiKey: 'test-key',
      apiUrl: 'https://api.lumen.dev',
      maxBatchSize: 1,
      maxRetries: 2,
      flushIntervalMs: FLUSH_INTERVAL_MS,
    });

    const client = createOpenAIClient({
      model: 'gpt-4o-mini',
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    });

    lumen.wrap(client);
    await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: 'Hello' }],
    });

    await new Promise((resolve) => setImmediate(resolve));
    expect(global.fetch).toHaveBeenCalledTimes(1);

    await new Promise((resolve) => setTimeout(resolve, retryWaitMs(0)));
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });
});
