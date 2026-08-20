export interface LumenEvent {
  traceId: string;
  spanId?: string;
  parentSpanId?: string;
  response: {
    provider: string;
    model: string;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    costUsd: number;
    latencyMs: number;
    status: 'success' | 'error';
    errorMessage?: string;
    errorType?: string;
    metadata?: Record<string, unknown>;
  };
  createdAt: string;
}

export interface IngestEventsRequest {
  events: LumenEvent[];
}

export interface IngestEventsResponse {
  received: boolean;
  count: number;
}

export interface ValidationError {
  field: string;
  message: string;
}
