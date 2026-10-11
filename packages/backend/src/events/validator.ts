import type { LumenEvent, ValidationError } from './types.js';

export function validateEvents(body: unknown): {
  events: LumenEvent[];
  errors: ValidationError[];
} {
  const errors: ValidationError[] = [];

  if (!isObject(body)) {
    errors.push({ field: 'body', message: 'Request body must be an object' });
    return { events: [], errors };
  }

  const rawEvents = (body as Record<string, unknown>).events;
  if (!Array.isArray(rawEvents)) {
    errors.push({ field: 'events', message: 'events must be an array' });
    return { events: [], errors };
  }

  const events: LumenEvent[] = [];
  for (let index = 0; index < rawEvents.length; index++) {
    const eventErrors = validateEvent(rawEvents[index], index);
    errors.push(...eventErrors);
    if (eventErrors.length === 0) {
      events.push(rawEvents[index] as LumenEvent);
    }
  }

  return { events, errors };
}

function validateEvent(event: unknown, index: number): ValidationError[] {
  const errors: ValidationError[] = [];
  const prefix = `events[${index}]`;

  if (!isObject(event)) {
    errors.push({ field: prefix, message: 'Event must be an object' });
    return errors;
  }

  const traceId = (event as Record<string, unknown>).traceId;
  if (typeof traceId !== 'string') {
    errors.push({
      field: `${prefix}.traceId`,
      message: 'traceId must be a string',
    });
  }

  const response = (event as Record<string, unknown>).response;
  errors.push(...validateResponse(response, prefix));

  const createdAt = (event as Record<string, unknown>).createdAt;
  if (typeof createdAt !== 'string') {
    errors.push({
      field: `${prefix}.createdAt`,
      message: 'createdAt must be a string',
    });
  } else if (Number.isNaN(Date.parse(createdAt))) {
    errors.push({
      field: `${prefix}.createdAt`,
      message: 'createdAt must be an ISO date',
    });
  }

  return errors;
}

function validateResponse(
  response: unknown,
  prefix: string,
): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!isObject(response)) {
    errors.push({
      field: `${prefix}.response`,
      message: 'response must be an object',
    });
    return errors;
  }

  const requiredStringFields = ['provider', 'model'];
  for (const field of requiredStringFields) {
    const value = (response as Record<string, unknown>)[field];
    if (typeof value !== 'string') {
      errors.push({
        field: `${prefix}.response.${field}`,
        message: `${field} must be a string`,
      });
    }
  }

  const requiredNumberFields = [
    'promptTokens',
    'completionTokens',
    'totalTokens',
    'costUsd',
    'latencyMs',
  ];
  for (const field of requiredNumberFields) {
    const value = (response as Record<string, unknown>)[field];
    if (typeof value !== 'number') {
      errors.push({
        field: `${prefix}.response.${field}`,
        message: `${field} must be a number`,
      });
    }
  }

  const status = (response as Record<string, unknown>).status;
  if (status !== 'success' && status !== 'error') {
    errors.push({
      field: `${prefix}.response.status`,
      message: 'status must be "success" or "error"',
    });
  }

  return errors;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
