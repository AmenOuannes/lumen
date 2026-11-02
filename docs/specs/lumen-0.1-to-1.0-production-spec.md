# Lumen SDK: 0.1 to 1.0 Production Readiness Specification

**Status:** Proposed  
**Baseline:** Repository source reviewed; tests and builds not run as part of this review.  
**Scope:** TypeScript SDK, ingestion backend, PostgreSQL storage, dashboard, packaging, and release process.

## 1. Purpose

Define the work required to move Lumen from the current `0.1.0` implementation to a production-supported `1.0.0` release.

The system must collect LLM call metrics without changing application behavior, deliver events with documented guarantees, protect stored data, and provide a tested install and upgrade path.

## 2. Current implementation

The repository contains these implemented features:

- TypeScript SDK adapters for OpenAI `chat.completions.create`, Anthropic `messages.create`, and Gemini `models.generateContent`.
- Usage normalization, call latency, per-call trace ID, success/error events, and hard-coded pricing for selected models.
- In-memory batching, retry backoff, and HTTP event delivery.
- Fastify ingestion, API-key authentication, event filters and pagination, metrics summaries, and model grouping.
- Prisma/PostgreSQL storage and an in-memory repository mode.
- A Next.js overview with summary cards and a recent-events table.
- Unit tests, mocked SDK integration tests, Docker Compose, CI checks, and a tag-triggered GitHub Release workflow.

These are source-level findings. This spec does not claim that current tests pass, that a package was published, or that any production deployment exists.

### 2.1 Current limitations to close

- The dashboard API proxy adds a backend key but does not authenticate dashboard viewers.
- SDK instrumentation can affect provider results if telemetry processing throws. Wrappers do not preserve all method arguments and can be wrapped repeatedly.
- `disabled` is declared in SDK config but is not applied.
- The queue is memory-only, can drop events, has no explicit HTTP timeout, and does not guarantee a full drain on `stop()`.
- Retries can duplicate events if the server stored a batch but the response was lost.
- Backend validation does not enforce numeric ranges, count consistency, or request-size limits.
- Pricing covers a limited set of models. Unknown models are reported with a zero computed cost.
- Trace and span fields exist in the schema, but the SDK does not propagate context or create span relationships.
- Streaming behavior is not specified or verified. The dashboard has no charts or trace-detail view.
- The quick start does not set the local API URL and API key needed to connect the SDK to the Compose stack.
- The SDK-local lockfile does not match the current package name and version.

## 3. Goals and non-goals

### 3.1 Goals for 1.0

1. Preserve provider behavior when instrumentation succeeds or fails.
2. Define and test delivery, retry, timeout, overflow, flush, and shutdown behavior.
3. Protect event data at every public route.
4. Validate and bound all ingestion requests before database writes.
5. Publish a versioned SDK with verified ESM, CommonJS, and TypeScript declarations.
6. Document supported providers, provider SDK versions, runtimes, configuration, pricing behavior, and limitations.
7. Ship trace context and span relationships, or explicitly remove unsupported trace claims from the 1.0 contract.

### 3.2 Non-goals unless separately approved

- Prompt or completion body capture by default.
- A hosted multi-tenant Lumen service.
- Guaranteed zero-loss telemetry during process termination or host failure.
- Support for every provider, model, API endpoint, or streaming mode.
- Replacing a full tracing standard or general-purpose observability platform.

## 4. Target architecture

```mermaid
flowchart TB
    APP["Application"] --> SDK["Lumen SDK"]
    SDK -->|"wrap supported client method"| PROVIDER["OpenAI / Anthropic / Gemini"]
    PROVIDER -->|"response or provider error"| SDK
    SDK -->|"return original result or rethrow original error"| APP
    SDK --> NORMALIZE["Normalize usage, latency, cost, trace context"]
    NORMALIZE --> QUEUE["Bounded event queue"]
    QUEUE -->|"batch, timeout, retry, idempotency key"| API["Authenticated Fastify API"]
    API --> VALIDATE["Validate and enforce request limits"]
    VALIDATE --> DB["Prisma / PostgreSQL"]
    DB --> API
    BROWSER["Authenticated dashboard viewer"] --> UI["Next.js dashboard"]
    UI -->|"authorized server-side request"| API
    API -->|"events, metrics, trace data"| UI
```

## 5. Product requirements

### 5.1 SDK behavior

**SDK-01 — Non-interference.** A telemetry error must not change a provider result or replace a provider error. Telemetry failures must be isolated from the wrapped call.

**SDK-02 — Preserve call contract.** Wrappers must forward every argument and preserve supported return values, thrown errors, and method context.

**SDK-03 — Safe wrapping.** Repeated wrapping must not add duplicate instrumentation. The implementation must document whether it mutates the client or returns a proxy.

**SDK-04 — Disabled mode.** `disabled: true` must make `wrap()` return behaviorally uninstrumented calls and must not start delivery timers or send requests.

**SDK-05 — Configuration checks.** Validate URLs, keys, batch sizes, queue sizes, timeouts, and retry settings. Invalid configuration must fail at initialization with a clear message.

**SDK-06 — Public exports.** Export documented public config, event, status, and provider types. Keep internal transport and queue classes private unless they are intentionally supported APIs.

### 5.2 Delivery

**DEL-01 — Request timeout.** Every HTTP request must have a configurable finite timeout.

**DEL-02 — Retry policy.** Retry only transient failures. Use bounded retries and backoff with jitter. Do not retry permanent client errors without a defined reason.

**DEL-03 — Queue bounds.** Define queue-full behavior and expose a counter or callback for dropped events. Never silently describe best-effort delivery as guaranteed delivery.

**DEL-04 — Flush contract.** Provide an awaitable public `flush()` that sends all pending batches or returns a documented failure. `stop()` must stop new timers, wait for any active send, and apply the documented drain policy.

**DEL-05 — Idempotency.** Every event must have a stable event ID. The API and database must prevent duplicate inserts when a client retries a previously accepted event.

**DEL-06 — Privacy-safe diagnostics.** SDK diagnostics must not include API keys, prompt bodies, or completion bodies.

### 5.3 Event schema, traces, and pricing

**DATA-01 — Numeric validation.** Require finite, nonnegative cost and latency. Require nonnegative integer token counts and define how to handle inconsistent token totals.

**DATA-02 — Request limits.** Set maximum event count, body size, string lengths, metadata size, and accepted timestamp range. Return a stable client error for invalid input.

**DATA-03 — Trace context.** Define how callers create or supply trace IDs and how each LLM call receives a span ID and optional parent span ID. Do not claim distributed trace propagation unless it is implemented and tested.

**DATA-04 — Pricing correctness.** Version the pricing data and document its source and update process. Support user overrides or clearly mark cost as unknown when no price is available; do not represent unknown pricing as verified `$0`.

**DATA-05 — Data minimization.** Do not capture prompts or completions by default. Define metadata allow-listing, redaction hooks, retention, deletion, and export behavior before adding content capture.

### 5.4 Backend and dashboard security

**SEC-01 — Viewer access.** Protect dashboard pages and dashboard API routes with viewer authentication and authorization. A backend service key alone is not viewer authentication.

**SEC-02 — Secret handling.** Keep service credentials server-side. Use environment-managed secrets; do not ship secrets in browser code, example source, or container defaults for production.

**SEC-03 — API abuse controls.** Define rate limits and request-size limits for ingestion. Keep health and readiness endpoints separate; readiness must report database availability without exposing secrets.

**SEC-04 — Error handling.** Return stable, sanitized client errors. Keep sensitive diagnostic detail in access-controlled server logs.

**SEC-05 — Retention.** Define an operator-configurable event retention policy and a tested deletion process before production deployment.

For a private pilot before viewer authentication is ready, the deployment must restrict dashboard access at the network or identity-proxy layer. Document this as a temporary deployment constraint, not as application-level authentication.

### 5.5 Package and release

**REL-01 — Supported matrix.** State supported Node.js versions and supported provider SDK versions. Test each supported provider SDK against the adapter contract.

**REL-02 — Package artifact.** Build the package, run `npm pack`, and test installation from the tarball in ESM and CommonJS projects. Verify type declarations and included files.

**REL-03 — Dependency state.** Remove or regenerate stale package lockfiles. Use the root workspace lockfile as the CI source of truth unless the package is intentionally standalone.

**REL-04 — Version consistency.** Keep package version, Git tag, changelog entry, and release notes consistent.

**REL-05 — Release gate.** A release must require successful CI, artifact tests, and a version check. Automate npm publication only after registry credentials and package ownership are confirmed.

**REL-06 — Documentation.** Provide local setup with matching `LUMEN_API_KEY` and SDK `apiUrl`, complete SDK configuration examples, troubleshooting, upgrade notes, and a security reporting process.

## 6. Milestones and acceptance gates

Effort estimates assume one engineer familiar with TypeScript and this repository. They are planning estimates, not measured historical effort. Milestones may overlap after dependencies are clear.

| Version | Work | Estimate | Acceptance gate |
|---|---|---:|---|
| **0.1.x** | Fix local SDK-to-Compose setup and lockfile mismatch. Restrict dashboard exposure for the pilot. Correct docs that claim unsupported charts or zero-impact guarantees. | 5–8 days | A documented local SDK event appears in the dashboard. A remote unauthenticated viewer cannot access the pilot dashboard or its API. |
| **0.2** | Implement SDK non-interference, argument/return preservation, idempotent wrapping, and disabled mode. Add real provider-SDK contract tests. | 4–7 days | Instrumentation exceptions do not alter provider results. Supported methods preserve all arguments. All three adapters pass version-pinned contract tests. |
| **0.3** | Add request timeout, retry classification and jitter, public flush, correct stop/drain behavior, drop reporting, and event idempotency. | 5–8 days | Tests cover transient/permanent HTTP errors, timeout, overflow, concurrent flush, shutdown, and duplicate batch submission. |
| **0.5** | Implement trace/span context end-to-end, including persistence, query API, and trace detail UI. | 8–12 days | A caller can connect related LLM calls in one trace and inspect span parentage in the UI. |
| **0.8** | Add explicitly scoped streaming and additional API support, dashboard filters/pagination/charts, retention, ingestion limits, and operational documentation. | 10–15 days | Every declared supported method has contract tests. Security, retention, limits, and dashboard access behavior pass tests. |
| **1.0** | Freeze the public SDK and event contracts. Complete compatibility, security, load/failure, migration, package artifact, and release checks. | 5–8 days | All 1.0 gates in Section 7 pass and the published artifact matches the tagged source. |

**Estimated total:** 37–58 engineering days. This excludes external security review, production operations, and changes to the scope or hosting model.

## 7. 1.0 release gates

Do not release `1.0.0` until each required gate passes:

1. **SDK correctness:** Unit and contract tests pass for every supported runtime and provider SDK version. Provider results and errors remain unchanged when telemetry fails.
2. **Delivery behavior:** Timeout, retry, drop, flush, shutdown, and idempotency guarantees match the public documentation and pass automated tests.
3. **Security and privacy:** Dashboard access is protected; secrets are server-side; limits and retention are documented and tested; no prompt/completion content is captured by default.
4. **Data and operations:** Ingestion validation, migrations, readiness checks, backups, restore procedure, and retention deletion have documented tests or runbooks.
5. **Distribution:** Packed ESM and CommonJS installs work; declarations load; package metadata and version match the release tag.
6. **Release process:** CI passes on the release commit; changelog and upgrade instructions are published; release and rollback steps are documented.

## 8. Verification plan

Run these checks in CI and before every release:

- Formatting, type checks, unit tests, backend tests, and full monorepo build.
- SDK adapter contract tests using supported provider package versions.
- SDK package tarball tests in ESM and CommonJS sample applications.
- Docker Compose smoke test that starts PostgreSQL, applies migrations, ingests events, queries metrics, and verifies dashboard access controls.
- Backend validation tests for boundary values, oversized requests, invalid timestamps, and malformed metadata.
- SDK failure tests for telemetry exceptions, network timeout, retry exhaustion, queue overflow, concurrent flush, and shutdown.
- Database tests for idempotency, indexes, migrations from the previous release, retention deletion, and restore procedure.
- Security tests for missing/invalid service keys, unauthenticated dashboard routes, authorization boundaries, and secret leakage.

## 9. Decisions required before implementation

1. Is the first production target self-hosted only, or will Lumen provide a hosted service?
2. Which Node.js and provider SDK versions will be supported at 1.0?
3. Is best-effort in-memory delivery acceptable, or is a durable local spool required?
4. Which viewer authentication method will the self-hosted dashboard use?
5. Which event retention period and data deletion controls are required?
6. Which streaming APIs and provider methods are required for 1.0?
7. Should unknown model cost be `null`/unknown, or use a configured fallback price?

## 10. Source references

- SDK package and API: `packages/sdk/package.json`, `packages/sdk/src/index.ts`, `packages/sdk/src/lumen.ts`, `packages/sdk/src/types.ts`.
- SDK adapters and delivery: `packages/sdk/src/openai-adapter.ts`, `packages/sdk/src/anthropic-adapter.ts`, `packages/sdk/src/gemini-adapter.ts`, `packages/sdk/src/queue.ts`, `packages/sdk/src/transport.ts`.
- Backend API and validation: `packages/backend/src/index.ts`, `packages/backend/src/events/validator.ts`, `packages/backend/src/events/prisma-repository.ts`.
- Database: `packages/backend/prisma/schema.prisma`, `packages/backend/prisma/migrations/`.
- Dashboard: `packages/dashboard/app/page.tsx`, `packages/dashboard/app/api/`, `packages/dashboard/lib/server-api.ts`.
- Deployment and automation: `docker-compose.yml`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`.
- Product documentation: `README.md`, `packages/sdk/README.md`.
