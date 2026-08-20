import Fastify from 'fastify';

const PORT = Number(process.env.PORT ?? '3001');

const app = Fastify({
  logger: true,
});

app.post('/v1/events', async (request, reply) => {
  const body = request.body as { events?: unknown[] };
  request.log.info({ events: body.events }, 'Received events');
  return reply.send({ received: true, count: body.events?.length ?? 0 });
});

app.get('/health', async (_request, reply) => {
  return reply.send({ status: 'ok' });
});

app.listen({ port: PORT, host: '0.0.0.0' }, (error) => {
  if (error) {
    app.log.error(error);
    process.exit(1);
  }
});
