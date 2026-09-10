import Fastify from 'fastify';
import cors from '@fastify/cors';
import type { EventRepository } from './events/repository';
import { EventService } from './events/service';
import { ValidationErrorException } from './events/types';

export function buildApp(repository: EventRepository) {
  const app = Fastify({
    logger: {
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

  app.register(cors, { origin: true });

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
    const { limit } = request.query as { limit?: string };
    const parsed = Number(limit ?? '50');
    const safeLimit = Number.isFinite(parsed) ? Math.min(Math.max(1, parsed), 200) : 50;
    const events = await service.findRecent(safeLimit);
    return reply.send({ events });
  });

  app.get('/v1/metrics/summary', async (_request, reply) => {
    const summary = await service.summarize();
    return reply.send(summary);
  });

  app.get('/health', async (_request, reply) => {
    return reply.send({ status: 'ok' });
  });

  return app;
}
