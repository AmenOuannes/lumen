import type { LLMClient, LLMGenerateArgs } from './llm-client';
import type { LLMRawResponse, LumenProvider } from './types';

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

  static supports(provider: unknown): boolean {
    return (
      typeof provider === 'object' &&
      provider !== null &&
      'chat' in provider &&
      typeof (provider as Record<string, unknown>).chat === 'object' &&
      (provider as { chat: { completions?: unknown } }).chat.completions !== undefined &&
      typeof (provider as { chat: { completions: { create?: unknown } } }).chat.completions
        .create === 'function'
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
    const pricing = this.getPricing(raw.model);
    return raw.promptTokens * pricing.prompt + raw.completionTokens * pricing.completion;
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
    const prices: Record<string, { prompt: number; completion: number }> = {
      'gpt-4o-mini': { prompt: 0.00000015, completion: 0.0000006 },
      'gpt-4o': { prompt: 0.0000025, completion: 0.00001 },
    };
    return prices[model] ?? { prompt: 0, completion: 0 };
  }
}

function isOpenAICompatible(provider: unknown): provider is OpenAIClient {
  return (
    typeof provider === 'object' &&
    provider !== null &&
    'chat' in provider &&
    typeof (provider as Record<string, unknown>).chat === 'object' &&
    (provider as { chat: { completions?: unknown } }).chat.completions !== undefined &&
    typeof (provider as { chat: { completions: { create?: unknown } } }).chat.completions.create ===
      'function'
  );
}
