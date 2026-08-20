import { buildApp } from './index';

const PORT = Number(process.env.PORT ?? '3001');

const app = buildApp();

app.listen({ port: PORT, host: '0.0.0.0' }, (error) => {
  if (error) {
    app.log.error(error);
    process.exit(1);
  }
});
