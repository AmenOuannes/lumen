export type LumenProvider = 'openai' | 'anthropic' | 'gemini';

export type LumenEventStatus = 'success' | 'error';

export interface LLMClientResponse {
  provider: LumenProvider;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costUsd: number;
  latencyMs: number;
  status: LumenEventStatus;
  errorMessage?: string;
  errorType?: string;
  metadata?: Record<string, unknown>;
}

export interface LumenEvent {
  traceId: string;
  spanId?: string;
  parentSpanId?: string;
  response: LLMClientResponse;
  createdAt: string;
}

export interface LumenConfig {
  apiKey: string;
  apiUrl?: string;
  flushIntervalMs?: number;
  maxBatchSize?: number;
  maxQueueSize?: number;
  maxRetries?: number;
  disabled?: boolean;
  debug?: boolean;
}
