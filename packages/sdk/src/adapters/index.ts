import { OpenAIAdapter } from '../openai-adapter';
import type { LLMClient } from '../llm-client';

export interface AdapterFactory {
  supports(provider: unknown): boolean;
  create(provider: unknown): LLMClient;
}

export const adapters: AdapterFactory[] = [OpenAIAdapter];
