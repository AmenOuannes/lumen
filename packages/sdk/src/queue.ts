import type { LumenEvent } from './types.js';

export const DEFAULT_FLUSH_INTERVAL_MS = 1000;
export const DEFAULT_MAX_BATCH_SIZE = 50;
export const DEFAULT_MAX_QUEUE_SIZE = 1000;
export const DEFAULT_MAX_RETRIES = 2;
export const INITIAL_RETRY_AFTER_MS = 100;
export const MAX_RETRY_AFTER_MS = 2000;

export interface EventQueueOptions {
  sendBatch: (events: LumenEvent[]) => Promise<void>;
  flushIntervalMs?: number | undefined;
  maxBatchSize?: number | undefined;
  maxQueueSize?: number | undefined;
  maxRetries?: number | undefined;
  debug?: boolean | undefined;
}

export class EventQueue {
  private items: LumenEvent[] = [];
  private flushIntervalMs: number;
  private maxBatchSize: number;
  private maxQueueSize: number;
  private maxRetries: number;
  private sendBatch: (events: LumenEvent[]) => Promise<void>;
  private debug: boolean;

  private timer: ReturnType<typeof setInterval> | null = null;
  private retryTimeout: ReturnType<typeof setTimeout> | null = null;
  private retryCount = 0;
  private retryAfterMs = INITIAL_RETRY_AFTER_MS;
  private isFlushing = false;

  constructor(options: EventQueueOptions) {
    this.sendBatch = options.sendBatch;
    this.flushIntervalMs = options.flushIntervalMs ?? DEFAULT_FLUSH_INTERVAL_MS;
    this.maxBatchSize = options.maxBatchSize ?? DEFAULT_MAX_BATCH_SIZE;
    this.maxQueueSize = options.maxQueueSize ?? DEFAULT_MAX_QUEUE_SIZE;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.debug = options.debug ?? false;
  }

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => this.flush(), this.flushIntervalMs);
  }

  async stop(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.retryTimeout) {
      clearTimeout(this.retryTimeout);
      this.retryTimeout = null;
    }
    await this.flush();
  }

  enqueue(event: LumenEvent): void {
    if (this.items.length >= this.maxQueueSize) {
      this.warn('Queue overflow; dropping oldest event');
      this.items.shift();
    }
    this.items.push(event);

    if (this.items.length >= this.maxBatchSize) {
      this.flush();
    }
  }

  private warn(message: string): void {
    if (this.debug) {
      console.warn(`[lumen-sdk] ${message}`);
    }
  }

  private scheduleRetry(): void {
    const delay = this.retryAfterMs;
    this.retryAfterMs = Math.min(this.retryAfterMs * 2, MAX_RETRY_AFTER_MS);
    this.retryCount += 1;
    this.retryTimeout = setTimeout(() => {
      this.retryTimeout = null;
      this.flush();
    }, delay);
  }

  private resetRetry(): void {
    this.retryCount = 0;
    this.retryAfterMs = INITIAL_RETRY_AFTER_MS;
    if (this.retryTimeout) {
      clearTimeout(this.retryTimeout);
      this.retryTimeout = null;
    }
  }

  private async flush(): Promise<void> {
    if (this.isFlushing || this.items.length === 0) return;

    this.isFlushing = true;
    const batch = this.items.splice(0, this.maxBatchSize);

    try {
      await this.sendBatch(batch);
      this.resetRetry();
    } catch (error) {
      this.warn(`Failed to send batch: ${error}`);

      if (this.retryCount < this.maxRetries) {
        this.items.unshift(...batch);
        this.scheduleRetry();
      } else {
        this.warn('Max retries exceeded; dropping batch');
        this.resetRetry();
      }
    } finally {
      this.isFlushing = false;
    }
  }
}
