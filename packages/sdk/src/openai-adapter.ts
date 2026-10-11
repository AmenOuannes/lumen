import type { LLMClient, LLMGenerateArgs } from './llm-client.js';
import type { LLMRawResponse, LumenProvider } from './types.js';

const PRICES: Record<string, { prompt: number; completion: number }> = {
  'gpt-4o-mini': { prompt: 0.00000015, completion: 0.0000006 },
  'gpt-4o': { prompt: 0.0000025, completion: 0.00001 },
};

interface OpenAIResponse {
  model: string;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

interface OpenAIChatCompletions {
  create: (args: Record<string, unknown>) => Promise<unknown>;
}

export interface OpenAIClient {
  chat: {
    completions: OpenAIChatCompletions;
  };
}

export class OpenAIAdapter implements LLMClient {
  provider: LumenProvider = 'openai';

  constructor(private client: OpenAIClient) {}

  wrap<T>(
    provider: T,
    onStart: () => number,
    onSuccess: (response: unknown, startedAt: number) => void,
    onError: (error: unknown, startedAt: number) => void,
  ): T {
    const client = provider as OpenAIClient;
    const original = client.chat.completions.create.bind(
      client.chat.completions,
    );
    client.chat.completions.create = async (args) => {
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

  static supports(provider: unknown): boolean {
    return (
      typeof provider === 'object' &&
      provider !== null &&
      'chat' in provider &&
      typeof (provider as Record<string, unknown>).chat === 'object' &&
      (provider as { chat: { completions?: unknown } }).chat.completions !==
        undefined &&
      typeof (provider as { chat: { completions: { create?: unknown } } }).chat
        .completions.create === 'function'
    );
  }

  static create(provider: unknown): OpenAIAdapter {
    return new OpenAIAdapter(provider as OpenAIClient);
  }

  async generateResponse(args: LLMGenerateArgs): Promise<LLMRawResponse> {
    const response = await this.client.chat.completions.create({
      model: args.model,
      messages: [{ role: 'user', content: args.prompt }],
    });

    return this.normalizeSuccessResponse(response);
  }

  computeCost(raw: LLMRawResponse): number {
    const baseModel = this.getBaseModelName(raw.model);
    const pricing = this.getPricing(baseModel);
    return (
      raw.promptTokens * pricing.prompt +
      raw.completionTokens * pricing.completion
    );
  }

  normalizeSuccessResponse(response: unknown): LLMRawResponse {
    const openAIResponse = response as OpenAIResponse;

    return {
      provider: this.provider,
      model: openAIResponse.model,
      promptTokens: openAIResponse.usage?.prompt_tokens ?? 0,
      completionTokens: openAIResponse.usage?.completion_tokens ?? 0,
      totalTokens: openAIResponse.usage?.total_tokens ?? 0,
      status: 'success',
    };
  }

  private getPricing(model: string): { prompt: number; completion: number } {
    return PRICES[model] ?? { prompt: 0, completion: 0 };
  }

  private getBaseModelName(model: string): string {
    const knownBases = Object.keys(PRICES).sort((a, b) => b.length - a.length);
    for (const base of knownBases) {
      if (model === base || model.startsWith(`${base}-`)) {
        return base;
      }
    }
    return model;
  }
}

function isOpenAICompatible(provider: unknown): provider is OpenAIClient {
  return (
    typeof provider === 'object' &&
    provider !== null &&
    'chat' in provider &&
    typeof (provider as Record<string, unknown>).chat === 'object' &&
    (provider as { chat: { completions?: unknown } }).chat.completions !==
      undefined &&
    typeof (provider as { chat: { completions: { create?: unknown } } }).chat
      .completions.create === 'function'
  );
}
