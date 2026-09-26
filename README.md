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
cd lumen
export LUMEN_API_KEY=replace-with-a-long-random-secret
export LUMEN_API_URL=http://localhost:3001
export LUMEN_CORS_ORIGIN=http://localhost:3000
npm install
docker-compose up -d
npx prisma migrate dev --schema packages/backend/prisma/schema.prisma
npm run backend:dev         # http://localhost:3001
npm run dashboard:dev       # http://localhost:3000
```

The backend requires `Authorization: Bearer $LUMEN_API_KEY` for all `/v1/*`
requests. `/health` remains public.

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

| Package | Description |
|---|---|
| [`packages/sdk`](./packages/sdk) | TypeScript SDK for instrumenting LLM calls |
| [`packages/backend`](./packages/backend) | Fastify API for event ingestion and metrics |
| [`packages/dashboard`](./packages/dashboard) | Next.js 15 dashboard |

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
