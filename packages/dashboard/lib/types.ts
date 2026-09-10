export interface LumenEventResponse {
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
}

export interface LumenEvent {
  traceId: string;
  spanId?: string;
  parentSpanId?: string;
  response: LumenEventResponse;
  createdAt: string;
}

export interface MetricsSummary {
  totalEvents: number;
  totalCostUsd: number;
  avgLatencyMs: number;
  errorRate: number;
  totalTokens: number;
}
