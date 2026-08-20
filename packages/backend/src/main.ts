import { buildApp } from './index';
import { InMemoryEventRepository } from './events/in-memory-repository';

const PORT = Number(process.env.PORT ?? '3001');

const repository = new InMemoryEventRepository();
const app = buildApp(repository);

app.listen({ port: PORT, host: '0.0.0.0' }, (error) => {
  if (error) {
    app.log.error(error);
    process.exit(1);
  }
});
