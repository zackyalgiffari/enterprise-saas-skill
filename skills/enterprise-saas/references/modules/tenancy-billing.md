# Multi-Tenancy & Monetization — module `tenancy-billing` (rule prefixes `TEN`, `BIL`)

> **Load when:** isolation model, tenant context, RLS, tenant registry or lifecycle, onboarding/offboarding, residency,
> cells, noisy neighbor, dedicated/BYOC deployments, EU Data Act switching; pricing, packaging, entitlements,
> metering, billing provider, merchant of record, invoicing, tax, e-invoicing, dunning, or revenue recognition.
> Assumes [`../../SKILL.md`](../../SKILL.md) is loaded (HG-1..4, CORE-01..12, tiers, severity).

## Contents
1. Scope · 2. Discovery deep-dive · 3. Decisions · 4. Rules by tier (4.1–4.15) · 5. If the product has AI features ·
6. Slop detector · 7. Artifacts · 8. Dated facts · 9. Sources

## 1. Scope

**Covers:** isolation model and tier placement; the HG-1 implementation in the data layer (Postgres RLS and the scoped
data-access layer); tenant-aware caches, queues, storage and search; tenant registry and lifecycle; residency and
cells as tenant attributes; noisy neighbor; deployment options; EU Data Act switching; pricing and packaging;
entitlements; metering and the usage ledger; billing provider and merchant of record (MoR); enterprise contracts
and invoicing; tax and e-invoicing; dunning; revenue recognition.

**Does not cover (one pointer each):**
- Outbox, job table, durable-execution mechanics, API idempotency and rate-limit headers → [`backend.md`](backend.md).
- Key hierarchy, CMEK/BYOK, the `check()` authz engine, SSO/SCIM, audit-event storage → [`security.md`](security.md).
- Erasure and backup mechanics, export formats, data classification, analytics isolation → [`resilience-data.md`](resilience-data.md).
- Measuring cost per tenant (FinOps, FOCUS data, cardinality budgets) → [`devops-sre-orr.md`](devops-sre-orr.md).
  This module only *uses* those numbers for pricing and margin.
- Plan-gated UI states, seat-management UX, staff console and support access → [`uiux.md`](uiux.md).
- Compliance control mapping (GDPR, Data Act, SOC 2) → [`../compliance.md`](../compliance.md).

## 2. Discovery deep-dive

| # | Question | Why it matters | Default if unanswered |
|---|---|---|---|
| T1 | What is a tenant? Can one user belong to several? | Shapes identity, URLs, sessions, billing | Tenant = org; users ↔ orgs many-to-many through memberships; org is the billing and security boundary |
| T2 | Tenant count and size distribution now, at 12 months and at 36 months; the largest tenant's share of load and data | Pool vs bridge/silo; noisy-neighbor risk | 100 → 1,000 tenants; no single tenant dominates |
| T3 | Do buyers demand a dedicated DB or deployment, CMEK, or residency? By when? | Placement tiers, IaC, key design | None at MVP; dedicated SKU at Enterprise |
| T4 | Which regions are customers in, and which data must stay where? | Region attribute, stamps | One region; region stored per tenant from day 1 |
| T5 | What scales with customer value? What does each AI action cost you? | Value metric, credits, margin | Hybrid: platform fee or seats plus an included credit pool plus overage |
| T6 | Sales motion (self-serve, sales-led, both) and invoicing needs (POs, net terms, currencies) | Billing platform, MoR vs direct | Self-serve card at MVP; invoicing at Growth |
| T7 | Which countries do you sell into? | VAT/sales tax, e-invoicing mandates | US + EU → tax engine or MoR from the first international sale |
| T8 | Who owns revenue recognition (in-house finance or an outsourced accountant)? | Data you must capture now | Outsourced; the skill supplies the data model and the guidance |

## 3. Decisions

### 3.1 Isolation model
- **Default:** placement depends on tier.
  - Most tenants are **pooled**: shared database, `tenant_id` on every tenant-owned row, scoped data access plus RLS.
  - **Bridge** for the Enterprise tier: a dedicated database or schema on dedicated capacity.
  - **Silo** for regulated or very large tenants: their own stamp or cell, compute and data.
  - Placement is a control-plane attribute (`tenants.placement`), so **tier = placement**, and moving a tenant is an
    operation (TEN-026), not a re-architecture.
- **Deviate when:**
  - A small number of large tenants each demand isolation contractually → database-per-tenant as the default.
  - A buyer contract mandates physical isolation → silo.
  - Schema-per-tenant only when tenant counts stay in the hundreds *and* per-tenant schema customization is a real
    requirement, accepting that migrations fan out.
- **Late cost:**
  - Retrofitting `tenant_id` plus RLS onto a live schema.
  - Schema-per-tenant at thousands of tenants: migration fan-out, catalog bloat, an explosion in pooler connections.
- **Record as ADR:** yes, using [`../templates/tenancy-decision.md`](../templates/tenancy-decision.md).

### 3.2 Data-layer enforcement
- **Default:** two layers plus tests.
  - (1) A tenant-scoped data-access layer in which an unscoped query cannot be written by accident.
  - (2) Postgres RLS as a backstop: `FORCE ROW LEVEL SECURITY`; the app role is not the owner and has no
    `BYPASSRLS`; `SET LOCAL` per transaction.
  - (3) CI tests that attempt cross-tenant reads.
- **Deviate when:** the stack ADR picks a non-Postgres store. Then use its equivalent:
  - DynamoDB: a tenant-leading partition key, enforced in data access *and* in IAM conditions on leading keys.
  - Cosmos DB / Firestore: a per-tenant partition or collection path, enforced in data access and security rules.
- **Late cost:** silent cross-tenant leaks found by a customer. That is a Critical incident and a trust event.
- **Record as ADR:** yes.

### 3.3 Placement, residency and cells
- **Default:** one region and one cell, but `region` and `cell` are stored per tenant from day 1. A global control
  plane (registry, identity, billing) serves regional data planes.
- **Deviate when:**
  - The first contract requires residency → add a stamp in that jurisdiction.
  - The blast radius or scale ceiling of one deployment becomes unacceptable → add cells.
- **Late cost:** retrofitting routing, IDs and every query that assumed one database.
- **Record as ADR:** yes, when a region or cell is added.

### 3.4 Deployment options (decision 6.3)
- **Default:** multi-tenant SaaS, plus a **dedicated SKU at Enterprise** (bridge or silo) built from the same IaC
  modules and the same release artifacts, with a cap on how many versions run at once.
- **Deviate when:** BYOC (bring your own cloud) or self-hosting is needed. Offer it only on a documented trigger:
  sovereignty, an air-gap, or a deal requirement whose value exceeds the modelled support cost.
- **Late cost:** version sprawl. Every hand-maintained dedicated install becomes a fork (violates CORE-05).
- **Record as ADR:** yes, including the support-cost model for any BYOC.

### 3.5 Value metric and packaging (decision 6.4)
- **Default:**
  - Run a value-metric exercise, testing each candidate against four questions: does it scale with customer value,
    can the buyer predict it, can you measure it, can you attribute it?
  - The usual result is **hybrid**: platform fee or seats + an included usage/credit pool + overage, with **annual
    commits for Enterprise**.
  - Spend caps and alerts are mandatory whenever usage is billed.
- **Deviate when:**
  - Infrastructure or API products → pure usage.
  - Outcomes are verifiable and attributable → outcome pricing.
  - Procurement demands predictability → seats + commit.
- **Late cost:** re-metering, migrating contracts, grandfathering cohorts.
- **Record as ADR:** yes, plus [`../templates/pricing-entitlements.md`](../templates/pricing-entitlements.md).

### 3.6 Entitlements source of truth (decision 6.5)
- **Default:** your own thin entitlement module in the control plane.
  - Plan → features → limits are stored as **data**, plus per-tenant overrides, add-ons and trials.
  - It is synced from billing webhooks and cached locally.
  - Code checks only `entitled(tenant, feature)` and `limit(tenant, key)`.
  - The billing provider owns prices, invoices and payments.
- **Deviate when:** a bought entitlement platform (Stigg, Schematic) is already standard in the organization. Even
  then, keep it behind the same two functions (CORE-04).
- **Late cost:** plan names hard-coded everywhere; sales can't close a custom deal without a deploy.
- **Record as ADR:** yes.

### 3.7 Metering pipeline
- **Default:** **you own the usage ledger** (BIL-013..016). Push events or aggregates to the billing provider from it.
- **Deviate when:** never skip the ledger. With a single product and low volume you may send events straight to the
  provider, but keep the ledger copy as the source for reconciliation and for leaving the vendor.
- **Late cost:** being unable to explain or dispute an invoice, and being locked to one metering vendor. Six billing
  and metering vendors changed hands in 2025–26 (§8).
- **Record as ADR:** yes.

### 3.8 Billing platform: merchant of record vs direct (decision 6.6)

| Situation | Choose | Why |
|---|---|---|
| Small team, self-serve, selling globally | **MoR** (Paddle, Stripe Managed Payments, …) | The MoR is the seller of record and handles VAT and sales-tax registration, filing and remittance |
| Seats + simple usage, direct relationship | **Stripe Billing** (+ Meters, + Stripe Tax) | Self-serve depth; meters and entitlements built in |
| Complex usage contracts, commits, drawdown | **Metronome** (Stripe), **Orb** (Adyen), **m3ter** (Salesforce) | Contract-aware rating and drawdown |
| Subscription + RevOps breadth | **Chargebee** | Mature subscription operations |
| Self-hosting or data sovereignty | **Lago** (AGPLv3), **OpenMeter** (Kong) | Run it yourself |

- **Default path:** MoR while the team is small and sells self-serve globally. Move to **direct billing + a tax
  engine** once enterprise invoicing matters: POs, net terms, wire/ACH, e-invoicing. The catalog and ledger stay
  yours, so the move is a migration.
- **Late cost:** an MoR cannot easily issue enterprise-shaped invoices, and moving off one means re-registering for
  tax and re-papering customers.
- **Record as ADR:** yes. Revisit at the first enterprise invoicing requirement.
- *Confirm with your accountant / tax advisor before relying on this.*

### 3.9 Finance depth (decision 6.7)
This module gives **full finance guidance**: ASC 606 / IFRS 15 treatment, tax engines and MoR, e-invoicing mandates,
dunning, and enterprise contract shapes (§4.13–4.15). The guidance is there so the data model and the system capture
what finance will need; it does not replace them.
*Confirm with your accountant / tax advisor before relying on this.*

## 4. Rules by tier

### 4.1 Tenant identity and context (HG-1)
- **TEN-001** [MVP] [HG-1] Derive the tenant only from a verified credential: session, token or API key.
  - *Why:* a tenant ID taken from the body, query or a free-form header is an IDOR/BOLA bug (OWASP API1). *Verify:* tenant resolution happens in middleware from the credential. The `/o/{slug}` org switch resolves only after a server-side membership check. No handler reads a tenant ID from request input. *Prevents:* `req.body.tenantId`, `?org=`, `X-Tenant-Id` trusted as-is.
- **TEN-002** [MVP] [HG-1] Carry tenant context in a request-scoped context object, and have data access read it from
  there.
  - *Why:* passing a tenant ID through function arguments lets any caller pass the wrong one. *Verify:* repository and query functions take no `tenantId` parameter built from request data; they read the context. *Prevents:* context lost or overwritten between layers.
- **TEN-003** [MVP] [HG-1] Set the database tenant context per transaction with `SET LOCAL` or
  `set_config('app.tenant_id', $1, true)`, inside an explicit transaction.
  - *Why:* a session-level `SET` leaks to the next client under PgBouncer transaction pooling. `SET LOCAL` outside a transaction is a no-op that only emits a warning. *Verify:* search for `SET app.`/`set_config(...)`. Each call is transaction-local and wrapped in `BEGIN…COMMIT`. *Prevents:* tenant A's context served to tenant B's request on a reused connection.
- **TEN-004** [MVP] [HG-1] Background workers re-establish tenant context from the message envelope that the producer
  wrote from its own context, never from user-editable payload fields.
  - *Why:* jobs are where tenant context silently gets lost. *Verify:* every job and consumer sets the context before touching data, and has a cross-tenant test. *Prevents:* global-scope jobs that read or write across tenants.
- **TEN-005** [MVP] Model users ↔ orgs as many-to-many through `memberships` (role, status). Tenant = org. Never put
  a single `tenant_id` on `users`.
  - *Why:* single-tenant users force a rewrite of identity, sessions and URLs when multi-org arrives. *Verify:* the schema has a `memberships(user_id, org_id, role, status)` table. *Prevents:* `user.tenantId` as the identity model.

### 4.2 Data-layer enforcement (Postgres default)
- **TEN-006** [MVP] [HG-1] Every tenant-owned table has `tenant_id NOT NULL` with a foreign key to `tenants`.
  - *Why:* a nullable or missing tenant column cannot be enforced. *Verify:* schema lint flags tables without the column (allowlisting global tables explicitly). *Prevents:* orphan rows visible to every tenant.
- **TEN-007** [MVP] [HG-1] Route all data access through a tenant-scoped layer, so an unscoped query cannot be written
  by accident.
  - *Why:* ORM global scopes are bypassed by raw SQL, reports and jobs. *Verify:* direct use of the DB client outside the layer is lint-banned. Raw SQL goes through a helper that injects the context. *Prevents:* `WHERE tenant_id = ?` added by hand and sometimes forgotten.
- **TEN-008** [MVP] [HG-1] Enable **and FORCE** RLS on every tenant table, with `USING` and `WITH CHECK` policies on
  `tenant_id`.
  - *Why:* table owners bypass RLS unless it is forced. Without `WITH CHECK`, writes can move rows into another tenant. *Verify:* `pg_class.relrowsecurity AND relforcerowsecurity` is true for every tenant table, checked in a CI test. *Prevents:* RLS that is "on" but does nothing.
- **TEN-009** [MVP] [HG-1] The app connects as a dedicated role that is not the table owner, not a superuser, and has
  no `BYPASSRLS`. Migrations run as a separate owner role.
  - *Why:* superusers and `BYPASSRLS` roles always bypass RLS. *Verify:* inspect the runtime DSN user with `\du`. The app user is not the owner of tenant tables. *Prevents:* the most common way RLS silently fails.
- **TEN-010** [MVP] [HG-1] A missing tenant setting fails closed. Never `COALESCE` it to a default tenant or a value
  that matches everything.
  - *Why:* OWASP A10:2025 (mishandled exceptional conditions). Fail-open defaults are leaks. *Verify:* a test that connects as the app role without setting the context returns zero rows or an error. *Prevents:* `current_setting('app.tenant_id', true)` coalesced to a shared value.
- **TEN-011** [MVP] Scope unique constraints as `(tenant_id, …)` unless global uniqueness is deliberate and
  documented.
  - *Why:* unique, primary-key and foreign-key checks bypass RLS. A global unique email tells tenant B that an address exists in tenant A (a covert channel). *Verify:* review every `UNIQUE` / `@unique`; global ones are listed in the tenancy ADR. *Prevents:* cross-tenant existence probing; "email already taken" leaks.
- **TEN-012** [MVP] Views over tenant tables use `security_invoker = true` (PG15+), or are not exposed to the app role.
  - *Why:* by default a view runs with its owner's rights and bypasses the caller's RLS. *Verify:* query `pg_class.reloptions` on views. *Prevents:* reporting views that leak every tenant's data.
- **TEN-013** [Growth] Put `tenant_id` as the leading column of composite indexes on tenant tables, and check RLS plans
  with `EXPLAIN`.
  - *Why:* RLS adds the tenant predicate to every query. *Verify:* `EXPLAIN` on the top queries shows index use. Wrapping `current_setting()` in `(SELECT …)` so it is evaluated once is a commonly cited optimization [unverified — measure it before relying on it]. *Prevents:* p95 regressions blamed on "RLS is slow".
- **TEN-014** [MVP] [HG-1] Run cross-tenant leak tests in CI. For every endpoint and job type, tenant A attempts to
  read, list, update and delete tenant B's resources, and every attempt is denied. A DB-level test without context
  returns zero rows.
  - *Why:* isolation that isn't tested regresses with the next feature. *Verify:* the suite is generated from the route table, runs on every PR, and fails the build. *Prevents:* new endpoints shipping without isolation.
- **TEN-015** [Growth] Privileged cross-tenant paths (ops tooling, migrations, internal analytics) use separate roles
  and connections, are audited (HG-4), and are never reachable from the request path.
  - *Why:* a "temporary" admin bypass in the app becomes the leak. *Verify:* privileged roles are used only by named jobs; every use emits an audit event. *Prevents:* `BYPASSRLS` app connections "for reports".

Example (Postgres):
```sql
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON invoices
  USING      (tenant_id = current_setting('app.tenant_id')::uuid)   -- errors if unset: fails closed
  WITH CHECK (tenant_id = current_setting('app.tenant_id')::uuid);
-- per request, inside the transaction opened by the scoped data-access layer:
BEGIN; SELECT set_config('app.tenant_id', $1, true); /* queries */ COMMIT;
```

### 4.3 Tenant-aware storage, caches, queues and search
- **TEN-016** [MVP] [HG-1] Cache keys for tenant data start with the tenant ID. Never share cache entries between
  tenants.
  - *Why:* an unprefixed cache key serves one tenant's data to another. *Verify:* the cache wrapper requires the tenant context; search for raw cache calls. *Prevents:* `cache.get('user:' + id)` collisions across tenants.
- **TEN-017** [MVP] [HG-1] Object-storage keys follow `tenants/{tenant_id}/…`. Presigned URLs are issued only after
  `check()`, with a short TTL (presign mechanics → [`backend.md`](backend.md)).
  - *Why:* a flat bucket namespace with guessable keys is cross-tenant read. *Verify:* the storage helper builds keys from the context; bucket policies deny public access. *Prevents:* `uploads/{filename}` shared by all tenants.
- **TEN-018** [MVP] [HG-1] Search indexes and vector stores enforce the tenant on the server: a per-tenant index or
  namespace, or a mandatory server-injected filter. Never rely on a filter supplied by the client.
  - *Why:* search engines sit outside Postgres RLS. *Verify:* the query builder always adds the tenant filter; a cross-tenant search test exists. *Prevents:* full-text and vector search that returns other tenants' documents.
- **TEN-019** [MVP] Logs and traces carry `tenant.id`. Metrics use only bounded labels (tier, cell, region; top-N
  tenants at most).
  - *Why:* CORE-08: you must answer "is tenant X healthy?". Tenant ID as a metric label explodes cardinality and cost. *Verify:* the logger and tracer enrich from context; metric label lint. *Prevents:* undebuggable tenant incidents and runaway telemetry bills.

### 4.4 Tenant registry and lifecycle
- **TEN-020** [MVP] Keep a control-plane **tenant registry** as the single source of truth for routing:
  `id, slug, status, tier, placement (pool|bridge|silo + target), region, cell, billing_customer_id, created_at`.
  - *Why:* "where does tenant X live?" must have exactly one answer. *Verify:* the router, provisioning and billing read the registry; nothing else hard-codes placement. *Prevents:* manual onboarding and tiers that cannot be offered.
- **TEN-021** [MVP] Tenant status is an explicit state machine. Transitions happen only through the control plane,
  and each one emits an audit event (HG-4).
  - *Why:* ad-hoc status flags produce zombie tenants that are half-suspended or half-deleted. *Verify:* a single transition function with allowed-edge checks, plus tests. *Prevents:* `UPDATE tenants SET status='deleted'` run by hand.
- **TEN-022** [MVP] Automate onboarding end to end as an idempotent durable workflow: create the tenant → placement →
  seed → billing customer → entitlements → owner invite (mechanics → [`backend.md`](backend.md)).
  - *Why:* AWS SaaS Lens: one automated, repeatable onboarding process for every tier. *Verify:* re-running a failed onboarding completes it without duplicates. *Prevents:* half-provisioned tenants stuck forever.
- **TEN-023** [MVP] `past_due` and `suspended` mean limited or read-only access. Never delete data because of status.
  - *Why:* deleting on suspension destroys trust and may breach contract. *Verify:* suspension code paths contain no deletes. *Prevents:* data loss from a failed card payment.
- **TEN-024** [MVP] Keep a documented offboarding and deletion runbook that lists **every store** holding tenant data:
  DB, search, object storage, caches, analytics, logs, subprocessors and backups (erasure mechanics →
  [`resilience-data.md`](resilience-data.md)).
  - *Why:* the EDPB's 2026 erasure report names backups and derived stores as the top failures. *Verify:* the runbook's store list matches the data map. *Prevents:* deletion only from the primary database.
- **TEN-025** [Growth] Automate offboarding as a durable workflow: grace period → export offered → soft delete
  (access revoked) → hard delete or crypto-shred across all stores → **deletion certificate**.
  - *Why:* enterprise DPAs ask for proof of deletion. *Verify:* a test tenant runs the workflow; afterwards a scan of every store finds nothing. *Prevents:* "we deleted it" with no evidence.
- **TEN-026** [Growth] Moving a tenant between placements (pool → bridge, cell → cell, region stamp) is a scripted,
  rehearsed control-plane operation with verification (row counts, checksums) and a cutover and rollback plan.
  - *Why:* "tier = placement" only works if moving is routine. *Verify:* the move has been rehearsed on a synthetic tenant within the last quarter. *Prevents:* an Enterprise upsell blocked by a migration nobody dares to run.

```mermaid
stateDiagram-v2
  [*] --> provisioning
  provisioning --> trialing
  provisioning --> active
  trialing --> active
  trialing --> pending_deletion : trial expired + grace
  active --> past_due : payment failed
  past_due --> active : paid
  past_due --> suspended : grace over (read-only)
  active --> suspended : admin / abuse
  suspended --> active
  active --> pending_deletion : cancelled
  suspended --> pending_deletion
  pending_deletion --> active : restored within grace
  pending_deletion --> deleted : export window closed, purge done
  deleted --> [*]
```

### 4.5 Placement, residency and cells
- **TEN-027** [MVP] Store `region` and `cell` (default `cell-1`) as tenant attributes from day 1, pinned when the org
  is created, even with only one region.
  - *Why:* CORE-03 evolution-readiness. Retrofitting routing costs far more than a column. *Verify:* the registry has the columns, and every data-plane connection is chosen through them. *Prevents:* a re-platform at the first residency request.
- **TEN-028** [Growth] Run a global control plane with regional data planes. Tenant content does not leave its home
  region except through documented flows, with subprocessors listed.
  - *Why:* residency questions in DPAs and security questionnaires. *Verify:* a data-flow diagram per region; no cross-region reads in the request path. *Prevents:* "EU data" quietly replicated to US analytics.
- **TEN-029** [Enterprise] Deliver residency through **per-jurisdiction stamps** built from the same IaC, not through
  failover replicas.
  - *Why:* residency and DR are different problems. A DR replica in another jurisdiction breaks residency. *Verify:* each stamp is listed in the registry, with its own data plane. *Prevents:* residency claims broken by the backup topology.
- **TEN-030** [Enterprise] Adopt cells when the blast-radius or scale trigger fires: a thin tenant → cell router,
  fixed cell sizes, deployment in waves cell by cell.
  - *Why:* the AWS cell-based architecture whitepaper (bulkheads at workload level). *Verify:* the ADR cites the trigger; the router is a lookup, not business logic. *Prevents:* one bad deploy or one noisy tenant taking down every customer.

### 4.6 Noisy neighbor and fairness
- **TEN-031** [MVP] Rate-limit per tenant (by tier) at the edge or API (header format → [`backend.md`](backend.md)).
  - *Why:* AWS SaaS Lens recommends tiered throttling; one tenant's script must not degrade everyone else. *Verify:* the limiter keys on tenant plus credential; a test shows a 429 for one tenant while others succeed. *Prevents:* a global limit shared by all tenants.
- **TEN-032** [Growth] Fair-queue background jobs with per-tenant concurrency caps.
  - *Why:* one tenant's bulk import must not starve other tenants' jobs. *Verify:* the job claim query respects per-tenant caps; covered by a load test. *Prevents:* queue monopolization.
- **TEN-033** [Growth] Enforce per-tenant quotas (storage, seats, API calls, jobs) from entitlements, and set
  `statement_timeout` per DB role.
  - *Why:* bounded resources per tenant make the cost per tenant predictable. *Verify:* quota checks call `limit(tenant, key)`; role settings show the timeouts. *Prevents:* unbounded tenants and runaway queries.
- **TEN-034** [Growth] Load tests include a single-tenant surge and the tenant mixes (a few huge, many tiny). The pass
  criterion is that **other tenants' SLOs hold**.
  - *Why:* AWS ORR load-testing guidance. *Verify:* load-test reports per mix with per-tier SLO results. *Prevents:* isolation that holds for data but not for performance.

### 4.7 Deployment options
- **TEN-035** [Enterprise] Build dedicated (bridge or silo) deployments from the same IaC modules and release
  artifacts as the pool, with a cap on live versions (e.g. N and N-1).
  - *Why:* CORE-05; Azure's deployment-stamps guidance (control how many versions are live). *Verify:* dedicated stamps share module versions, and release tooling enforces the cap. *Prevents:* snowflake customer installs.
- **TEN-036** [Enterprise] Offer BYOC or self-hosting only after an ADR records the trigger and the support-cost model.
  - *Why:* each customer-hosted install is a long-lived operations commitment. *Verify:* the ADR exists before the sales commitment. *Prevents:* deals that quietly create an unsupportable fork.

### 4.8 Switching and portability (EU Data Act; applies when the EU pack is on)
- **TEN-037** [MVP] When selling to EU customers, contracts state the switching terms, and operations support them:
  - customer notice of **at most 2 months**;
  - a **30-day** transition, extendable to **at most 7 months** only if it is technically unfeasible and the
    customer is told within 14 working days;
  - **at least 30 days** for the customer to retrieve data, then deletion;
  - open interfaces free of charge;
  - switching charges only at cost until **2027-01-12** and **banned after that** (as of 2026-07; per DLA Piper's
    summary — article numbering [unverified]).
  - *Why:* EU Data Act Chapter VI has applied to SaaS since 2025-09-12. *Verify:* the contract clause exists; a switching runbook exists; export works for a full tenant (formats → [`resilience-data.md`](resilience-data.md)). *Prevents:* lock-in clauses and egress fees that are now unlawful. See [`../compliance.md`](../compliance.md).

### 4.9 Pricing and packaging
- **BIL-001** [MVP] Choose the value metric through an explicit exercise (scales with value, predictable, measurable,
  attributable), and record it in an ADR plus the pricing doc.
  - *Why:* the value metric is the most expensive pricing choice to change. *Verify:* the pricing doc shows the scoring of the candidates. *Prevents:* seat pricing picked by habit for AI-heavy products.
- **BIL-002** [MVP] Default to hybrid packaging: platform fee or seats + an included usage/credit pool + overage, with
  annual commits at Enterprise.
  - *Why:* the market shift (as of 2025, vendor-sourced): seat-only fell from about 21% to 15% and hybrid rose from about 27% to 41%; credit models grew 126% among top SaaS/AI companies. *Verify:* the plan catalog expresses fee, pool and overage as data. *Prevents:* pricing that ignores AI and automation costs.
- **BIL-003** [MVP] Whenever usage is billed, ship customer-set spend caps (soft and hard), budget alerts at
  thresholds, and usage visibility before the invoice.
  - *Why:* buyers push back on surprise consumption bills. Zylo (2026, vendor-sourced) reports 78% of IT leaders hit unexpected AI or consumption charges. *Verify:* a cap stops or degrades usage as configured; alerts fire in tests. *Prevents:* bill shock, disputes and churn.
- **BIL-004** [MVP] Never gate SSO to the top tier: once SSO (SAML + OIDC) ships (Growth in `security.md`), it is
  included in **every paid tier**. Differentiate Enterprise on SCIM, audit SIEM streaming, custom roles, IP
  allowlists, CMEK and support/SLA.
  - *Why:* this is the author's decision 4S.1 (no SSO tax); SSO gating is publicly criticized and resented by security buyers. *Verify:* the entitlement matrix shows `sso` in all paid plans. *Prevents:* the SSO tax.
- **BIL-005** [Growth] Version price books. Existing customers keep their price as grandfathered cohorts; price
  changes are data, not code.
  - *Why:* re-pricing without cohorts breaks contracts and trust. *Verify:* the catalog has price-book versions; each subscription references one. *Prevents:* mass re-pricing by deploy.
- **BIL-006** [Growth] Use outcome- or action-based pricing only when the outcome is verifiable and attributable, and
  provide a dispute path.
  - *Why:* outcome fees (e.g. per resolution) invite disputes over whether the outcome happened. *Verify:* each billable outcome has an audit trail the customer can inspect. *Prevents:* unauditable charges.

### 4.10 Entitlements
- **BIL-007** [MVP] Gate features only through `entitled(tenant, feature)` and `limit(tenant, key)`. Plan names never
  appear in feature checks.
  - *Why:* checks hard-coded on plan names block custom deals and price changes. *Verify:* a search for plan names in feature checks (`plan === 'pro'`, `isEnterprise`) finds nothing. *Prevents:* `if plan == 'pro'`.
- **BIL-008** [MVP] Keep the catalog as data: plan → features → limits, plus per-tenant overrides, add-ons and trials
  with expiry.
  - *Why:* sales-led deals are overrides; trials are time-boxed grants. *Verify:* an override can be applied without a deploy; trials expire automatically. *Prevents:* one-off code paths per customer (CORE-05).
- **BIL-009** [MVP] Sync entitlements from billing webhooks into a local store, and evaluate them locally. If the store
  is unavailable, use the last-known-good cache and never grant beyond it.
  - *Why:* calling the billing provider on the request path couples your availability to theirs. Stripe itself recommends persisting entitlements locally (as of 2026-12). *Verify:* there are no billing API calls in the request path; a chaos test shows correct behavior with the provider down. *Prevents:* outages and rate-limit errors from per-request billing lookups.
- **BIL-010** [MVP] [HG-2] Enforce entitlements on the server. The UI only reflects them (plan-gated states →
  [`uiux.md`](uiux.md)).
  - *Why:* a hidden button is not a paywall. *Verify:* the API rejects calls to a non-entitled feature with a clear problem type. *Prevents:* paid features reachable by calling the API directly.
- **BIL-011** [Growth] Enforce real-time quotas through a separate counter path with per-tenant limits. Never gate on
  billing aggregation.
  - *Why:* billing aggregation is delayed and eventually consistent. *Verify:* the quota store is independent of the invoice pipeline. *Prevents:* overruns while waiting for the billing sync, or false lockouts.
- **BIL-012** [Growth] Use one entitlement engine for both self-serve and sales-led contracts, with contract terms
  expressed as overrides.
  - *Why:* product-led to sales-led motion without a second system. *Verify:* an enterprise contract is represented entirely in catalog plus overrides. *Prevents:* a parallel "enterprise flag" system.

### 4.11 Metering and the usage ledger
- **BIL-013** [MVP] Emit usage events at the source, when the billable action happens, with a deterministic `event_id`:
  `{event_id, tenant_id, meter, quantity, ts, dimensions, source}`.
  - *Why:* idempotent, attributable usage is the basis of any defensible invoice. *Verify:* each billable action emits exactly one event; IDs are derived from the action, not random per attempt. *Prevents:* counting rows at invoice time; double-billing on retries.
- **BIL-014** [MVP] Record the usage event durably in the same transaction as the action (via the outbox → see
  [`backend.md`](backend.md)), and dedupe on `event_id` downstream.
  - *Why:* a dual write loses or duplicates usage. *Verify:* the ledger has a unique `event_id`; a replay test is a no-op. *Prevents:* revenue leakage and over-billing.
- **BIL-015** [Growth] Aggregate by tenant, meter, period and dimensions, with a watermark for late events, and align
  it with the provider's invoice grace period.
  - *Why:* events arrive late. Providers reject events outside their window (Stripe meters accept events up to 35 days back, as of 2026-12). *Verify:* late-event tests land in the right period or an explicit adjustment. *Prevents:* silently dropped usage.
- **BIL-016** [Growth] Reconcile the ledger against the provider daily, and alert on discrepancies. Customer-visible
  usage must equal invoiced usage **exactly**.
  - *Why:* enterprise buyers check dashboards against invoices. *Verify:* a reconciliation job with a zero-diff SLO; the usage page and the invoice use the same aggregates. *Prevents:* "the dashboard says 9,800, the invoice says 10,400".

### 4.12 Billing integration
- **BIL-017** [MVP] The billing provider owns prices, invoices and payments. Your catalog IDs map to provider IDs
  through one adapter.
  - *Why:* CORE-04. Within 2025–26 the metering vendors Metronome, Orb, m3ter and OpenMeter were all acquired (§8). *Verify:* provider SDK calls appear only inside the billing adapter. *Prevents:* a vendor change rippling through the codebase.
- **BIL-018** [MVP] Verify every billing webhook's signature on the raw body, dedupe on the event ID, re-fetch the
  object from the provider, and never assume ordering.
  - *Why:* webhooks are retried, reordered and spoofable. *Verify:* the handler test covers duplicate, out-of-order and bad-signature cases. *Prevents:* entitlements flipped by stale or forged events.
- **BIL-019** [MVP] Store money as integer minor units (or fixed-point decimal) together with an ISO currency code.
  Never as floats.
  - *Why:* float rounding produces invoice cents that don't reconcile. *Verify:* no float/double/`REAL` columns or `parseFloat` on amounts. *Prevents:* off-by-a-cent disputes and failed reconciliation.
- **BIL-020** [MVP] Let the provider do proration, tax and invoice arithmetic. Don't hand-roll proration.
  - *Why:* proration edge cases (mid-cycle upgrades, downgrades, credits) are where hand-rolled billing breaks. *Verify:* no custom proration code; plan changes go through provider APIs. *Prevents:* incorrect invoices at plan change.
- **BIL-021** [MVP] Dunning: smart retries → a grace period with notices to billing contacts → read-only access. Never
  delete data because a payment failed.
  - *Why:* failed payments are mostly involuntary (expired cards); deletion is irreversible. *Verify:* the `payment_failed` handler only changes status (TEN-023). *Prevents:* data loss and churn from card expiry.
- **BIL-022** [Growth] Record the MoR vs direct decision (§3.8) in an ADR, and revisit it at the first enterprise
  invoicing requirement.
  - *Why:* the cost of the switch grows with every customer. *Verify:* the ADR exists with its revisit trigger. *Prevents:* discovering mid-deal that the MoR can't issue the invoice the buyer needs.

### 4.13 Enterprise contracts and invoicing
*Confirm with your accountant / tax advisor before relying on this.*
- **BIL-023** [Enterprise] Model contracts explicitly, and have the system enforce them (commit drawdown, ramps). Fields:
  term, commit amount, ramp schedule, prepaid drawdown balance, true-up rules, PO number, payment terms, billing
  entity, currency.
  - *Why:* contract terms that exist only in a PDF are not enforced and not invoiced correctly. *Verify:* every signed enterprise contract maps to a contract record; drawdown balances reconcile. *Prevents:* missed true-ups and over-consumption beyond commit.
- **BIL-024** [Enterprise] Invoices support PO numbers, net-30/60 terms, ACH/wire, multi-currency, multiple selling
  entities and tax-exemption certificates.
  - *Why:* enterprise accounts-payable teams reject invoices without POs. *Verify:* an invoice-preview test covers each field. *Prevents:* payment delays and failed procurement.
- **BIL-025** [Growth] Automate seat true-ups from membership counts (SCIM-provisioned where present).
  - *Why:* manual seat counting under-bills. *Verify:* a scheduled true-up job produces auditable line items. *Prevents:* revenue leakage on seat growth.

### 4.14 Tax and e-invoicing
*Confirm with your accountant / tax advisor before relying on this.*
- **BIL-026** [MVP] From the first cross-border sale, calculate tax with a tax engine (Stripe Tax, Avalara, Anrok) or
  use an MoR. Capture tax IDs/VAT numbers and billing addresses.
  - *Why:* VAT and sales-tax registration obligations start at the first sale in some jurisdictions. *Verify:* checkout and invoice flows collect tax IDs; tax lines come from the engine. *Prevents:* unremitted tax liabilities discovered in due diligence.
- **BIL-027** [Growth] Before selling into a country, check its e-invoicing mandate, and make sure the billing stack can
  issue structured invoices in the required format.
  - *Why:* mandates are rolling out (as of 2026-12): Belgium Jan 2026; Poland KSeF Feb/Apr 2026; France Sept 2026 (all businesses must receive, large and mid-size must issue); Germany issuing 2027/2028; ViDA (intra-EU B2B) 1 Jul 2030. *Verify:* a mandate check per selling country in the pricing doc; a test invoice in the required format. *Prevents:* invoices legally rejected in-country.

### 4.15 Revenue recognition (ASC 606 / IFRS 15)
*Confirm with your accountant / tax advisor before relying on this.*

**Guidance** (ASC 606 and IFRS 15 are broadly converged). The five steps are: identify the contract → identify the
performance obligations → determine the transaction price → allocate it → recognize revenue as each obligation is
satisfied. Typical SaaS treatment:
- **Subscription access:** recognized ratably over the service period.
- **Usage:** recognized as consumed.
- **Setup or onboarding fees:** often not distinct from the subscription, so recognized over the period rather than
  upfront. Assess this per contract.
- **Prepaid credits:** a **contract liability** until consumed. **Breakage** (credits expected never to be used) is
  recognized in proportion to usage when it can be estimated (the ASC breakage guidance is around 606-10-55-46..49;
  paragraph numbers [unverified]).
- **Outcome-based fees:** **variable consideration**, included only to the extent a significant reversal is not
  probable (the constraint). Deloitte DART covers agentic-AI pricing.
- **Commits with drawdown, ramps and true-ups:** these change the transaction price and its allocation. Model them so
  finance can see the schedule.

- **BIL-028** [Growth] The data model supports revenue recognition: contracts, performance obligations, line provenance
  (which seats, usage or commit produced each invoice line), credit balances and movements, and deferred-revenue
  reporting.
  - *Why:* finance cannot reconstruct revenue schedules from invoice PDFs. *Verify:* finance can produce deferred revenue and the credit liability from system data without spreadsheets. *Prevents:* restatements and failed audits.
- **BIL-029** [Growth] Record prepaid credits as a liability until consumed, and agree a breakage policy with finance
  before launching credits.
  - *Why:* credits are cash received for service not yet delivered. *Verify:* the credit ledger has issue, consume and expire events, and the policy is documented. *Prevents:* booking prepaid credits as immediate revenue.
- **BIL-030** [Enterprise] Treat outcome-based fees as variable consideration, and document the constraint estimate
  with finance.
  - *Why:* outcome counts can be disputed or reversed. *Verify:* a finance memo per outcome-priced product. *Prevents:* revenue recognized and then reversed.

## 5. If the product has AI features
- **TEN-038** [MVP] [HG-1] Partition vector stores, RAG indexes, embeddings, prompt and response logs, and LLM caches by
  tenant (a namespace or index per tenant, or an enforced server-side filter), and include them in offboarding.
  - *Why:* AWS prescriptive guidance on agentic multi-tenancy; a shared vector index is a cross-tenant retrieval path. *Verify:* a cross-tenant retrieval test; the offboarding runbook lists the AI stores. *Prevents:* RAG answers built from another tenant's documents.
- **TEN-039** [MVP] Never train or fine-tune on customer data unless the tenant has opted in. Store the opt-in as a
  tenant setting/entitlement, off by default (CORE-09).
  - *Why:* this is the first AI question in buyer questionnaires (SIG 2026, CSA AI-CAIQ). *Verify:* the training-data pipeline filters on the opt-in flag. *Prevents:* opt-out-by-default training carve-outs.
- **BIL-031** [MVP] Meter AI usage into the usage ledger as credits per action or token class, with `model`,
  `input_tokens` and `output_tokens` as dimensions.
  - *Why:* AI cost scales per action, not per seat. *Verify:* every model call path emits a usage event. *Prevents:* unpriced AI features that destroy margin.
- **BIL-032** [Growth] Attribute model and API cost per tenant (FOCUS 1.5 adds AI token billing, as of 2026-12), and
  track gross margin per plan; review pricing when margin falls below target. Cost measurement →
  [`devops-sre-orr.md`](devops-sre-orr.md).
  - *Why:* credit prices must stay above per-tenant inference cost. *Verify:* a margin-per-plan report exists and is reviewed on a schedule. *Prevents:* heavy users being served at a loss without anyone noticing.
- **BIL-033** [MVP] Cap agentic usage: per-run and per-period credit limits, a hard stop with an admin alert, and agent
  runs attributed to the agent principal.
  - *Why:* agent loops can consume unbounded credits. *Verify:* a runaway-loop test hits the cap. *Prevents:* surprise bills caused by an agent.
- **BIL-034** [MVP] Grant included credits the way the money is charged: a seat added mid-period gets credits prorated to the remaining period (or the pool tracks the period's seat high-water mark), and removing then re-adding a seat in the same period never grants twice. Grants are idempotent per (tenant, period, seat change).
  - *Why:* the provider prorates the seat fee but your ledger grants the credits, so the two drift unless the rule is explicit. Add-remove cycles become free AI usage. *Verify:* a test adds and removes a seat three times in one period; the total granted equals the high-water-mark entitlement and the invoice. *Prevents:* credit farming through seat churn.

## 6. Slop detector (Audit mode signals)

| Signal (grep pattern / file / config) | Suggests | Rule | Confirm by |
|---|---|---|---|
| `tenant_?[iI]d` read from `req.body`, `req.query`, `params`, `searchParams`, `x-tenant` header | Tenant taken from user input | TEN-001 | Trace to the data query; check for a membership check |
| `user.tenantId` / `tenant_id` column on `users` | Single-tenant users | TEN-005 | Schema review |
| `SET app.` without `LOCAL`; `set_config(…, false)`; no `BEGIN` around it | Context leak under pooling | TEN-003 | Check the pooler mode and transaction wrapping |
| `ENABLE ROW LEVEL SECURITY` without `FORCE ROW LEVEL SECURITY` | RLS bypassed by the owner | TEN-008 | Compare the DSN user with the table owner |
| DSN user `postgres`, an owner role, or `BYPASSRLS` in role DDL | RLS disabled in practice | TEN-009 | `\du`, migration roles |
| `coalesce(current_setting('app.tenant_id'` | Fail-open default | TEN-010 | Read the policy |
| `UNIQUE (email)`, `@unique` on email/slug without tenant | Covert channel | TEN-011 | Check whether it is deliberately global |
| `CREATE VIEW` without `security_invoker` | View bypasses RLS | TEN-012 | `pg_class.reloptions` |
| No test referencing two tenants / no isolation suite | Untested HG-1 | TEN-014 | List test files |
| Cache keys without a tenant prefix (`` `user:${id}` ``) | Cross-tenant cache hits | TEN-016 | Read the cache wrapper |
| Object keys like `uploads/${filename}` | Flat namespace | TEN-017 | Bucket policy, key builder |
| Vector `query(`/`search(` without a namespace or tenant filter | Cross-tenant retrieval | TEN-018, TEN-038 | Read the query builder |
| `plan === 'pro'`, `plan == "enterprise"`, `isPro`, `tier >=` in feature code | Hard-coded plan gating | BIL-007 | Locate the entitlement source |
| Billing SDK calls (`subscriptions.retrieve`) in middleware or a request handler | Billing on the request path | BIL-009 | Check the call path |
| `count(*)` / row counting in invoice or billing jobs | Metering at invoice time | BIL-013 | Read the job |
| Usage event without an ID, or with `uuid()`/`Math.random()` per attempt | Non-idempotent usage | BIL-013/014 | Check the retry path |
| `float`, `double`, `REAL`, `parseFloat` on amounts or prices | Float money | BIL-019 | Schema and types |
| Webhook verified on `JSON.stringify(req.body)`, or not verified at all | Spoofable or broken webhooks | BIL-018 | Read the handler |
| `delete`/`destroy` in a `payment_failed` or cancellation handler | Data loss on dunning | BIL-021, TEN-023 | Read the handler |
| Custom `prorat*` functions | Hand-rolled proration | BIL-020 | Compare with provider usage |
| A loop over every tenant schema in migrations | Schema-per-tenant at scale | §3.1 | Tenant count vs migration time |

A hit is a lead only. Confirm it by reading the code before reporting.

## 7. Artifacts

| Artifact | Tier | Template | Acceptance criteria |
|---|---|---|---|
| Tenancy decision record | MVP | [`tenancy-decision`](../templates/tenancy-decision.md) | Per tier: compute, DB, storage, keys, region, cell; global uniqueness exceptions listed; isolation tests named |
| Tenant registry schema | MVP | — | All TEN-020 fields; the router reads only from it |
| Tenant lifecycle state machine | MVP | — | Mermaid diagram matching the code's allowed transitions; each transition audited |
| Cross-tenant isolation suite | MVP | — | Covers every endpoint and job type; runs on every PR; fails the build |
| Offboarding/deletion runbook | MVP (doc) / Growth (automated) | — | Lists every store; Growth: workflow issues a deletion certificate |
| Data Act switching runbook + contract clause | MVP when EU pack on | — | Covers notice, transition, retrieval window, deletion, charges |
| Per-tier quota and rate-limit table | Growth | — | Values stored as entitlements; load-tested |
| Pricing & packaging doc + entitlement matrix | MVP | [`pricing-entitlements`](../templates/pricing-entitlements.md) | Value-metric scoring; plan × feature × limit as data; SSO in every paid plan |
| Usage event schema + reconciliation job | Growth | — | Unique `event_id`; zero-diff reconciliation; late-event handling |
| Billing webhook map | MVP | — | Each handled event: signature check, dedupe, re-fetch, resulting state change |
| Dunning policy | MVP | — | Retry schedule, grace length, read-only behavior, no deletion |
| Contract terms → system config map | Enterprise | — | Each contract field is enforced by the system |
| Revenue recognition mapping | Growth | — | Agreed with finance; credits, breakage and variable-consideration policies |

## 8. Dated facts
- Postgres RLS: superusers and `BYPASSRLS` roles bypass it; owners bypass it unless `FORCE`; deny-all when enabled
  with no policy; unique/PK/FK checks bypass RLS (as of 2026-12) — PostgreSQL docs.
- `security_invoker` views exist from PostgreSQL 15. PG18 (2025-09) added native `uuidv7()`. PG19 released 2026-11 —
  PostgreSQL release notes.
- `(SELECT current_setting(…))` as an RLS optimization — [unverified], measure before relying on it.
- EU Data Act Chapter VI has applied to SaaS since 2025-09-12. Switching charges are allowed only at cost until
  2027-01-12, then banned. Figures: ≤2-month notice, 30-day transition (≤7 months), ≥30-day retrieval (as of 2026-07)
  — DLA Piper summary; article numbering [unverified]. The Digital Omnibus exemptions are a proposal only.
- Pricing mix: seat-only 21% → 15%, hybrid 27% → 41% (as of 2025) — Poyar, *State of B2B Monetization*,
  vendor-sourced. Credit models +126% in 2025 — PricingSaaS, vendor-sourced. 78% of IT leaders hit unexpected
  AI/consumption charges (as of 2026) — Zylo, vendor-sourced.
- Billing and metering vendor changes of hands (as of 2026-12):
  - Stripe acquired Metronome (closed 2026-01-14).
  - Adyen acquired Orb (closed 2026-07-01).
  - Salesforce acquired m3ter (closed 2026-07-01).
  - Kong acquired OpenMeter (2025-09-03).
  - Stigg acquired Received.ai (2026-08).
  - Lago is still independent (AGPLv3).
- Stripe Meters (as of 2026-12): dedupe by `identifier`; timestamps within the past 35 days and ≤5 min in the future;
  v1 at 1,000 calls/s per account; v2 streams at 10k req/s × 100 events. Stripe recommends persisting entitlements
  locally. "Entitlements are boolean-only" is a third-party claim [unverified].
- Stripe Managed Payments (MoR): generally available for digital goods via Checkout and Payment Links (as of 2026-04);
  invoicing in private preview.
- E-invoicing mandates (as of 2026-12): BE Jan 2026; PL KSeF Feb/Apr 2026; FR Sept 2026; DE issuing 2027/2028; ViDA
  2030-07-01.
- FOCUS 1.5 (2026-12-03) adds AI token and model-API billing columns — FinOps Foundation.
- ASC 606 breakage paragraph numbers (606-10-55-46..49) — from general knowledge [unverified].

## 9. Sources
- https://docs.aws.amazon.com/wellarchitected/latest/saas-lens/tenant-isolation.html — silo/pool/bridge, tenant context, tiered throttling
- https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/cell-placement.html — cell routing and placement
- https://learn.microsoft.com/azure/architecture/guide/multitenant/considerations/tenancy-models — the tenancy continuum
- https://learn.microsoft.com/azure/architecture/patterns/deployment-stamp — stamps and version control for dedicated tenants
- https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/checklist — multitenant checklist (2026-11)
- https://www.postgresql.org/docs/current/ddl-rowsecurity.html — authoritative RLS bypass and covert-channel rules
- https://www.dlapiper.com/en/insights/publications/law-in-tech/2026/cloud-exit-under-the-eu-data-act — Data Act switching mechanics
- https://docs.stripe.com/billing/subscriptions/usage-based/recording-usage-api — meter limits and dedupe
- https://docs.stripe.com/billing/entitlements — entitlements and local persistence
- https://stripe.com/newsroom/news/stripe-completes-metronome-acquisition — vendor consolidation
- https://www.adyen.com/en_GB/knowledge-hub/why-adyen-acquired-orb — vendor consolidation
- https://salesforce.com/news/stories/salesforce-signs-definitive-agreement-to-acquire-m3ter/ — vendor consolidation
- https://konghq.com/blog/news/kong-acquires-openmeter — vendor consolidation
- https://dart.deloitte.com/USDART/home/publications/deloitte/industry/technology/accounting-outcome-based-pricing-agentic-ai — revenue recognition for outcome/AI pricing
- https://www.finops.org/insights/introducing-focus-1-5/ — AI token cost attribution
- https://www.edpb.europa.eu/system/files/2026-02/edpb_cef-report_2025_right-to-erasure_en.pdf — erasure failures (backups, derived stores)
