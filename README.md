# Lumen — LLM Observability Platform

> A lightweight, open-source alternative to LangSmith and Logfire. Lumen intercepts LLM API calls and logs latency, token usage, cost, and errors — then visualizes everything in a dashboard.

![License](https://img.shields.io/badge/license-MIT-blue.svg)

---

## Features

- **Auto-instrumentation** — wrap your OpenAI, Anthropic, or Gemini client in one line
- **Non-blocking SDK** — events are batched and sent asynchronously; your app is never slowed down
- **Dashboard metrics** — cost, latency, token usage, and error rate charts refreshed through HTTP polling
- **Cost tracking** — per-model pricing with automatic cost calculation
- **Resilient by design** — exponential backoff, graceful degradation, and zero impact on the host app
- **Self-hostable** — run everything locally with Docker Compose

---

## Quick Start

### 1. Install the SDK

```bash
npm install lumen-sdk
```

### 2. Wrap your LLM client

```typescript
import { Lumen } from 'lumen-sdk';
import OpenAI from 'openai';

const lumen = new Lumen({ apiKey: 'lmn_...' });
const openai = lumen.wrap(new OpenAI());

// Every call is now automatically tracked
const response = await openai.chat.completions.create({
  model: 'gpt-4o-mini',
  messages: [{ role: 'user', content: 'Hello, world!' }],
});
```

### 3. Run the dashboard locally

```bash
npm install
export LUMEN_API_KEY="$(openssl rand -hex 32)"
docker compose up --build
```

Compose starts PostgreSQL, applies Prisma migrations, and starts the backend and
dashboard. Open <http://localhost:3000> for the dashboard and
<http://localhost:3001/health> for the backend health check. The backend
requires `Authorization: Bearer $LUMEN_API_KEY` for all `/v1/*` requests.
`/health` remains public. To stop the stack, press `Ctrl+C`; use
`docker compose down -v` to also delete the local database volume.

To run the apps without Docker, start PostgreSQL separately, set
`DATABASE_URL`, `LUMEN_API_KEY`, and `LUMEN_CORS_ORIGIN`, apply migrations with
`npx prisma migrate dev --schema packages/backend/prisma/schema.prisma`, then
run `npm run backend:dev` and `npm run dashboard:dev` in separate terminals.

### Checks and release

Run `npm run format:check`, `npm run test:unit`, `npm run test:integration`,
and `npm run build` before you open a pull request. CI runs these checks and
builds the Docker Compose stack. After the release changes merge to `main`, push
a version tag such as `v0.1.0`; GitHub Actions creates a release with generated
release notes.

---

## Architecture

```
Your App
   │
   ▼
Lumen SDK (TypeScript)     ← wraps LLM clients, batches events
   │
   ▼
Lumen Backend (Node.js)    ← ingests events, serves metrics
   │
   ├──▶ PostgreSQL        ← persistent trace storage
   │
   └──▶ Dashboard          ← metrics refreshed through HTTP polling
```

---

## Packages

| Package                                      | Description                                 |
| -------------------------------------------- | ------------------------------------------- |
| [`packages/sdk`](./packages/sdk)             | TypeScript SDK for instrumenting LLM calls  |
| [`packages/backend`](./packages/backend)     | Fastify API for event ingestion and metrics |
| [`packages/dashboard`](./packages/dashboard) | Next.js 15 dashboard                        |

---

## Contributing

Contributions are welcome! Please open an issue or pull request.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## License

MIT © [Lumen Contributors](./LICENSE)
