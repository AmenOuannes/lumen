import { AnthropicAdapter } from '#/anthropic-adapter';

function createClient(response: unknown) {
  return {
    messages: { create: jest.fn().mockResolvedValue(response) },
  };
}

describe('AnthropicAdapter', () => {
  it('detects Anthropic-shaped clients', () => {
    expect(AnthropicAdapter.supports({ messages: { create: jest.fn() } })).toBe(
      true,
    );
    expect(
      AnthropicAdapter.supports({
        chat: { completions: { create: jest.fn() } },
      }),
    ).toBe(false);
  });

  it('normalizes responses and computes known model pricing', async () => {
    const adapter = new AnthropicAdapter(
      createClient({
        model: 'claude-3-5-sonnet-20241022',
        usage: { input_tokens: 10, output_tokens: 5 },
      }),
    );

    const response = await adapter.generateResponse({
      model: 'claude-3-5-sonnet',
      prompt: 'Hello',
    });

    expect(response).toEqual({
      provider: 'anthropic',
      model: 'claude-3-5-sonnet-20241022',
      promptTokens: 10,
      completionTokens: 5,
      totalTokens: 15,
      status: 'success',
    });
    expect(adapter.computeCost(response)).toBe(10 * 0.000003 + 5 * 0.000015);
  });

  it('passes Anthropic arguments and returns unknown model cost as zero', async () => {
    const client = createClient({ model: 'custom-model', usage: {} });
    const adapter = new AnthropicAdapter(client);

    await adapter.generateResponse({ model: 'custom-model', prompt: 'Hello' });

    expect(client.messages.create).toHaveBeenCalledWith({
      model: 'custom-model',
      max_tokens: 1024,
      messages: [{ role: 'user', content: 'Hello' }],
    });
    expect(
      adapter.computeCost({
        provider: 'anthropic',
        model: 'custom-model',
        promptTokens: 10,
        completionTokens: 5,
        totalTokens: 15,
        status: 'success',
      }),
    ).toBe(0);
  });
});
