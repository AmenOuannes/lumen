import { GeminiAdapter } from '#/gemini-adapter';

function createClient(response: unknown) {
  return {
    models: { generateContent: jest.fn().mockResolvedValue(response) },
  };
}

describe('GeminiAdapter', () => {
  it('detects modern @google/genai clients', () => {
    expect(
      GeminiAdapter.supports({ models: { generateContent: jest.fn() } }),
    ).toBe(true);
    expect(GeminiAdapter.supports({ generateContent: jest.fn() })).toBe(false);
  });

  it('normalizes responses and computes known model pricing', async () => {
    const adapter = new GeminiAdapter(
      createClient({
        modelVersion: 'gemini-2.5-flash-001',
        usageMetadata: {
          promptTokenCount: 10,
          candidatesTokenCount: 5,
          totalTokenCount: 15,
        },
      }),
    );

    const response = await adapter.generateResponse({
      model: 'gemini-2.5-flash',
      prompt: 'Hello',
    });

    expect(response).toEqual({
      provider: 'gemini',
      model: 'gemini-2.5-flash-001',
      promptTokens: 10,
      completionTokens: 5,
      totalTokens: 15,
      status: 'success',
    });
    expect(adapter.computeCost(response)).toBe(10 * 0.0000003 + 5 * 0.0000025);
  });

  it('passes modern @google/genai arguments and handles missing usage', async () => {
    const client = createClient({ modelVersion: 'custom-model' });
    const adapter = new GeminiAdapter(client);

    await adapter.generateResponse({ model: 'custom-model', prompt: 'Hello' });

    expect(client.models.generateContent).toHaveBeenCalledWith({
      model: 'custom-model',
      contents: 'Hello',
    });
    expect(
      adapter.normalizeSuccessResponse({ modelVersion: 'custom-model' })
        .totalTokens,
    ).toBe(0);
  });
});
