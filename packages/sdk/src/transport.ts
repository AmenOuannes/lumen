import type { LumenEvent } from './types.js';

export interface HttpTransportOptions {
  apiUrl: string;
  apiKey: string;
}

export class HttpTransport {
  private apiUrl: string;
  private apiKey: string;

  constructor(options: HttpTransportOptions) {
    this.apiUrl = options.apiUrl;
    this.apiKey = options.apiKey;
  }

  async sendBatch(events: LumenEvent[]): Promise<void> {
    const response = await fetch(`${this.apiUrl}/v1/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ events }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
  }
}
