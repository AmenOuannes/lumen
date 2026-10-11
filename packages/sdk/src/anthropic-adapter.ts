import type { LLMClient, LLMGenerateArgs } from './llm-client.js';
import type { LLMRawResponse, LumenProvider } from './types.js';

const PRICES: Record<string, { prompt: number; completion: number }> = {
  'claude-3-5-haiku': { prompt: 0.0000008, completion: 0.000004 },
  'claude-3-5-sonnet': { prompt: 0.000003, completion: 0.000015 },
  'claude-3-7-sonnet': { prompt: 0.000003, completion: 0.000015 },
  'claude-sonnet-4': { prompt: 0.000003, completion: 0.000015 },
  'claude-3-opus': { prompt: 0.000015, completion: 0.000075 },
  'claude-opus-4': { prompt: 0.000015, completion: 0.000075 },
};

interface AnthropicResponse {
  model?: string;
  usage?: { input_tokens?: number; output_tokens?: number };
}

export interface AnthropicClient {
  messages: {
    create: (args: Record<string, unknown>) => Promise<unknown>;
  };
}

export class AnthropicAdapter implements LLMClient {
  provider: LumenProvider = 'anthropic';

  constructor(private client: AnthropicClient) {}

  static supports(provider: unknown): boolean {
    return hasMethod(provider, 'messages', 'create');
  }

  static create(provider: unknown): AnthropicAdapter {
    return new AnthropicAdapter(provider as AnthropicClient);
  }

  wrap<T>(
    provider: T,
    onStart: () => number,
    onSuccess: (response: unknown, startedAt: number) => void,
    onError: (error: unknown, startedAt: number) => void,
  ): T {
    const client = provider as AnthropicClient;
    const original = client.messages.create.bind(client.messages);
    client.messages.create = async (args) => {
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
    const response = await this.client.messages.create({
      model: args.model,
      max_tokens: 1024,
      messages: [{ role: 'user', content: args.prompt }],
    });
    return this.normalizeSuccessResponse(response);
  }

  normalizeSuccessResponse(response: unknown): LLMRawResponse {
    const result = response as AnthropicResponse;
    const promptTokens = result.usage?.input_tokens ?? 0;
    const completionTokens = result.usage?.output_tokens ?? 0;
    return {
      provider: this.provider,
      model: result.model ?? 'unknown',
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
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
