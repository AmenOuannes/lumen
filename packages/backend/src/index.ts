import Fastify from 'fastify';
import { validateEvents } from './events/validator';

export function buildApp() {
  const app = Fastify({
    logger: false,
  });

  app.post('/v1/events', async (request, reply) => {
    const { events, errors } = validateEvents(request.body);

    if (errors.length > 0) {
      return reply.status(400).send({ received: false, errors });
    }

    return reply.send({ received: true, count: events.length });
  });

  app.get('/health', async (_request, reply) => {
    return reply.send({ status: 'ok' });
  });

  return app;
}
