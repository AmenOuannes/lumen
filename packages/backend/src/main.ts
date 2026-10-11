import { PrismaClient } from '@prisma/client';
import { buildApp } from './index.js';
import { InMemoryEventRepository } from './events/in-memory-repository.js';
import { PrismaEventRepository } from './events/prisma-repository.js';

const PORT = Number(process.env.PORT ?? '3001');
const API_KEY = process.env.LUMEN_API_KEY;

if (!API_KEY) {
  throw new Error('LUMEN_API_KEY must be configured');
}

function createRepository() {
  if (!process.env.DATABASE_URL) {
    console.warn(
      '[lumen-backend] DATABASE_URL not set; using in-memory repository',
    );
    return new InMemoryEventRepository();
  }

  const prisma = new PrismaClient();
  return new PrismaEventRepository(prisma);
}

const repository = createRepository();
const app = buildApp(repository, {
  apiKey: API_KEY,
  corsOrigin: process.env.LUMEN_CORS_ORIGIN,
});

app.listen({ port: PORT, host: '0.0.0.0' }, (error) => {
  if (error) {
    app.log.error(error);
    process.exit(1);
  }
});
