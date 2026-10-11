import Fastify from 'fastify';
import cors from '@fastify/cors';
import type { EventRepository } from './events/repository.js';
import { EventService } from './events/service.js';
import { ValidationErrorException } from './events/types.js';
import type { EventFilters, EventStatus } from './events/types.js';
import { timingSafeEqual } from 'node:crypto';

interface BuildAppOptions {
  apiKey: string;
  corsOrigin?: string;
  logger?: boolean;
}

export function buildApp(
  repository: EventRepository,
  options: BuildAppOptions,
) {
  const app = Fastify({
    logger:
      options.logger === false
        ? false
        : {
            transport: {
              target: 'pino-pretty',
              options: {
                colorize: true,
                translateTime: 'SYS:standard',
                ignore: 'pid,hostname',
              },
            },
          },
  });

  app.register(cors, { origin: options.corsOrigin ?? false });

  app.setErrorHandler((error, request, reply) => {
    request.log.error(error);
    return reply.status(500).send({ error: 'Internal Server Error' });
  });

  app.addHook('onRequest', async (request, reply) => {
    if (!request.url.startsWith('/v1/')) return;

    const authorization = request.headers.authorization;
    const [scheme, providedKey] = authorization?.split(' ') ?? [];
    const expected = Buffer.from(options.apiKey);
    const provided = Buffer.from(providedKey ?? '');
    const valid =
      scheme === 'Bearer' &&
      provided.length === expected.length &&
      timingSafeEqual(provided, expected);

    if (!valid) {
      return reply.status(401).send({ error: 'Unauthorized' });
    }
  });

  const service = new EventService(repository);

  app.post('/v1/events', async (request, reply) => {
    try {
      const count = await service.ingest(request.body);
      return reply.send({ received: true, count });
    } catch (error) {
      if (error instanceof ValidationErrorException) {
        return reply.status(400).send({ received: false });
      }
      throw error;
    }
  });

  app.get('/v1/events', async (request, reply) => {
    try {
      const query = parseQuery(request.query as Record<string, unknown>);
      const page = await service.findMany(query.filters, query.pagination);
      return reply.send({
        events: page.events,
        pagination: { ...query.pagination, total: page.total },
      });
    } catch (error) {
      if (error instanceof QueryValidationError) {
        return reply.status(400).send({ error: error.message });
      }
      throw error;
    }
  });

  app.get('/v1/metrics/summary', async (request, reply) => {
    try {
      const query = parseQuery(request.query as Record<string, unknown>);
      const summary = await service.summarize(query.filters, query.groupBy);
      return reply.send(summary);
    } catch (error) {
      if (error instanceof QueryValidationError) {
        return reply.status(400).send({ error: error.message });
      }
      throw error;
    }
  });

  app.get('/health', async (_request, reply) => {
    return reply.send({ status: 'ok' });
  });

  return app;
}

function parseQuery(query: Record<string, unknown>) {
  const limit = parseInteger(query.limit, 50, 1, 200);
  const offset = parseInteger(query.offset, 0, 0, 10_000);
  const filters: EventFilters = {
    provider: parseOptionalString(query.provider),
    model: parseOptionalString(query.model),
    status: parseStatus(query.status),
    from: parseDate(query.from, 'from'),
    to: parseDate(query.to, 'to'),
  };

  if (
    filters.from &&
    filters.to &&
    filters.from.getTime() >= filters.to.getTime()
  ) {
    throw new QueryValidationError('from must be earlier than to');
  }

  const groupBy: 'model' | undefined =
    query.groupBy === undefined
      ? undefined
      : query.groupBy === 'model'
        ? 'model'
        : invalid('groupBy');
  return { filters, pagination: { limit, offset }, groupBy };
}

function parseInteger(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw new QueryValidationError('numeric query values are invalid');
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    throw new QueryValidationError(
      `numeric query values must be between ${min} and ${max}`,
    );
  }
  return parsed;
}

function parseOptionalString(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.length === 0) {
    throw new QueryValidationError('filter values must be non-empty strings');
  }
  return value;
}

function parseStatus(value: unknown): EventStatus | undefined {
  const status = parseOptionalString(value);
  if (status === undefined) return undefined;
  if (status !== 'success' && status !== 'error') {
    throw new QueryValidationError('status must be success or error');
  }
  return status;
}

function parseDate(value: unknown, field: string): Date | undefined {
  const date = parseOptionalString(value);
  if (date === undefined) return undefined;
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime()))
    throw new QueryValidationError(`${field} must be an ISO date`);
  return parsed;
}

function invalid(field: string): never {
  throw new QueryValidationError(`${field} must be model`);
}

class QueryValidationError extends Error {}
