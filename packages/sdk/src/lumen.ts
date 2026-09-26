import { HttpTransport } from './transport.js';
import { EventQueue } from './queue.js';
import { adapters } from './adapters/index.js';
import type { LLMClient } from './llm-client.js';
import type { LumenConfig, LumenEvent, LLMClientResponse } from './types.js';

interface OpenAICompatibleClient {
  chat: {
    completions: {
      create: (args: Record<string, unknown>) => Promise<unknown>;
    };
  };
}

export class Lumen {
  private transport: HttpTransport;
  private eventQueue: EventQueue;

  constructor(config: LumenConfig) {
    const apiUrl = config.apiUrl ?? 'https://api.lumen.dev';
    this.transport = new HttpTransport({ apiUrl, apiKey: config.apiKey });
    this.eventQueue = new EventQueue({
      sendBatch: this.transport.sendBatch.bind(this.transport),
      flushIntervalMs: config.flushIntervalMs,
      maxBatchSize: config.maxBatchSize,
      maxQueueSize: config.maxQueueSize,
      maxRetries: config.maxRetries,
      debug: config.debug,
    });
    this.eventQueue.start();
  }

  async stop(): Promise<void> {
    await this.eventQueue.stop();
  }

  wrap<T>(provider: T): T {
    const adapter = this.createAdapter(provider);
    const openAIProvider = provider as OpenAICompatibleClient;
    const original = openAIProvider.chat.completions.create.bind(
      openAIProvider.chat.completions,
    );

    openAIProvider.chat.completions.create = async (args) => {
      const startedAt = performance.now();
      try {
        const response = await original(args);
        const latencyMs = Math.round(performance.now() - startedAt);
        this.enqueue(this.buildSuccessResponse(adapter, response, latencyMs));
        return response;
      } catch (error) {
        const latencyMs = Math.round(performance.now() - startedAt);
        this.enqueue(this.buildErrorResponse(adapter, error, latencyMs));
        throw error;
      }
    };

    return provider;
  }

  private createAdapter(provider: unknown): LLMClient {
    const factory = adapters.find((adapter) => adapter.supports(provider));
    if (!factory) {
      throw new Error('Unsupported LLM client');
    }
    return factory.create(provider);
  }

  private enqueue(response: LLMClientResponse): void {
    const event: LumenEvent = {
      traceId: crypto.randomUUID(),
      response,
      createdAt: new Date().toISOString(),
    };
    this.eventQueue.enqueue(event);
  }

  private buildSuccessResponse(
    adapter: LLMClient,
    response: unknown,
    latencyMs: number,
  ): LLMClientResponse {
    const raw = adapter.normalizeSuccessResponse(response);
    return {
      ...raw,
      latencyMs,
      costUsd: adapter.computeCost(raw),
    };
  }

  private buildErrorResponse(
    adapter: LLMClient,
    error: unknown,
    latencyMs: number,
  ): LLMClientResponse {
    return {
      provider: adapter.provider,
      model: 'unknown',
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      status: 'error',
      latencyMs,
      costUsd: 0,
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
      errorType: error instanceof Error ? error.name : 'UnknownError',
    };
  }
}
