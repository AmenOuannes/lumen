import type { LumenEvent } from './types';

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
  private retryCount = 0;
  private retryAfterMs = 1000;
  private nextFlushAllowedAt = 0;
  private isFlushing = false;

  constructor(options: EventQueueOptions) {
    this.sendBatch = options.sendBatch;
    this.flushIntervalMs = options.flushIntervalMs ?? 500;
    this.maxBatchSize = options.maxBatchSize ?? 50;
    this.maxQueueSize = options.maxQueueSize ?? 1000;
    this.maxRetries = options.maxRetries ?? 5;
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
    this.nextFlushAllowedAt = Date.now() + this.retryAfterMs;
    this.retryAfterMs *= 2;
    this.retryCount += 1;
  }

  private resetRetry(): void {
    this.retryCount = 0;
    this.retryAfterMs = 1000;
    this.nextFlushAllowedAt = 0;
  }

  private async flush(): Promise<void> {
    if (this.isFlushing || this.items.length === 0) return;
    if (Date.now() < this.nextFlushAllowedAt) return;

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
