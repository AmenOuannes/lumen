import Fastify from 'fastify';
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

  app.get('/health', async (_request, reply) => {
    return reply.send({ status: 'ok' });
  });

  return app;
}
