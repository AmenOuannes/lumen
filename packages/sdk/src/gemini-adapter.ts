import type { LLMClient, LLMGenerateArgs } from './llm-client.js';
import type { LLMRawResponse, LumenProvider } from './types.js';

const PRICES: Record<string, { prompt: number; completion: number }> = {
  'gemini-2.5-flash': { prompt: 0.0000003, completion: 0.0000025 },
  'gemini-2.5-pro': { prompt: 0.00000125, completion: 0.00001 },
  'gemini-2.0-flash': { prompt: 0.0000001, completion: 0.0000004 },
  'gemini-1.5-flash': { prompt: 0.000000075, completion: 0.0000003 },
  'gemini-1.5-pro': { prompt: 0.00000125, completion: 0.000005 },
};

interface GeminiResponse {
  modelVersion?: string;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
}

export interface GeminiClient {
  models: {
    generateContent: (args: Record<string, unknown>) => Promise<unknown>;
  };
}

export class GeminiAdapter implements LLMClient {
  provider: LumenProvider = 'gemini';

  constructor(private client: GeminiClient) {}

  static supports(provider: unknown): boolean {
    return hasMethod(provider, 'models', 'generateContent');
  }

  static create(provider: unknown): GeminiAdapter {
    return new GeminiAdapter(provider as GeminiClient);
  }

  wrap<T>(
    provider: T,
    onStart: () => number,
    onSuccess: (response: unknown, startedAt: number) => void,
    onError: (error: unknown, startedAt: number) => void,
  ): T {
    const client = provider as GeminiClient;
    const original = client.models.generateContent.bind(client.models);
    client.models.generateContent = async (args) => {
      const startedAt = onStart();
      try {
        const response = await original(args);
        onSuccess(response, startedAt);
        return response;
      } catch (error) {
        onError(error, startedAt);
        throw error;
      }
    };
    return provider;
  }

  async generateResponse(args: LLMGenerateArgs): Promise<LLMRawResponse> {
    const response = await this.client.models.generateContent({
      model: args.model,
      contents: args.prompt,
    });
    return this.normalizeSuccessResponse(response);
  }

  normalizeSuccessResponse(response: unknown): LLMRawResponse {
    const result = response as GeminiResponse;
    const usage = result.usageMetadata;
    const promptTokens = usage?.promptTokenCount ?? 0;
    const completionTokens = usage?.candidatesTokenCount ?? 0;
    return {
      provider: this.provider,
      model: result.modelVersion ?? 'unknown',
      promptTokens,
      completionTokens,
      totalTokens: usage?.totalTokenCount ?? promptTokens + completionTokens,
      status: 'success',
    };
  }

  computeCost(raw: LLMRawResponse): number {
    const pricing = findPricing(PRICES, raw.model);
    return (
      raw.promptTokens * pricing.prompt +
      raw.completionTokens * pricing.completion
    );
  }
}

function hasMethod(value: unknown, property: string, method: string): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const child = (value as Record<string, unknown>)[property];
  return (
    typeof child === 'object' &&
    child !== null &&
    typeof (child as Record<string, unknown>)[method] === 'function'
  );
}

function findPricing(
  prices: Record<string, { prompt: number; completion: number }>,
  model: string,
): { prompt: number; completion: number } {
  const base = Object.keys(prices)
    .sort((a, b) => b.length - a.length)
    .find((name) => model === name || model.startsWith(`${name}-`));
  return base === undefined ? { prompt: 0, completion: 0 } : prices[base]!;
}
