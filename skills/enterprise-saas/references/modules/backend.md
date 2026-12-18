# Backend architecture — module `backend` (rule prefix `BE`)

> **Load when:** designing or building services, modules, APIs, webhooks, background jobs, data access, migrations,
> caching, search or file handling; deciding monolith vs services; setting up the control plane.
> Assumes `../../SKILL.md` is loaded (HG-1..4, CORE-01..12, tiers, severity scale).

## Contents
1. Scope · 2. Discovery deep-dive · 3. Decisions · 4. Rules by tier · 5. If the product has AI features ·
6. Slop detector · 7. Artifacts · 8. Dated facts · 9. Sources

## 1. Scope

**Covers:**
- Deployable topology and module boundaries; the control-plane module.
- The public and integration API: OpenAPI, naming, errors, pagination, input validation, idempotency, rate-limit
  headers, versioning and deprecation.
- Identifiers and data types; outbound and inbound webhooks.
- Async and consistency: outbox, job table, durable execution, brokers.
- The PostgreSQL data layer, zero-downtime migrations, caching, search and files.
- SDK and agent (MCP) surface generation; backend testing.

**Does not cover:**
- Tenant-context implementation (RLS, `SET LOCAL`), quotas, noisy-neighbor controls, entitlements and metering
  logic: see `tenancy-billing.md`.
- The authentication and authorization engine, API key security properties, the audit-event pipeline, and MCP
  authorization: see `security.md`.
- Timeouts, retries, circuit breakers, backups/DR, analytics and CDC pipelines: see `resilience-data.md`.
- The migration step in the pipeline, and deploy or rollback strategy: see `devops-sre-orr.md`.
- Language, framework and cloud choice: see `../stack-selection.md`.

## 2. Discovery deep-dive

| # | Question | Why it matters | Default if unanswered |
|---|---|---|---|
| B1 | Who calls the API besides your own UI (integrators, partners, AI agents), and from when? | Sets the versioning strategy, the SDK and webhook timing, and how hard the contract freezes | UI uses the same API from day 1; public API at Growth |
| B2 | Peak request rate, write share, and the largest tenant's share of traffic? | Decides async backbone, connection pooling, and when a broker or sharding is justified | < 200 RPS peak; largest tenant < 20% of load |
| B3 | Long-running operations (imports, exports, provisioning, bulk edits, billing runs)? | These need durable workflows, not request handlers or cron plus status columns | Imports and exports are async jobs; provisioning is a workflow |
| B4 | How many engineering teams in 18 months? | The main trigger for extracting services | One team, so a modular monolith |
| B5 | Must customers receive events (webhooks) or integrate with Slack, Salesforce, a data warehouse? | Webhook infrastructure and the event catalog | Webhooks at Growth |
| B6 | Full-text search over tenant content? Corpus size, relevance needs, facets? | Postgres FTS versus a search engine fed by CDC | Postgres FTS plus `pg_trgm` |
| B7 | File uploads: types, sizes, who downloads them, any inline rendering? | Storage layout, presigned URLs, malware scanning, XSS through served content | Private object storage, presigned URLs, scanning at Growth |
| B8 | Multi-currency, multiple legal entities, money movement? | Money representation and idempotency scope | Single currency, integer minor units, idempotent money endpoints |

## 3. Decisions

### 1. Deployable topology (decision 5.1)
- **Default:** a modular monolith.
  - One deployable application plus worker process(es) built from the same codebase, and one PostgreSQL cluster.
  - Each module has an explicit public interface, and **exactly one module owns each table**.
  - Other modules read through that interface or through published events, never by joining tables they don't own.
  - Boundaries are enforced in CI with a tool:
    - TypeScript: `dependency-cruiser`, `eslint-plugin-boundaries` or Nx module boundaries.
    - JVM: Spring Modulith or ArchUnit.
    - .NET: NetArchTest.
    - Go: `internal/` packages plus an import linter.
    - Python: `import-linter`.
- **Deviate when** one of these triggers fires, and cite it in the ADR (CORE-03):
  - A module's scaling profile is measurably different (e.g. it needs 10× the CPU of the rest).
  - A blast-radius or compliance boundary is needed: a PCI card-data component, or a component for silo-tier tenants.
  - Several teams are routinely blocked on a shared deploy.
- **Late cost:** a "big ball of mud" can only be untangled by a rewrite. Microservices adopted too early become a
  distributed monolith: shared databases, distributed transactions, lockstep deploys.
- **Record as ADR:** yes.

### 2. Control plane (decision 5.2)
- **Default:** a separately owned **control-plane module from day 1**, inside the monolith, with its own tables and
  internal API. It owns:
  - the tenant registry: `id`, `slug`, `tier`, `region`, `cell`, `status`, billing customer ID;
  - provisioning;
  - entitlements;
  - metering;
  - billing-provider integration.

  The application plane is the multi-tenant product, and it reads tenant placement, status and entitlements only
  through this module.
- **Deviate when:** extract the control plane into its own service once bridge or silo tenants exist, or once there
  are regional data planes. The control plane is then global and the data planes regional.
- **Late cost:** onboarding stays manual. "Where does tenant X live?" has no single answer, so siloed tiers and
  residency become impossible, and billing logic ends up smeared across features.
- **Record as ADR:** yes.

### 3. API style (decision 5.3)
- **Default:** REST with OpenAPI, written design-first.
  - The spec lives in the repo, linted with Spectral, behind a breaking-change diff gate.
  - Errors use RFC 9457 Problem Details; lists use opaque cursor pagination; side-effecting writes take an
    Idempotency-Key.
  - Versioning is a URL major version plus additive evolution, with Deprecation and Sunset headers.
- **Deviate when:**
  - GraphQL: only for complex **first-party** UI data needs, and only with query-cost limits, persisted queries and
    per-field authorization.
  - gRPC/Connect: only between internal services after an extraction.
  - The public surface stays REST.
- **Late cost:** once integrators exist, the public contract is frozen. Every mistake becomes a new major version.
- **Record as ADR:** yes.

### 4. Versioning model
- **Default:** a URL major version (`/v1`), additive-only change inside a major, and a published deprecation policy
  with a stated notice window. Deprecated surfaces send `Deprecation` and `Sunset` headers.
- **Deviate when:** you have many integrators and frequent contract changes. Then move to date-pinned versions per
  account, with an internal version-transform layer (the Stripe model).
- **Late cost:** without a versioning model you can never fix a contract mistake without breaking customers.
- **Record as ADR:** yes.

### 5. Primary datastore (decision 5.4)
- **Default:** PostgreSQL for OLTP. Inside it: RLS as the tenant backstop, FTS/`pg_trgm` for search, `jsonb` for
  semi-structured data, and the outbox and job tables.
- **Deviate when** a specific workload documents a trigger. Each case is an ADR, and the new store gets the same
  tenant-isolation, backup, export and erasure treatment:
  - Customer analytics: OLAP (see `resilience-data.md`).
  - Relevance or scale beyond Postgres FTS: a search engine.
  - Extreme key-value write fan-out: DynamoDB, Bigtable or Cosmos DB, for that component only.
  - Write volume beyond one primary: horizontal sharding. Citus is the mature option; newer Postgres sharding
    projects are preview or alpha (as of 2026-11).
- **Late cost:** adopting several datastores early multiplies isolation, backup and erasure work per store.
- **Record as ADR:** yes, for every additional store.

### 6. Async backbone (decision 5.5)
- **Default:**
  - A transactional outbox, plus a Postgres job table claimed with `FOR UPDATE SKIP LOCKED`, plus idempotent
    consumers.
  - Durable execution for lifecycle workflows: provisioning, offboarding, billing runs, imports and exports.
  - Never dual-write.
- **Deviate when:**
  - Add a broker (SQS / Pub/Sub / Azure Service Bus) when contention on the job table is measured, when several
    independent consumer groups need the same events, or when delivering across services after an extraction.
  - Add Kafka only when you need a replayable log at scale (audit or metering streams).
  - The outbox stays in front of whichever broker you use.
- **Late cost:** dual-write bugs lose or duplicate events silently. Lifecycle work driven by cron plus status
  columns leaves tenants half-provisioned forever.
- **Record as ADR:** yes.

### 7. Data access layer
- **Default:** a typed query builder, or an ORM with a raw-SQL escape hatch, behind one repository per module. The
  repository applies tenant scoping; the mechanics are in `tenancy-billing.md`.
- **Deviate when:** a hot path needs hand-tuned SQL. Keep that SQL inside the same scoped repository.
- **Late cost:** medium. Scattered ad-hoc queries make tenant scoping and N+1 control unreviewable.
- **Record as ADR:** only when choosing or changing the library.

## 4. Rules by tier

### 4.1 Topology and module boundaries
- **BE-001** [MVP] Ship one application plus worker(s) from the same codebase, against one PostgreSQL cluster, with modules exposing explicit public interfaces.
  - *Why:* earned complexity (CORE-03). A small team can't operate a distributed system well, and a modular
    monolith keeps the option to extract later.
  - *Verify:* one deploy pipeline and one database; a module map listing each module's public interface.
  - *Prevents:* one "microservice" per entity, all sharing a database.
- **BE-002** [MVP] Enforce module boundaries with a tool in CI, and give every table exactly one owning module.
  - *Why:* boundaries that live only in the docs erode within months. Table ownership is what makes a later
    extraction possible.
  - *Verify:* a boundary-lint step fails the build on a forbidden import; the module map lists the tables each module
    owns; no SQL joins into another module's tables.
  - *Prevents:* imports from `../other-module/internal`; reporting queries that join across every module.
- **BE-003** [Growth] Extract a service only through an ADR that cites a fired trigger, and give the extracted service its own datastore.
  - *Why:* extraction is costly, and a shared database keeps all the coupling while adding network failure modes.
  - *Verify:* each service has its own ADR stating the trigger and metrics; no two services hold credentials for the
    same schema.
  - *Prevents:* a distributed monolith.

### 4.2 Control plane
- **BE-004** [MVP] Build a control-plane module that owns the tenant registry (`id`, `slug`, `tier`, `region`, `cell`, `status`, billing customer ID, timestamps), provisioning, entitlements, metering and billing integration, with its own tables and internal API.
  - *Why:* the AWS SaaS split between control plane and application plane. Placement, residency and siloed tiers
    all depend on one authoritative registry.
  - *Verify:* registry DDL with `region` and `cell` columns even when there is one region and one cell; the
    control-plane API is documented.
  - *Prevents:* tenant facts spread across `users`, `settings` and billing-provider metadata.
- **BE-005** [MVP] Have application-plane code read tenant placement, status and entitlements only through the control-plane API (cached), never by joining control-plane tables.
  - *Why:* keeps extraction to a service a re-wiring job rather than a rewrite.
  - *Verify:* the boundary lint covers control-plane tables; a search finds no application-plane SQL touching them.
  - *Prevents:* plan checks scattered across features.
- **BE-006** [MVP] Provision a tenant through one automated, idempotent workflow with no manual steps.
  - *Why:* the SaaS Lens principle that one onboarding path serves every tenant. Manual steps don't scale and drift
    between tenants.
  - *Verify:* running provisioning twice for the same request yields one tenant; no runbook step says "run this SQL".
  - *Prevents:* snowflake tenants and half-provisioned orgs.
- **BE-007** [Growth] Run tenant lifecycle operations (provision, suspend, change placement, offboard) as resumable workflows with visible step state.
  - *Why:* each spans several systems (DB, billing, IdP, storage, search), and any step can fail midway.
  - *Verify:* killing a worker mid-workflow and restarting it completes the workflow exactly once; operators can see
    each step's state.
  - *Prevents:* tenants stuck in `provisioning` forever.
- **BE-008** [Enterprise] Extract the control plane into its own service once bridge or silo placement or regional data planes exist: a global control plane with regional data planes.
  - *Why:* the registry and router must survive any one data plane failing, and must stay outside residency-bound
    data.
  - *Verify:* an ADR; the control plane deploys independently; data planes keep serving read paths while the control
    plane is degraded (static stability).
  - *Prevents:* one regional outage taking out every region's onboarding and routing.

### 4.3 API contract
- **BE-009** [MVP] Expose every UI capability as a public-API operation first, and have the web app use that same API.
  - *Why:* decision 4.2. Mobile, CLI, integrations and agents become possible without rework, and enterprise buyers
    ask for API coverage.
  - *Verify:* the UI's network calls all target documented OpenAPI operations; no private UI-only endpoints without
    an ADR.
  - *Prevents:* features that exist only in the UI and can't be automated.
- **BE-010** [MVP] Keep an OpenAPI spec in the repo, written design-first. Author it in 3.1, and move to 3.2 once your generator, linter and docs toolchain support it. TypeSpec is acceptable as the source if it emits OpenAPI.
  - *Why:* the spec is the contract that SDKs, docs, contract tests and agent tools derive from.
  - *Verify:* the spec is committed; handlers are generated from it or validated against it.
  - *Prevents:* specs generated after the fact from code annotations that no one reviews.
- **BE-011** [MVP] Lint the spec with Spectral and a house style ruleset in CI.
  - *Why:* consistency in naming, errors and pagination is what makes an API feel enterprise-grade.
  - *Verify:* a CI step runs Spectral with no errors.
  - *Prevents:* mixed casing, missing error schemas, undocumented 4xx responses.
- **BE-012** [Growth] Gate merges on a breaking-change diff (e.g. `oasdiff`) against the last released spec.
  - *Why:* integrators break on silent contract changes, and enterprise contracts often promise stability.
  - *Verify:* a CI job compares against the released spec and fails on breaking changes unless a new major version
    is declared.
  - *Prevents:* removed fields, newly required parameters, or narrowed enums shipped inside a major version.
- **BE-013** [MVP] Name resources as plural nouns, nest at most one ownership level, model actions as sub-resources (`POST /v1/invoices/{id}/void`), and use one casing convention.
  - *Why:* predictability for integrators and generated SDKs.
  - *Verify:* Spectral naming rules pass.
  - *Prevents:* `/getInvoices`, `/invoice/delete?id=` and deep nesting.
- **BE-014** [MVP] Return errors as RFC 9457 Problem Details (`application/problem+json`) with stable `type` URIs. Never return `200 {success:false}` or a stack trace. Put a request ID in every response header and in every error body.
  - *Why:* machine-readable errors let integrators handle failures. The request ID ties a customer report to the
    trace, and support depends on it.
  - *Verify:* error middleware maps every exception to Problem Details; tests assert no stack trace in production
    responses; a request-ID header is on every response.
  - *Prevents:* leaked internals (OWASP A02/A10) and untraceable tickets.
- **BE-015** [MVP] Paginate every list endpoint with opaque cursors that encode the sort key plus ID, and enforce a maximum page size. Use offset pagination only for small admin lists.
  - *Why:* offsets drift under concurrent writes and degrade on large tables; unbounded lists are a denial-of-service
    vector.
  - *Verify:* the spec lists the cursor parameters; requesting a page size above the maximum is clamped or returns
    400.
  - *Prevents:* `SELECT *` without `LIMIT`, and slow `OFFSET 100000` pages.
- **BE-016** [MVP] Validate request bodies and parameters against the schema at runtime. Accept filter and sort only on allowlisted fields, and write only allowlisted fields (no mass assignment).
  - *Why:* mass assignment is how `tenant_id`, `role` or `plan` get overwritten from the request body (HG-1, HG-2).
  - *Verify:* validation middleware is driven by the spec; a test that sends `tenant_id` or `role` in a body leaves
    both unchanged.
  - *Prevents:* `Model.update(req.body)`.
- **BE-017** [MVP] Require an `Idempotency-Key` on every money-moving or externally side-effecting `POST`. Store the key, a payload fingerprint and the response **atomically with the side effect**, scoped per tenant and principal, with a documented expiry.
  - *Why:* clients retry. Without this, a retry charges twice or sends two invitations.
  - *Verify:* a key reused with the same payload returns the stored response; a different payload returns `422`; a
    key whose original is still in flight returns `409`; a missing key where required returns `400` (IETF draft
    semantics).
  - *Prevents:* in-memory idempotency maps, keys stored after the side effect, and keys shared across tenants.
- **BE-018** [Growth] Extend Idempotency-Key support to every create operation in the public API.
  - *Why:* integrators' retry logic shouldn't depend on which endpoint they are calling.
  - *Verify:* every create operation in the spec documents the `Idempotency-Key` header.
  - *Prevents:* duplicate records created by network retries.
- **BE-019** [MVP] Return `429` with `Retry-After` when throttling.
  - *Why:* clients need a deterministic backoff signal. The quota values themselves come from `tenancy-billing.md`.
  - *Verify:* a throttling test asserts `429` and `Retry-After`.
  - *Prevents:* `500` or `503` returned for rate limiting, which triggers retry storms.
- **BE-020** [Growth] Publish your rate limits and send `RateLimit` / `RateLimit-Policy` headers in the current IETF draft syntax.
  - *Why:* enterprise integrators plan around limits. The older `RateLimit-Limit/-Remaining/-Reset` draft headers
    are obsolete (as of 2026-11).
  - *Verify:* the docs page lists limits per tier; responses carry the current header form.
  - *Prevents:* presenting obsolete draft headers as a standard.

### 4.4 Versioning and deprecation
- **BE-021** [MVP] Put the major version in the URL (`/v1`), and make only additive changes inside a major: new optional fields, new endpoints, enum values documented as extensible.
  - *Why:* gives a safe default before you have a full versioning system.
  - *Verify:* the BE-012 diff gate, or a review checklist at MVP.
  - *Prevents:* unversioned public APIs.
- **BE-022** [Growth] Publish a deprecation policy with a notice window. Deprecated operations send `Deprecation` (RFC 9745), `Sunset` (RFC 8594) and `Link: rel="deprecation"` headers, and the Sunset date is never earlier than the Deprecation date. Keep a public changelog.
  - *Why:* integrators need warning both by machine and in prose. Enterprise contracts ask for a notice period.
  - *Verify:* contract tests check the headers on deprecated operations; the changelog page exists.
  - *Prevents:* surprise removals.
- **BE-023** [Enterprise] When integrators are many and contract changes are frequent, adopt date-pinned versions per account, with an internal version-transform layer (the Stripe model).
  - *Why:* lets the API evolve while every account stays pinned to the behavior it integrated against.
  - *Verify:* an ADR; the account's pinned version is stored; transform tests cover each version step.
  - *Prevents:* major-version sprawl (`/v7`), and integrators stranded on old majors.

### 4.5 Identifiers and data types
- **BE-024** [MVP] Use UUIDv7 primary keys internally (PG18 `uuidv7()`, or generated in the application) and prefixed public IDs (`inv_…`). Never expose sequential integers.
  - *Why:* sequential IDs make enumeration and BOLA (cross-tenant IDOR) easy. UUIDv7 keeps index locality, and
    globally unique IDs are region-ready (CORE-03).
  - *Verify:* no `serial`/`identity` columns appear in a public route or payload; public IDs carry a type prefix.
  - *Prevents:* `/api/invoices/1042` reads that can be walked.
- **BE-025** [MVP] Store money as integer minor units (or a fixed-precision decimal) with an ISO 4217 currency, and timestamps as `timestamptz` in UTC. Serialize timestamps as ISO 8601 with an offset, and apply user or tenant time zones only for presentation.
  - *Why:* floating-point money drifts, and local-time storage breaks billing periods and audit ordering.
  - *Verify:* no `float`, `double` or `real` money columns; no `timestamp without time zone` for events.
  - *Prevents:* off-by-a-cent invoices and DST bugs.

### 4.6 Webhooks
- **BE-026** [Growth] Send outbound webhooks to the Standard Webhooks spec: `webhook-id` (stable across retries), `webhook-timestamp`, and `webhook-signature` computed over the **raw bytes**, using ed25519 (`v2a`) or HMAC-SHA256 (`v1`). Send multiple signatures during key rotation.
  - *Why:* a common, verifiable format. Receivers dedupe on `webhook-id` and reject replays by timestamp.
  - *Verify:* a signature test vector passes in the receiver SDK; the rotation path is tested.
  - *Prevents:* unsigned webhooks, and signatures computed over re-serialized JSON.
- **BE-027** [Growth] Deliver webhooks from the outbox through a worker: a 15–30 s timeout, exponential backoff with jitter over about 3 days, `410 Gone` disables the endpoint, redirects are never followed, and payloads are thin (around 20 KB or less, with a fetch link for anything larger).
  - *Why:* this keeps receivers' outages from blocking your system, and keeps your retries from hammering them.
  - *Verify:* the retry schedule is in config; tests cover the 410 and redirect handling.
  - *Prevents:* inline HTTP calls inside request handlers, and infinite retries.
- **BE-028** [Growth] Send all customer-configured outbound HTTP through an SSRF-safe egress path: HTTPS only, private, link-local and metadata ranges blocked (e.g. `169.254.169.254`), and the connection pinned to the resolved IP.
  - *Why:* a webhook URL is attacker-controlled input. SSRF now sits inside OWASP Top 10:2025 A01.
  - *Verify:* tests show URLs resolving to private ranges and DNS-rebinding cases are refused.
  - *Prevents:* webhooks that read cloud instance credentials.
- **BE-029** [Growth] Give tenant admins a per-endpoint delivery log (attempts, status, latency), manual redelivery through the UI and API, and rotatable signing secrets.
  - *Why:* the first enterprise support ticket about webhooks is always "we didn't receive event X".
  - *Verify:* the delivery-log API and UI exist; redelivery reuses the same `webhook-id`.
  - *Prevents:* webhook debugging that only staff with database access can do.
- **BE-030** [MVP] For inbound webhooks (billing provider, IdP, integrations): verify the signature over the raw body before parsing, dedupe on the event ID, acknowledge fast, process asynchronously, and re-fetch the object instead of trusting event order.
  - *Why:* providers retry and reorder events, and a body parser that runs first breaks signature verification.
  - *Verify:* the webhook route uses a raw-body parser; a dedupe table exists; the handler only enqueues work.
  - *Prevents:* double-processed payments, and state machines broken by out-of-order events.

### 4.7 Async and consistency
- **BE-031** [MVP] Never dual-write. Write the domain change and its event in one database transaction (a transactional outbox), and let a relay publish from there.
  - *Why:* a crash between the commit and the publish loses or duplicates the event, silently.
  - *Verify:* an outbox table exists; no broker or HTTP publish is called after a commit in request code; a test
    kills the relay mid-batch.
  - *Prevents:* commit-then-`queue.send()`.
- **BE-032** [MVP] Run background jobs from a Postgres job table claimed with `FOR UPDATE SKIP LOCKED` (or a library that does this). Schedule through one DB-backed or leader-elected scheduler, never with an in-process cron or timer in the web process.
  - *Why:* in-process schedulers run once per instance, so a scale-out duplicates every job.
  - *Verify:* no `setInterval`, `node-cron` or `@Scheduled` in web processes; the job table is listed in the module
    map.
  - *Prevents:* double-sent emails and double-charged invoices after autoscaling.
- **BE-033** [MVP] [HG-1] Give every job and message the tenant ID, principal and request ID, and have the worker re-establish tenant context through the same mechanism as the API before it touches data.
  - *Why:* workers are where tenant context is most often lost (CORE-01).
  - *Verify:* the job-envelope schema requires `tenant_id`; the worker bootstrap sets the context (see
    `tenancy-billing.md`); a cross-tenant test runs through a job path.
  - *Prevents:* jobs running with no tenant scope or with superuser access.
- **BE-034** [MVP] Make consumers idempotent: dedupe on the message ID in the same transaction as the effect (or rely on natural idempotency), and assume at-least-once delivery.
  - *Why:* every queue and relay redelivers eventually.
  - *Verify:* a consumer-dedupe table exists; tests deliver the same message twice and see one effect.
  - *Prevents:* duplicate side effects on redelivery.
- **BE-035** [MVP] Run lifecycle workflows (provisioning, offboarding, imports/exports, billing runs) with persisted step state that resumes after a crash, using a durable-execution library or engine (Temporal, Restate, DBOS-style, cloud durable functions).
  - *Why:* these span minutes to days and several systems; a crash must not orphan them.
  - *Verify:* a kill-and-restart test completes the workflow exactly once.
  - *Prevents:* cron-driven `status` columns stuck forever.
- **BE-036** [Growth] Model multi-step workflows as sagas with an explicit compensation per step, and show workflow state to operators.
  - *Why:* partial failure is the normal case across billing, IdP and storage.
  - *Verify:* each workflow definition lists its compensations; an ops view or CLI lists stuck workflows.
  - *Prevents:* manual SQL clean-ups after failed onboarding.
- **BE-037** [Growth] Add a broker only on a trigger, and record it in an ADR:
  - SQS / Pub/Sub / Service Bus for measured job-table contention, several independent consumer groups, or
    cross-service delivery.
  - Kafka (4.x, KRaft-only) only when you need a replayable log at scale.
  - The outbox stays in front of the broker either way.
  - *Why:* earned complexity (CORE-03). A broker adds operational surface, and does not remove the dual-write problem.
  - *Verify:* the ADR cites the trigger metrics; the producer still writes to the outbox.
  - *Prevents:* Kafka for a few hundred events per minute.

### 4.8 Data layer
- **BE-038** [MVP] Use PostgreSQL as the primary datastore, and add a second store only through an ADR that cites a trigger. Every new store gets tenant isolation, backup, export and erasure coverage.
  - *Why:* each extra store multiplies the work behind HG-1, HG-3 and CORE-07.
  - *Verify:* the datastore inventory matches the ADRs; each store appears in the backup, export and erasure
    runbooks.
  - *Prevents:* a document DB added "for flexibility" that has no erasure path.
- **BE-039** [MVP] Route every query through the module's tenant-scoped repository (typed query builder or ORM, with a raw-SQL escape hatch), and control N+1 queries.
  - *Why:* one choke point makes tenant scoping and query performance reviewable. The scoping mechanics are in
    `tenancy-billing.md`.
  - *Verify:* tests assert query counts on hot endpoints, or the ORM's N+1 detector is on in CI; no raw database
    client outside repositories.
  - *Prevents:* list endpoints issuing one query per row.
- **BE-040** [MVP] Set `statement_timeout` and `idle_in_transaction_session_timeout` for the application role, and size the connection pool for the worker plus web concurrency.
  - *Why:* one runaway query or abandoned transaction otherwise takes the database down for every tenant.
  - *Verify:* role settings appear in the migrations or IaC; the pool configuration is documented.
  - *Prevents:* "the DB is at 100% CPU because of one export".

### 4.9 Zero-downtime migrations
- **BE-041** [MVP] Change schemas only by expand/contract: add the new structure, backfill in batches, switch reads and writes, then contract in a **later** release. Never rename or drop in the same deploy as the code that stops using the old structure.
  - *Why:* during a rolling deploy, the old and new app versions run against the same schema.
  - *Verify:* a migration-review checklist; no `RENAME COLUMN` or `DROP COLUMN` in the same release as the related
    code change.
  - *Prevents:* 500s for every request served by not-yet-updated instances.
- **BE-042** [MVP] Migrate with lock safety: `SET lock_timeout` with a retry; `CREATE INDEX CONCURRENTLY`; constraints added `NOT VALID` and validated separately; `NOT NULL` introduced through a validated check constraint; no table rewrites on hot tables.
  - *Why:* a migration waiting on a lock blocks every query queued behind it, which is a full outage.
  - *Verify:* the migration files show these patterns; lock settings are in the migration runner's configuration.
  - *Prevents:* a quick index build that locks the orders table for 20 minutes.
- **BE-043** [MVP] Keep migrations as versioned SQL in the repo: reviewed, forward-only (roll forward), and compatible with the running app version (N-1). Tools such as pgroll, Atlas, Flyway or Liquibase. The pipeline step is in `devops-sre-orr.md`.
  - *Why:* rolling back code must not need rolling back schema.
  - *Verify:* migration history in the repo; no destructive down-migrations relied on in production.
  - *Prevents:* schema edited by hand in a production console.
- **BE-044** [Growth] Lint migrations in CI for lock-taking and rewrite operations (e.g. `squawk`, Atlas lint).
  - *Why:* reviewers miss lock semantics, and a linter doesn't.
  - *Verify:* a CI step runs on every migration file.
  - *Prevents:* unsafe migrations reaching production.

### 4.10 Caching, search and files
- **BE-045** [MVP] [HG-1] Use cache-aside with the tenant ID in every key (`t:{tenant}:…`) and a TTL on every entry, invalidate on outbox events, and drop caches derived from permissions when a role or membership changes.
  - *Why:* a cache key without the tenant is a cross-tenant data leak. Stale permission caches undo revocations.
  - *Verify:* key-builder helpers require a tenant argument; a search finds no ad-hoc key strings; an invalidation
    test covers role removal.
  - *Prevents:* `cache.get("user:" + id)` serving another tenant's data.
- **BE-046** [MVP] Search in Postgres first (FTS, `pg_trgm`), with every search query tenant-scoped through the repository.
  - *Why:* earned complexity, and no second copy of the data to isolate and erase.
  - *Verify:* search queries go through the scoped repository; indexes start with `tenant_id`.
  - *Prevents:* a search cluster added for 10k documents.
- **BE-047** [Growth] [HG-1] Add a dedicated search engine only through an ADR. Feed it from the outbox or CDC, and enforce the tenant filter server-side in the index (an index per tenant, or a mandatory filter), never from client input.
  - *Why:* search indexes are a classic place where tenant data mixes.
  - *Verify:* a query-builder test shows the tenant filter can't be omitted; the index appears in the erasure runbook.
  - *Prevents:* search results leaking across tenants.
- **BE-048** [MVP] [HG-1] Keep files in private object storage under tenant-prefixed keys. Issue short-lived presigned URLs only after an authorization check, validate content type and size on the server, and serve user content with `Content-Disposition` or from a separate domain.
  - *Why:* object storage is a tenant boundary like any other, and served HTML or SVG is an XSS vector.
  - *Verify:* the bucket policy denies public access; presign helpers require a tenant and a `check()` result; URL
    lifetimes are configured in minutes.
  - *Prevents:* public buckets, guessable keys, and week-long URLs.
- **BE-049** [Growth] Scan uploads for malware before they are available to anyone else, and quarantine hits.
  - *Why:* enterprise questionnaires ask about it, and shared files spread malware between tenants' users.
  - *Verify:* a `pending_scan` → `clean`/`quarantined` state exists; downloads are blocked until `clean`.
  - *Prevents:* the SaaS acting as a malware distributor.

### 4.11 SDKs and agent surface
- **BE-050** [Growth] Generate SDKs from the OpenAPI spec (commercial or open-source generators), version them with API majors, and run their examples in CI.
  - *Why:* integrators prefer SDKs, and generating them keeps them in sync with the spec.
  - *Verify:* generation runs in CI; examples run against a test environment.
  - *Prevents:* hand-maintained SDKs drifting from the API.
- **BE-051** [Growth] Derive the agent/MCP tool surface from the same OpenAPI operations and the same `check()` path. Authorization rules are in `security.md`.
  - *Why:* agents must not get a side door with different authorization.
  - *Verify:* each MCP tool maps to a documented operation; no tool bypasses the API layer.
  - *Prevents:* agent tools that query the database directly.

### 4.12 Backend testing
- **BE-052** [MVP] Run integration tests against real PostgreSQL in containers, with all migrations applied from zero. No mocks or SQLite for data-access tests.
  - *Why:* RLS, locking, `SKIP LOCKED` and constraint behavior only exist in the real engine.
  - *Verify:* the CI service container runs the same major version as production.
  - *Prevents:* tests that pass and production that fails.
- **BE-053** [MVP] [HG-1] [HG-2] Generate cross-tenant and authorization tests for every endpoint from the route table or spec: with tenant B as fixtures, user A's read, list and write attempts get `404`/`403`, and unauthenticated calls get `401`.
  - *Why:* hand-written isolation tests cover only the endpoints someone remembered.
  - *Verify:* adding a route without coverage fails a meta-test that compares the spec operations to the tested
    operations.
  - *Prevents:* BOLA on the one endpoint added last Friday.
- **BE-054** [Growth] Validate responses against the OpenAPI schema in contract tests in CI.
  - *Why:* keeps the implementation and the published contract the same.
  - *Verify:* the contract-test step is green on every operation.
  - *Prevents:* docs that promise fields the API doesn't send.

## 5. If the product has AI features

- **BE-055** [MVP] Route every model call through one internal AI-gateway module that records tenant, feature and principal per call and enforces timeouts, a retry budget and per-tenant token budgets (from entitlements).
  - *Why:* a single place to enforce CORE-09 data rules, cost limits and a provider switch.
  - *Verify:* a search finds no provider SDK imports outside the gateway; budgets come from the entitlement API.
  - *Prevents:* provider keys scattered through features, and unbounded spend per tenant.
- **BE-056** [MVP] Log prompts and completions tenant-scoped, redacted according to data classification, with a set retention period. Send customer data only to providers contractually barred from training on it, unless the tenant has opted in.
  - *Why:* CORE-09; enterprise buyers ask exactly these questions.
  - *Verify:* gateway logging config shows redaction and retention; the provider terms are recorded in the
    subprocessor list.
  - *Prevents:* customer data in third-party training sets, and prompt logs kept forever.
- **BE-057** [MVP] [HG-1] Partition vector and RAG indexes by tenant (a namespace per tenant, or a mandatory server-side filter), and include them in export and erasure.
  - *Why:* embeddings are customer data, and retrieval without a tenant filter leaks data across tenants.
  - *Verify:* the retrieval helper requires a tenant; the vector store appears in the erasure runbook.
  - *Prevents:* "the assistant quoted another company's document".
- **BE-058** [Growth] Make tool endpoints exposed to agents idempotent (Idempotency-Key) and narrowly scoped, and route destructive ones through the human-approval flow defined in `security.md`.
  - *Why:* agents retry and act fast; a duplicated destructive call is costly.
  - *Verify:* tool operations declare idempotency; destructive tools need an approval token.
  - *Prevents:* an agent deleting twice, or deleting without approval.
- **BE-059** [MVP] Emit a usage event with a deterministic `event_id` to the metering ledger for every billable model call. The ledger and aggregation are in `tenancy-billing.md`.
  - *Why:* AI costs are variable and pricing is moving to credits; usage you don't capture can't be billed or capped.
  - *Verify:* the gateway writes to the ledger in the same transaction as the outbox, or emits with an idempotent ID.
  - *Prevents:* AI margins that are unknown until the cloud bill arrives.

## 6. Slop detector (Audit mode signals)

Audit mode treats a hit as a lead only, and confirms it by reading the code before reporting.

| Signal (grep pattern / file / config) | Suggests | Rule | Confirm by |
|---|---|---|---|
| `status(200)` near `success: false`, or `{ success: false` in responses | Errors hidden in 200s | BE-014 | Read the error middleware and handlers |
| `err.stack` / `stack:` in a response body; framework debug mode in prod config | Leaked internals | BE-014 | Check the production error path |
| `OFFSET`, `.offset(`, `skip:` in public list handlers; list queries with no `LIMIT` | Offset pagination or unbounded lists | BE-015 | Check page-size enforcement |
| `Model.update(req.body)`, `Object.assign(entity, body)`, `**request.json` into ORM | Mass assignment | BE-016 | Try `tenant_id`/`role` in a body in a test |
| `serial`, `bigserial`, `AUTO_INCREMENT`, `GENERATED ... AS IDENTITY` with numeric `/:id` routes | Enumerable public IDs | BE-024 | Check what the route exposes |
| `float`, `double`, `real` amount/price columns; `parseFloat(` on money | Float money | BE-025 | Read the schema |
| `commit()` / `await tx` then `publish(` / `.send(` / `producer.` outside the txn | Dual write | BE-031 | Trace the transaction boundary |
| `setInterval(`, `node-cron`, `cron.schedule`, `@Scheduled`, `APScheduler` in the web process | Duplicate jobs on scale-out | BE-032 | Check process types and deployment |
| Enqueue payloads without `tenant_id` | Tenant context lost in workers | BE-033 | Read the job-envelope type and worker bootstrap |
| `new Map()` / in-memory dict used as idempotency store | Non-durable idempotency | BE-017 | Find where keys are stored |
| `express.json()` / body parser before the webhook route; `JSON.stringify(req.body)` in signature check | Signature over re-serialized JSON | BE-030 | Read the webhook route |
| `fetch(`/`axios(`/`requests.` to customer-supplied URLs with no egress guard; `follow redirects` | SSRF via webhooks | BE-028 | Check the HTTP client config |
| `X-RateLimit-*` or `RateLimit-Limit` documented as "the standard" | Obsolete headers | BE-020 | Read the API docs |
| `RENAME COLUMN`, `DROP COLUMN`, `CREATE INDEX` without `CONCURRENTLY`, `ADD CONSTRAINT` without `NOT VALID` | Locking or breaking migrations | BE-041/042 | Read the migration and its release |
| Cache keys built without a tenant: `"user:" +`, `f"session:{` | Cross-tenant cache leak | BE-045 | Read the key builders |
| Several services' DB URLs pointing at the same database/schema | Distributed monolith | BE-003 | Compare the deployment config |
| Imports reaching into `other-module/internal` | Eroded boundaries | BE-002 | Run the boundary lint |
| No `openapi.*` file, or a spec generated only from annotations with no lint | Contract not designed | BE-010/011 | Check the repo and CI |
| `sqlite`, `pg-mem` or mocked DB in integration tests | Isolation and locking untested | BE-052 | Read the test config |
| Provider SDK (`openai`, `anthropic`, etc.) imported in feature code | No AI gateway | BE-055 | Search for imports outside the gateway |

## 7. Artifacts

| Artifact | Tier | Template | Acceptance criteria |
|---|---|---|---|
| Module map + C4 L1–L2 (Mermaid) | MVP | — (in `docs/architecture/`) | Each module lists its public interface, owned tables and published events |
| ADRs for each decision in §3 | MVP | `../templates/adr-madr.md` | Each lists the options considered, the deciding factor, and the trigger for revisiting |
| Control-plane interface spec | MVP | `../templates/tenancy-decision.md` | Registry fields (incl. `region`, `cell`), lifecycle operations and states, the API consumed by the application plane |
| API style guide (`docs/architecture/api-style.md`) | MVP | — | Covers naming, errors (RFC 9457), pagination, idempotency, versioning, rate limits and webhooks, and maps to the Spectral ruleset |
| OpenAPI spec + Spectral ruleset | MVP | — | Lint is green in CI |
| Breaking-change gate | Growth | — | Diff job against the released spec blocks merges |
| Outbox + consumer-dedupe DDL | MVP | — | Relay crash test passes |
| Zero-downtime migration playbook | MVP | — | Expand/contract steps, lock settings, batched backfill pattern, review checklist |
| Event catalog | Growth | — | Per event: name, version, schema, producer, consumers, tenant scoping, retention |
| Webhook delivery spec | Growth | — | Event list, signing and rotation, retry schedule, SSRF policy, delivery log and redelivery |

## 8. Dated facts

Re-verify before stating any of these (CORE-12).

- OpenAPI 3.2.0 released (as of 2025-09). It is backward compatible with 3.1 and adds `QUERY`, streaming/`itemSchema`
  and hierarchical tags. Tooling support is uneven (Swagger only announced 3.2 support in 2026-04), so author in 3.1
  until your toolchain supports 3.2.
- TypeSpec 1.0 went GA as a design-first source that emits OpenAPI (as of 2025-05).
- The GraphQL spec's September 2025 edition is the first since 2021. It adds `@oneOf` and schema coordinates;
  `@defer`/`@stream` are not included (as of 2025-09).
- RFC 9457 Problem Details (2023) obsoletes RFC 7807.
- The Idempotency-Key header is an IETF httpapi working-group draft (-09), not an RFC (as of 2026-11). Semantics:
  `400` when the key is missing, `422` when a key is reused with a different payload, `409` while the original is in
  flight.
- RateLimit headers are IETF draft -12 (as of 2026-11), not yet in IESG review, and the syntax has changed between
  drafts. Current form: `RateLimit-Policy: "daily";q=1000;w=86400` and `RateLimit: "daily";a=100;w=36000`. The
  `RateLimit-Limit/-Remaining/-Reset` headers are obsolete. Re-verify before implementing.
- RFC 9745 Deprecation header (as of 2025-03), paired with RFC 8594 Sunset.
- Stripe versioning: two named major releases a year that may break, plus monthly additive releases (2025-09-30.clover
  → 2026-03-25.dahlia → endive 2026-09-30) (as of 2026-09).
- Standard Webhooks: HMAC-SHA256 is `v1`; ed25519 is `v2a`; `v1a` is deprecated (as of 2026).
- PostgreSQL 18 (2025-09-25) adds native `uuidv7()`, async I/O and virtual generated columns. PostgreSQL 19
  (2026-11-19) adds `REPACK CONCURRENTLY` and `WAIT FOR LSN` (read-your-writes on replicas).
- pgroll automates expand/contract migrations. Its maintainer Xata is joining ClickHouse, so check that it is still
  maintained before adopting it (as of 2026) [unverified long-term status].
- Kafka 4.0 is KRaft-only (2025-03). Queues for Kafka (share groups, KIP-932) became production-ready in 4.2
  (2026-02) without exactly-once; use 4.2.1 or later because 4.2.0 has a deadlock bug (as of 2026-02).
- AWS Lambda durable functions (announced 2025-12) run executions of up to a year. Regional availability is
  [unverified].
- Sharding: Citus is mature; PlanetScale Neki is in preview and Supabase Multigres in alpha (as of 2026-11).
- SDK generation: Stainless, Speakeasy (also generates MCP servers and Terraform providers), and Fern (acquired by
  Postman, 2026-01).

## 9. Sources

- https://docs.aws.amazon.com/whitepapers/latest/saas-architecture-fundamentals/control-plane-vs.-application-plane.html — control plane vs application plane vocabulary (whitepaper marked historical; current guidance is the SaaS Lens)
- https://docs.aws.amazon.com/wellarchitected/latest/saas-lens/general-design-principles.html — single onboarding path, tenancy-aware services
- https://spec.openapis.org/oas/v3.2 — current OpenAPI spec
- https://www.rfc-editor.org/rfc/rfc9457 — Problem Details error format
- https://datatracker.ietf.org/doc/html/draft-ietf-httpapi-idempotency-key-header — Idempotency-Key semantics
- https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/12/ — current RateLimit header syntax
- https://www.rfc-editor.org/rfc/rfc9745 — Deprecation header; https://www.rfc-editor.org/rfc/rfc8594 — Sunset header
- https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md — webhook signing, retries, SSRF guidance
- https://docs.stripe.com/api-versions — date-pinned versioning model
- https://www.postgresql.org/docs/release/18.0/ — PG18 features incl. `uuidv7()`
- https://github.com/xataio/pgroll — expand/contract migration tooling
- https://typespec.io — design-first API source emitting OpenAPI
