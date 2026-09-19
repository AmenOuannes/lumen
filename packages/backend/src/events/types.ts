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

export interface MetricsSummary {
  totalEvents: number;
  totalCostUsd: number;
  avgLatencyMs: number;
  errorRate: number;
  totalTokens: number;
  groups?: Record<string, MetricsSummary>;
}

export type EventStatus = LumenEvent['response']['status'];

export interface EventFilters {
  provider?: string;
  model?: string;
  status?: EventStatus;
  from?: Date;
  to?: Date;
}

export interface EventPagination {
  limit: number;
  offset: number;
}

export interface EventPage {
  events: LumenEvent[];
  total: number;
}

export interface ValidationError {
  field: string;
  message: string;
}

export class ValidationErrorException extends Error {
  constructor(public readonly errors: ValidationError[]) {
    super('Invalid event payload');
  }
}
