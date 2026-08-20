import { HttpTransport } from './transport';
import { EventQueue } from './queue';
import type { LumenConfig } from './types';

interface OpenAIResponse {
  model: string;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

interface OpenAIClient {
  chat: {
    completions: {
      create: (args: Record<string, unknown>) => Promise<OpenAIResponse>;
    };
  };
}

export class Lumen {
  private transport: HttpTransport;
  private eventQueue: EventQueue;
  private provider: any;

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

  wrap<T extends OpenAIClient>(provider: T): T {
    this.provider = provider;

    const original = provider.chat.completions.create.bind(
      provider.chat.completions,
    );

    provider.chat.completions.create = async (args) => {
      const startedAt = Date.now();
      const response = await original(args);
      const latencyMs = Date.now() - startedAt;

      // Event recording will be added in the next step.
      void latencyMs;

      return response;
    };

    return provider;
  }
}