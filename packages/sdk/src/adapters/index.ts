import { OpenAIAdapter } from '../openai-adapter.js';
import type { LLMClient } from '../llm-client.js';

export interface AdapterFactory {
  supports(provider: unknown): boolean;
  create(provider: unknown): LLMClient;
}

export const adapters: AdapterFactory[] = [OpenAIAdapter];
