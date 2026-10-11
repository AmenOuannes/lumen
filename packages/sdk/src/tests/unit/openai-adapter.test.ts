import { OpenAIAdapter } from '#/openai-adapter';

function createOpenAIClient(response: unknown) {
  return {
    chat: {
      completions: {
        create: jest.fn().mockResolvedValue(response),
      },
    },
  };
}

function rawResponse(overrides: Record<string, unknown> = {}) {
  return {
    provider: 'openai' as const,
    model: 'gpt-4o-mini',
    promptTokens: 10,
    completionTokens: 5,
    totalTokens: 15,
    status: 'success' as const,
    ...overrides,
  };
}

describe('OpenAIAdapter', () => {
  describe('supports', () => {
    it('returns true for OpenAI-shaped clients', () => {
      const client = {
        chat: {
          completions: {
            create: jest.fn(),
          },
        },
      };

      expect(OpenAIAdapter.supports(client)).toBe(true);
    });

    it('returns false for non-object values', () => {
      expect(OpenAIAdapter.supports(null)).toBe(false);
      expect(OpenAIAdapter.supports(undefined)).toBe(false);
      expect(OpenAIAdapter.supports('openai')).toBe(false);
    });

    it('returns false when chat.completions.create is missing', () => {
      expect(OpenAIAdapter.supports({})).toBe(false);
      expect(OpenAIAdapter.supports({ chat: {} })).toBe(false);
      expect(OpenAIAdapter.supports({ chat: { completions: {} } })).toBe(false);
    });
  });

  describe('computeCost', () => {
    it('computes cost for gpt-4o-mini', () => {
      const adapter = new OpenAIAdapter({
        chat: { completions: { create: jest.fn() } },
      });
      const cost = adapter.computeCost(rawResponse({ model: 'gpt-4o-mini' }));

      expect(cost).toBe(10 * 0.00000015 + 5 * 0.0000006);
    });

    it('returns zero for unknown models', () => {
      const adapter = new OpenAIAdapter({
        chat: { completions: { create: jest.fn() } },
      });
      const cost = adapter.computeCost(rawResponse({ model: 'unknown-model' }));

      expect(cost).toBe(0);
    });

    it('normalizes dated model IDs before pricing lookup', () => {
      const adapter = new OpenAIAdapter({
        chat: { completions: { create: jest.fn() } },
      });
      const cost = adapter.computeCost(
        rawResponse({ model: 'gpt-4o-mini-2024-07-18' }),
      );

      expect(cost).toBe(10 * 0.00000015 + 5 * 0.0000006);
    });
  });

  describe('generateResponse', () => {
    it('normalizes a successful response', async () => {
      const client = createOpenAIClient({
        model: 'gpt-4o-mini',
        usage: {
          prompt_tokens: 10,
          completion_tokens: 5,
          total_tokens: 15,
        },
      });

      const adapter = new OpenAIAdapter(client);
      const result = await adapter.generateResponse({
        model: 'gpt-4o-mini',
        prompt: 'Hello',
      });

      expect(result).toEqual({
        provider: 'openai',
        model: 'gpt-4o-mini',
        promptTokens: 10,
        completionTokens: 5,
        totalTokens: 15,
        status: 'success',
      });
    });

    it('falls back to zero tokens when usage is missing', async () => {
      const client = createOpenAIClient({
        model: 'gpt-4o-mini',
      });

      const adapter = new OpenAIAdapter(client);
      const result = await adapter.generateResponse({
        model: 'gpt-4o-mini',
        prompt: 'Hello',
      });

      expect(result.promptTokens).toBe(0);
      expect(result.completionTokens).toBe(0);
      expect(result.totalTokens).toBe(0);
    });

    it('passes the correct arguments to the client', async () => {
      const client = createOpenAIClient({
        model: 'gpt-4o-mini',
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      });

      const adapter = new OpenAIAdapter(client);
      await adapter.generateResponse({
        model: 'gpt-4o-mini',
        prompt: 'Hello',
      });

      expect(client.chat.completions.create).toHaveBeenCalledWith({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: 'Hello' }],
      });
    });
  });
});
