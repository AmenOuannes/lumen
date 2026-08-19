# Lumen — LLM Observability Platform

> A lightweight, open-source alternative to LangSmith / Logfire. Lumen intercepts LLM API calls and logs latency, token usage, cost, and errors — then visualizes everything in a real-time dashboard.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Why This Project Exists](#2-why-this-project-exists)
3. [Core Data Flow](#3-core-data-flow)
4. [System Architecture](#4-system-architecture)
5. [Tech Stack](#5-tech-stack)
6. [Repository Structure](#6-repository-structure)
7. [Component 1 — The TypeScript SDK](#7-component-1--the-typescript-sdk)
8. [Component 2 — The Backend (Node.js + Express/Fastify)](#8-component-2--the-backend-nodejs--expressfastify)
9. [Component 3 — The Dashboard (Next.js)](#9-component-3--the-dashboard-nextjs)
10. [Database Schema](#10-database-schema)
11. [API Reference](#11-api-reference)
12. [Build Roadmap](#12-build-roadmap)
13. [Local Development Setup](#13-local-development-setup)
14. [Key Engineering Decisions](#14-key-engineering-decisions)
15. [Stretch Goals](#15-stretch-goals)

---

## 1. Project Overview

**Lumen** is a developer tool that gives you observability into your LLM usage. Install the SDK, wrap your LLM client, and every call is automatically captured:

- ⏱ **Latency** (ms per call)
- 🪙 **Token usage** (prompt, completion, total)
- 💸 **Cost** (calculated from a per-model pricing table)
- ❌ **Errors** (captured and surfaced in the dashboard)

All of this is visualized in a **real-time dashboard** with charts, traces, and alerting.

**This is a portfolio project** designed to bridge the gap between mid-level and senior engineering by tackling: system design, reliability engineering, async architecture, public SDK design, and data engineering.

---

## 2. Why This Project Exists

This project deliberately avoids things already mastered (auth, CRUD, basic UI) and instead targets senior-level skills:

| Skill | Where It Appears |
|---|---|
| System design from scratch | Full ingestion pipeline design |
| Reliability engineering | SDK must never crash the user's app |
| Async architecture | Non-blocking, batched, fire-and-forget queue |
| Data engineering | Time-series bucketing, p50/p95/p99 percentiles |
| Public API design | SDK consumed by other developers |
| Real-time systems | WebSocket event streaming |
| OSS credibility | Clean, documented, star-worthy repository |

---

## 3. Core Data Flow

```
Your App Code
    │
    ▼
Lumen SDK (TypeScript)          ← wraps OpenAI / Anthropic / Gemini client
    │  non-blocking, batched
    ▼
Lumen Backend API               ← POST /v1/events
    │
    ├──▶ PostgreSQL              ← persists all traces and events
    │
    ├──▶ Redis (pub/sub)         ← fan-out to WebSocket clients
    │
    └──▶ Dashboard (Next.js)     ← real-time charts, traces, KPIs
```

---

## 4. System Architecture

Lumen is a **monorepo** with three deployable components:

### SDK (`packages/sdk`)
- Ships as an npm package (`lumen-sdk`)
- Runs **inside the user's application**
- Wraps LLM clients transparently
- Sends events **asynchronously** to the Lumen API (non-blocking)

### Backend (`packages/backend`)
- **Node.js** with **Fastify** (or Express) written in TypeScript
- Exposes a REST ingestion API + a WebSocket server
- Handles cost calculation, aggregation, and alerting
- Backed by PostgreSQL (via Prisma) and Redis

### Dashboard (`packages/dashboard`)
- **Next.js 15** (App Router) + Tailwind CSS
- Connects to the backend via REST (charts) and WebSocket (live feed)
- Visualizes cost, latency, tokens, errors per project and per model

### Infrastructure
- **PostgreSQL** — primary data store for all traces and events
- **Redis** — cache + pub/sub channel for real-time WebSocket fan-out
- **Docker Compose** — orchestrates all services locally
- **Railway / Render + Vercel** — deployment targets

---

## 5. Tech Stack

| Layer | Technology |
|---|---|
| SDK | TypeScript, Node.js |
| Backend | Node.js, Fastify, TypeScript |
| ORM | Prisma |
| Database | PostgreSQL |
| Cache / Pub-Sub | Redis (ioredis) |
| Dashboard | Next.js 15, Tailwind CSS, Recharts, Zustand |
| WebSocket | `ws` library (backend) + native WebSocket (frontend) |
| Infra (local) | Docker Compose |
| Infra (prod) | Railway or Render (backend), Vercel (dashboard) |
| Package manager | pnpm workspaces (monorepo) |

---

## 6. Repository Structure

```
lumen/
├── packages/
│   ├── sdk/                        # TypeScript SDK (published to npm)
│   │   ├── src/
│   │   │   ├── index.ts            # Public API: wrap(), track(), span()
│   │   │   ├── client.ts           # LumenClient class
│   │   │   ├── queue.ts            # Async event queue + batch flusher
│   │   │   ├── wrappers/
│   │   │   │   ├── openai.ts       # OpenAI client wrapper
│   │   │   │   ├── anthropic.ts    # Anthropic client wrapper
│   │   │   │   └── gemini.ts       # Gemini client wrapper
│   │   │   ├── cost.ts             # Per-model pricing table + calculator
│   │   │   └── types.ts            # Shared types (LumenEvent, etc.)
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   ├── backend/                    # Fastify API server
│   │   ├── src/
│   │   │   ├── index.ts            # Server entry point
│   │   │   ├── routes/
│   │   │   │   ├── events.ts       # POST /v1/events
│   │   │   │   └── metrics.ts      # GET /v1/metrics/*
│   │   │   ├── services/
│   │   │   │   ├── cost.ts         # Cost calculation service
│   │   │   │   ├── aggregation.ts  # Percentile + time-bucketing
│   │   │   │   └── stream.ts       # Redis pub/sub → WebSocket
│   │   │   ├── ws/
│   │   │   │   └── hub.ts          # WebSocket connection manager
│   │   │   └── db/
│   │   │       └── prisma.ts       # Prisma client singleton
│   │   ├── prisma/
│   │   │   └── schema.prisma       # DB schema
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── dashboard/                  # Next.js 15 frontend
│       ├── app/
│       │   ├── page.tsx            # Overview (KPI cards)
│       │   ├── cost/page.tsx       # Cost chart
│       │   ├── latency/page.tsx    # Latency percentiles chart
│       │   ├── traces/page.tsx     # Searchable trace list
│       │   └── alerts/page.tsx     # Alert configuration
│       ├── components/
│       ├── store/                  # Zustand state
│       └── lib/
│           └── ws.ts               # WebSocket client hook
│
├── docker-compose.yml              # PostgreSQL + Redis
├── pnpm-workspace.yaml
└── README.md
```

---

## 7. Component 1 — The TypeScript SDK

This is the **most important and most complex** part of the project. The SDK must be:
- **Transparent** — zero-friction to integrate
- **Non-blocking** — must never slow down the host app
- **Resilient** — if Lumen's API is down, the host app keeps working

### Public API

```typescript
import { Lumen } from 'lumen-sdk';

const lumen = new Lumen({ apiKey: 'lmn_...' });

// 1. Wrap mode — auto-instruments the client
const openai = lumen.wrap(new OpenAI());
// Now every openai.chat.completions.create() call is logged automatically.

// 2. Decorator mode — track any async function
const myRagPipeline = lumen.track(async (query: string) => {
  // ... your logic
});

// 3. Span mode — manual custom spans
await lumen.span('rag_pipeline', async () => {
  // ... your logic
});
```

### Key Design Decisions

#### Non-Blocking Async Queue (`queue.ts`)

Events are **never sent inline**. Instead:
1. The SDK pushes the event to an in-memory queue (an array).
2. A background interval flushes the queue every **500ms** (or when batch size > 50).
3. The HTTP POST to the backend happens in the background — the user's `await openai.chat.completions.create()` returns immediately.

```typescript
// Conceptual queue logic
class EventQueue {
  private queue: LumenEvent[] = [];
  private flushInterval = 500; // ms
  private batchSize = 50;

  enqueue(event: LumenEvent): void {
    this.queue.push(event); // fire-and-forget
  }

  private async flush(): Promise<void> {
    if (this.queue.length === 0) return;
    const batch = this.queue.splice(0, this.batchSize);
    try {
      await this.sendBatch(batch);
    } catch {
      // Re-queue with exponential backoff — host app is unaffected
      this.requeueWithBackoff(batch);
    }
  }
}
```

#### OpenAI Wrapper (`wrappers/openai.ts`)

The wrapper uses a **Proxy** or method override to intercept calls:

```typescript
export function wrapOpenAI(client: OpenAI, queue: EventQueue): OpenAI {
  const original = client.chat.completions.create.bind(client.chat.completions);

  client.chat.completions.create = async (params, options) => {
    const start = Date.now();
    try {
      const response = await original(params, options);
      queue.enqueue({
        provider: 'openai',
        model: params.model,
        promptTokens: response.usage?.prompt_tokens ?? 0,
        completionTokens: response.usage?.completion_tokens ?? 0,
        totalTokens: response.usage?.total_tokens ?? 0,
        latencyMs: Date.now() - start,
        status: 'success',
        cost: calculateCost(params.model, response.usage),
      });
      return response;
    } catch (error) {
      queue.enqueue({ /* error event */ });
      throw error; // always re-throw — never swallow user errors
    }
  };

  return client;
}
```

#### Cost Calculator (`cost.ts`)

```typescript
const PRICING: Record<string, { input: number; output: number }> = {
  'gpt-4o':              { input: 0.000005,  output: 0.000015  },
  'gpt-4o-mini':         { input: 0.00000015, output: 0.0000006 },
  'claude-3-5-sonnet':   { input: 0.000003,  output: 0.000015  },
  'gemini-1.5-pro':      { input: 0.00000125, output: 0.000005  },
  // ... etc.
};

export function calculateCost(model: string, usage: TokenUsage): number {
  const pricing = PRICING[model];
  if (!pricing) return 0;
  return (usage.promptTokens * pricing.input) +
         (usage.completionTokens * pricing.output);
}
```

#### Graceful Degradation

- If the HTTP call fails: re-queue the batch with **exponential backoff** (1s → 2s → 4s → 8s → give up after 5 attempts).
- If the local queue exceeds a maximum size (e.g. 1000 events): drop oldest events and log a warning. The host app is **never affected**.

### LumenEvent Type

```typescript
interface LumenEvent {
  traceId: string;         // uuid
  projectId?: string;
  provider: 'openai' | 'anthropic' | 'gemini';
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costUsd: number;
  latencyMs: number;
  status: 'success' | 'error';
  errorMessage?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;       // ISO 8601
}
```

---

## 8. Component 2 — The Backend (Node.js + Fastify)

### Responsibilities
- Accept batched events from the SDK
- Persist events to PostgreSQL via Prisma
- Publish events to Redis for real-time streaming
- Serve aggregated metrics (cost, latency, tokens)
- Manage WebSocket connections

### Key Endpoints

| Method | Path | Description |
|---|---|---|
| `POST` | `/v1/events` | Ingest a batch of events from the SDK |
| `GET` | `/v1/metrics/cost` | Cost over time, grouped by model |
| `GET` | `/v1/metrics/latency` | p50 / p95 / p99 latency percentiles |
| `GET` | `/v1/metrics/tokens` | Token usage breakdown by model |
| `GET` | `/v1/traces` | Paginated + searchable list of individual calls |
| `WS` | `/v1/stream` | Real-time event feed to the dashboard |

### Cost & Metrics Service

The backend independently recalculates cost on ingestion (source of truth). Percentiles are computed using **SQL window functions** or a running histogram in Redis.

```sql
-- p95 latency example
SELECT
  percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms) AS p95,
  percentile_cont(0.99) WITHIN GROUP (ORDER BY latency_ms) AS p99,
  model
FROM events
WHERE created_at > NOW() - INTERVAL '24 hours'
GROUP BY model;
```

### Real-Time Streaming

1. SDK sends event → `POST /v1/events`
2. Backend saves to PostgreSQL
3. Backend publishes to Redis channel `lumen:events:{projectId}`
4. WebSocket hub is subscribed to Redis → pushes to connected dashboard clients

---

## 9. Component 3 — The Dashboard (Next.js)

### Pages

| Page | Content |
|---|---|
| **Overview** | KPI cards: total cost, total calls, avg latency, error rate |
| **Cost** | Line/bar chart of spend over time, broken down by model/provider |
| **Latency** | p50/p95/p99 lines chart + table of slowest calls |
| **Traces** | Searchable, filterable table of every individual LLM call |
| **Alerts** | Configure thresholds for cost spikes, latency spikes, error rates |

### Real-Time Updates

```typescript
// lib/ws.ts
export function useLumenStream(projectId: string) {
  const addEvent = useStore((s) => s.addEvent);

  useEffect(() => {
    const ws = new WebSocket(`ws://localhost:3001/v1/stream?projectId=${projectId}`);
    ws.onmessage = (msg) => {
      const event = JSON.parse(msg.data) as LumenEvent;
      addEvent(event); // Zustand updates → charts re-render
    };
    return () => ws.close();
  }, [projectId]);
}
```

---

## 10. Database Schema

```prisma
// prisma/schema.prisma

model Project {
  id          String   @id @default(uuid())
  name        String
  apiKeyHash  String   @unique
  createdAt   DateTime @default(now())
  events      Event[]
}

model Event {
  id                String   @id @default(uuid())
  projectId         String
  project           Project  @relation(fields: [projectId], references: [id])
  traceId           String
  provider          String   // "openai" | "anthropic" | "gemini"
  model             String
  promptTokens      Int
  completionTokens  Int
  totalTokens       Int
  costUsd           Float
  latencyMs         Int
  status            String   // "success" | "error"
  errorMessage      String?
  metadata          Json?
  createdAt         DateTime @default(now())

  @@index([projectId, createdAt])
  @@index([model, createdAt])
}
```

---

## 11. API Reference

### `POST /v1/events`

Ingests a batch of events from the SDK.

**Headers:** `Authorization: Bearer lmn_<api_key>`

**Body:**
```json
{
  "events": [
    {
      "traceId": "uuid",
      "provider": "openai",
      "model": "gpt-4o-mini",
      "promptTokens": 120,
      "completionTokens": 80,
      "totalTokens": 200,
      "costUsd": 0.000066,
      "latencyMs": 843,
      "status": "success",
      "createdAt": "2026-08-19T14:00:00Z"
    }
  ]
}
```

**Response:** `204 No Content`

---

### `GET /v1/metrics/latency`

**Query params:** `?projectId=&from=ISO8601&to=ISO8601&model=`

**Response:**
```json
{
  "p50": 420,
  "p95": 1240,
  "p99": 2100,
  "unit": "ms"
}
```

---

## 12. Build Roadmap

### Milestone 1 — Walking Skeleton *(Weeks 1–2)*
> **Goal: one LLM call shows up in the database.**

- [ ] Initialize monorepo with `pnpm workspaces`
- [ ] `docker-compose.yml` with PostgreSQL + Redis
- [ ] Fastify backend with `POST /v1/events`
- [ ] Prisma schema + first migration
- [ ] Minimal SDK `sendEvent()` function (synchronous, no queue yet)
- [ ] ✅ **Verify:** make an OpenAI call → see a row in the DB

---

### Milestone 2 — Production-Grade SDK *(Weeks 3–4)*
> **Goal: the senior-level reliability part.**

- [ ] In-memory event queue with background flush interval
- [ ] `lumen.wrap(new OpenAI())` auto-instrumentation
- [ ] Batching (max 50 events or 500ms, whichever comes first)
- [ ] Failure isolation — try/catch never leaks to host app
- [ ] Exponential backoff retry (5 attempts max)
- [ ] Cost calculator with per-model pricing table
- [ ] ✅ **Verify:** kill the backend mid-run → host app keeps working, events buffer

---

### Milestone 3 — The Dashboard *(Weeks 5–6)*
> **Goal: see your data.**

- [ ] Next.js 15 app scaffolded
- [ ] Overview KPI cards (total cost, calls, avg latency, error rate)
- [ ] Cost chart (Recharts LineChart, grouped by model)
- [ ] Latency chart (p50/p95/p99)
- [ ] Traces table with search/filter
- [ ] ✅ **Verify:** run a batch of OpenAI calls → see them in the dashboard

---

### Milestone 4 — Real-Time + Polish *(Weeks 7–8)*
> **Goal: make it feel alive.**

- [ ] Redis pub/sub integration in the backend
- [ ] WebSocket hub + `/v1/stream` endpoint
- [ ] Dashboard WebSocket client + live-updating charts
- [ ] Multi-project support (project switcher in the dashboard)
- [ ] p95/p99 percentile charts
- [ ] Clean README, architecture diagram, demo GIF
- [ ] ✅ **Ship:** open-source the repository

---

## 13. Local Development Setup

```bash
# 1. Clone the repo
git clone https://github.com/your-username/lumen.git && cd lumen

# 2. Install dependencies (pnpm workspaces)
pnpm install

# 3. Start infrastructure
docker-compose up -d   # starts PostgreSQL on :5432, Redis on :6379

# 4. Run database migrations
cd packages/backend && pnpm prisma migrate dev

# 5. Start the backend (dev mode with hot reload)
pnpm --filter backend dev    # http://localhost:3001

# 6. Start the dashboard
pnpm --filter dashboard dev  # http://localhost:3000

# 7. Test the SDK
cd packages/sdk && pnpm ts-node src/example.ts
```

**Environment variables:**

```env
# packages/backend/.env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/lumen"
REDIS_URL="redis://localhost:6379"
PORT=3001

# packages/sdk/.env (for local testing)
LUMEN_API_URL="http://localhost:3001"
LUMEN_API_KEY="lmn_dev_key"
```

---

## 
