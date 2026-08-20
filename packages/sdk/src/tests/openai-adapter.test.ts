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

describe('OpenAIAdapter', () => {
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
