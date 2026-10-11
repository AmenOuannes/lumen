import { Lumen } from '#/lumen';
import { EventQueue } from '#/queue';

function createOpenAIClient(response: unknown) {
  const create = jest.fn().mockResolvedValue(response);
  return {
    chat: {
      completions: {
        create,
      },
    },
    create,
  };
}

function createAnthropicClient(response: unknown) {
  return {
    messages: { create: jest.fn().mockResolvedValue(response) },
  };
}

function createGeminiClient(response: unknown) {
  return {
    models: { generateContent: jest.fn().mockResolvedValue(response) },
  };
}

describe('Lumen', () => {
  let lumen: Lumen;
  let originalFetch: typeof fetch;
  let enqueueSpy: jest.SpyInstance;

  beforeEach(() => {
    originalFetch = global.fetch;
    global.fetch = jest.fn().mockResolvedValue({ ok: true } as Response);
    enqueueSpy = jest
      .spyOn(EventQueue.prototype, 'enqueue')
      .mockImplementation(() => {});
  });

  afterEach(async () => {
    await lumen.stop();
    global.fetch = originalFetch;
    enqueueSpy.mockRestore();
  });

  it('wrap returns the same client instance', () => {
    lumen = new Lumen({ apiKey: 'test-key' });
    const client = createOpenAIClient({
      model: 'gpt-4o-mini',
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    });

    const wrapped = lumen.wrap(client);

    expect(wrapped).toBe(client);
  });

  it('forwards the same arguments to the original create method', async () => {
    lumen = new Lumen({ apiKey: 'test-key' });
    const client = createOpenAIClient({
      model: 'gpt-4o-mini',
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    });

    lumen.wrap(client);
    await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: 'Hello' }],
    });

    expect(client.create).toHaveBeenCalledWith({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: 'Hello' }],
    });
  });

  it('rejects unsupported clients', () => {
    lumen = new Lumen({ apiKey: 'test-key' });

    expect(() => lumen.wrap({})).toThrow('Unsupported LLM client');
  });

  it('enqueues an event with cost and latency after a success call', async () => {
    lumen = new Lumen({ apiKey: 'test-key' });
    const client = createOpenAIClient({
      model: 'gpt-4o-mini',
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    });

    lumen.wrap(client);
    await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: 'Hello' }],
    });

    expect(enqueueSpy).toHaveBeenCalledTimes(1);
    const event = enqueueSpy.mock.calls[0][0];
    expect(event.response.provider).toBe('openai');
    expect(event.response.model).toBe('gpt-4o-mini');
    expect(event.response.promptTokens).toBe(10);
    expect(event.response.completionTokens).toBe(5);
    expect(event.response.totalTokens).toBe(15);
    expect(event.response.status).toBe('success');
    expect(event.response.costUsd).toBeGreaterThan(0);
    expect(event.response.latencyMs).toBeGreaterThanOrEqual(0);
    expect(event.traceId).toBeDefined();
    expect(event.createdAt).toBeDefined();
  });

  it.each([
    [
      'Anthropic',
      createAnthropicClient({
        model: 'claude-3-5-sonnet',
        usage: { input_tokens: 2, output_tokens: 3 },
      }),
      'anthropic',
      (client: ReturnType<typeof createAnthropicClient>) =>
        client.messages.create({ model: 'claude-3-5-sonnet' }),
    ],
    [
      'Gemini',
      createGeminiClient({
        modelVersion: 'gemini-2.5-flash',
        usageMetadata: { promptTokenCount: 2, candidatesTokenCount: 3 },
      }),
      'gemini',
      (client: ReturnType<typeof createGeminiClient>) =>
        client.models.generateContent({ model: 'gemini-2.5-flash' }),
    ],
  ])(
    'wraps %s clients and records the provider',
    async (_name, client, provider, call) => {
      lumen = new Lumen({ apiKey: 'test-key' });
      lumen.wrap(client);
      await call(client);

      expect(enqueueSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          response: expect.objectContaining({ provider }),
        }),
      );
    },
  );
});
