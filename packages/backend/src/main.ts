import { PrismaClient } from '@prisma/client';
import { buildApp } from './index';
import { InMemoryEventRepository } from './events/in-memory-repository';
import { PrismaEventRepository } from './events/prisma-repository';

const PORT = Number(process.env.PORT ?? '3001');

function createRepository() {
  if (!process.env.DATABASE_URL) {
    console.warn('[lumen-backend] DATABASE_URL not set; using in-memory repository');
    return new InMemoryEventRepository();
  }

  const prisma = new PrismaClient();
  return new PrismaEventRepository(prisma);
}

const repository = createRepository();
const app = buildApp(repository);

app.listen({ port: PORT, host: '0.0.0.0' }, (error) => {
  if (error) {
    app.log.error(error);
    process.exit(1);
  }
});
