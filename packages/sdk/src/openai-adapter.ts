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
  create: (args: Record<string, unknown>) => Promise<OpenAIResponse>;
}

interface OpenAIClient {
  chat: {
    completions: OpenAIChatCompletions;
  };
}

export class OpenAIAdapter implements LLMClient {
  provider: LumenProvider = 'openai';

  constructor(private client: OpenAIClient) {}

  async generateResponse(args: LLMGenerateArgs): Promise<LLMRawResponse> {
    const response = await this.client.chat.completions.create({
      model: args.model,
      messages: [{ role: 'user', content: args.prompt }],
    });

    return {
      provider: this.provider,
      model: response.model,
      promptTokens: response.usage?.prompt_tokens ?? 0,
      completionTokens: response.usage?.completion_tokens ?? 0,
      totalTokens: response.usage?.total_tokens ?? 0,
      status: 'success',
    };
  }
}
