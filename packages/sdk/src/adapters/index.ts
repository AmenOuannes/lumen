import { OpenAIAdapter } from '../openai-adapter.js';
import { AnthropicAdapter } from '../anthropic-adapter.js';
import { GeminiAdapter } from '../gemini-adapter.js';
import type { LLMClient } from '../llm-client.js';

export interface AdapterFactory {
  supports(provider: unknown): boolean;
  create(provider: unknown): LLMClient;
}

export const adapters: AdapterFactory[] = [
  OpenAIAdapter,
  AnthropicAdapter,
  GeminiAdapter,
];
