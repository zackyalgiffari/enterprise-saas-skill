# Decisions & provenance — enterprise-saas skill

This file records *why* the skill says what it says. Every default in the skill traces to a decision below, made in a
structured interview with the author on 2026-12-18 after five parallel research passes (principles/lifecycle/UX,
frontend/IAM, backend/tenancy/billing, resilience/data/DevOps/SRE, skill packaging). Change a default here first,
then update the module that encodes it.

User deviations from recommendations (encode exactly): 0.8 language = adapt to requirements · 0.9 cloud-agnostic ·
4.1 rendering = matrix decides · 4S.1 SSO in every paid tier (no SSO tax) · 4S.9 Critical 24h / High 72h ·
6.7 full finance guidance (with advisor guard).

## Decisions log

### Round 0 — Skill identity
| # | Decision | Choice |
|---|---|---|
| 0.1 | Tech stance | **Golden path + escapes** at the *pattern* level (e.g. Postgres, BFF session, OpenAPI-first, outbox, OTel, OpenTofu), each with explicit "deviate when…" triggers; language/framework/cloud chosen per project (0.8, 0.9, 4.1) |
| 0.2 | Modes | **Design · Build · Audit · Review/teach** (all four) |
| 0.3 | Self-grill | **Grill, skippable**: short discovery interview before design; "skip" → proceed with explicit written assumptions |
| 0.4 | Maturity | **Tiers**: every rule tagged `[MVP]` / `[Growth]` / `[Enterprise]`; skill detects stage, shows required-now vs next |
| 0.5 | Packaging | **Both**: portable Agent-Skills-format core skill + thin Claude Code plugin wrapper for `/enterprise-saas:<module>` |
| 0.6 | Modules | Core (always loaded) = Principles + Lifecycle. 7 callable modules: `uiux` · `frontend` · `security` · `backend` · `tenancy-billing` · `resilience-data` · `devops-sre-orr` |
| 0.7 | Name | `enterprise-saas` |
| 0.8 | Language/runtime | **Adapt to requirements** — no default language. Skill ships a stack-selection matrix (team skills, workload shape, AI/ML needs, compliance, hiring, ecosystem) → recommendation + ADR |
| 0.9 | Cloud | **Cloud-agnostic** — examples name equivalents across AWS/GCP/Azure; IaC examples in OpenTofu/Terraform |
| 0.10 | Artifacts | **Repo docs folder** in the target repo (`docs/architecture/…`), versioned and re-read on later runs |
| 0.11 | Testing the skill | **With-skill vs baseline evals** (skill-creator loop), 6 prompts (F.1), user reviews side by side |

### §1 — Core End-to-End Principles
| # | Decision | Choice |
|---|---|---|
| 1.1 | Hard gates (never deferrable, every tier incl. MVP) | **All four**: (a) tenant isolation — one tenant-context contract token→API→DB→cache→queue→storage→logs + cross-tenant leak tests in CI; (b) server-side authz, deny-by-default, fail-closed, no tokens in browser storage; (c) automated backups + PITR + ≥1 successful restore drill with stated RPO/RTO; (d) append-only audit events from day 1 |
| 1.2 | Everything else | Deferrable **only** into a deferred-risk register (owner, trigger, tier due) |
| 1.3 | Tie-breaker | **Stage-dependent**: hard gates never traded; above them MVP→speed/reversibility, Growth→operability, Enterprise→trust/availability; every trade-off recorded as ADR |
| 1.4 | AI | **Cross-cutting**: each module has an "If the product has AI features" subsection |
| 1.5 | Compliance mappings | **All**: SOC 2 + GDPR baseline (always) · ISO 27001/27701 · EU pack (Data Act, AI Act, NIS2, CRA, EAA) · sector packs (HIPAA, PCI DSS, FedRAMP/StateRAMP) switched on by discovery answers |
| 1.6 | Build vs buy | **Buy commodity, own the model**: own user/org/membership IDs (`(iss,sub)` as external ref), entitlement catalog, usage ledger, audit store behind thin interfaces → vendor exit = migration not rewrite |
| 1.7 | Complexity | **Earned complexity**: modular monolith, managed containers, single-region multi-AZ, Postgres outbox — but evolution-ready (tenant→region/cell map, UUIDv7, idempotency). Escalate only on a documented trigger (each module lists its triggers) |
| 1.8 | Fact freshness | **Date-stamp + re-verify**: volatile facts tagged `as of YYYY-MM`; re-check via Context7/web before asserting, else flag "unverified since <date>". Principles stay timeless |

### §2 — End-to-End Lifecycle Workflow
| # | Decision | Choice |
|---|---|---|
| 2.1 | Phase model | **7 phases with artifact exit gates**, loop-back allowed: 0 Discovery → 1 Architecture → 2 Build (walking skeleton already carrying tenant ctx, authz, audit, telemetry) → 3 Hardening → 4 Launch (ORR) → 5 Operate → 6 Scale |
| 2.2 | Discovery depth | **Adaptive**: 5–7 core questions always (stage, buyer/deal size, regions/residency, regulated data, scale points, team size/skills, deadline) + module deep-dives only for invoked modules; answers persisted to `docs/architecture/context.md` and reused |
| 2.3 | Audit scoring | **Tier attained + severity** per module; findings Critical/High/Medium/Low with evidence (`file:line`), violated rule, fix; ends with sequenced roadmap to next tier |
| 2.4 | Build-mode gate | **Block hard-gate violations** (propose compliant version); tier items → implement + warn + add to deferred-risk register |

### §3 — UI/UX & Enterprise Product Design (module `uiux`)
| # | Decision | Choice |
|---|---|---|
| 3.1 | Org model | **Org + workspace, M:N memberships** (role + pending/active/inactive on membership); org = billing & security boundary; reserve room for "enterprise above orgs" |
| 3.2 | Org context | **Path slug `/o/{slug}`**, membership checked server-side per request; subdomains only for white-label/custom domains |
| 3.3 | Design system | **Headless accessible primitives + own DTCG tokens + own component layer** (no vendor-DS coupling) |
| 3.4 | i18n | **i18n-ready day 1** (ICU/MessageFormat strings, `Intl`, per-user TZ, CSS logical props); RTL + translations on market trigger |
| 3.5 | Accessibility | MVP: WCAG 2.2 AA core flows + axe in CI + keyboard pass → Growth: full manual audit + ACR (VPAT 2.5Rev INT) → Enterprise: yearly/major-release re-audit + 508 / EN 301 549 editions |
| 3.6 | White-label | Tokens + resolver modifiers day 1 → Growth: per-org logo/colors → Enterprise: custom domain, branded login, email templates |
| 3.7 | Support access | **Separate staff console** (staff SSO + MFA + IP restriction); "view as" needs customer consent or JIT approval, time-boxed, user-visible banner, customer-visible audit entry |
| 3.8 | UX deliverables | Always: IA map (personal/org/admin scopes), per-screen state inventory, permission-UX matrix, Mermaid flows. On request: Figma (via Figma MCP) or coded prototype (via frontend-design skill) |

Adopted from research (not asked): permission UX = hide what a user can never reach, disable + explain what they could
get (role or plan), never treat hiding as security, render permissions server-side to avoid flicker · per-screen states:
empty, first-run, loading, partial, error (with correlation id), no-permission, plan-gated, read-only, suspended ·
enterprise tables: server-side sort/filter/paginate, saved views, column config, bulk actions with confirm/undo, export,
keyboard operable · SSO onboarding: email-first home-realm discovery, DNS domain verification, self-serve admin portal,
test-before-enforce, break-glass owner · AI UX: AI label, explainability, accept/edit/reject, admin toggle.

### §4 — Frontend Architecture (module `frontend`)
| # | Decision | Choice |
|---|---|---|
| 4.1 | Rendering pattern | **Matrix decides per project** (SEO need, interactivity, team skills, patch capacity). Invariants regardless of choice: hard gate 1.1(b) (BFF/`HttpOnly` session, no tokens in browser storage); if a server-components/actions framework is chosen → authz inside every action, DTOs only (no raw rows to client), `server-only`, framework LTS line + patch SLA |
| 4.2 | Clients | **Web + API-first**: every UI capability exists in the public API first (mobile, CLI, integrations, agents possible); native mobile/desktop = short guidance section (MDM/AppConfig, secure storage, offline) |
| 4.3 | FE tests required at MVP | **All four**: unit + component · E2E critical paths incl. cross-tenant negative tests · automated a11y (axe) · visual regression on DS components + key screens |
| 4.4 | Perf budgets | **Tiered**: MVP budgets defined + RUM on → Growth bundle budget blocks CI → Enterprise per-route CWV SLOs + alerting + regression gates |

Adopted from research (not asked): server-state cache keys include tenant id, purged on org switch/logout · OpenAPI-
generated typed client + runtime validation · no micro-frontends without the multi-team trigger · feature flags
evaluated server-side (OpenFeature), never used as authz · CSP strict nonce/hash + `strict-dynamic`, Report-Only
from day 1 · Trusted Types (Baseline 2026) · SRI on third-party scripts · no secrets in public env vars.

### §4S — Security / IAM (module `security`)
| # | Decision | Choice |
|---|---|---|
| 4S.1 | SSO packaging | **SSO (SAML + OIDC) in every paid tier — no SSO tax.** Enterprise differentiates on SCIM, audit SIEM streaming, custom roles, IP allowlists, CMEK, support/SLA *(user deviated from recommendation)* |
| 4S.2 | AuthZ model | **Tenant-scoped RBAC** (`resource:action`, 3–5 built-in roles) behind an **AuthZEN-shaped `check(subject, action, resource, context)`**; custom roles at Enterprise; ReBAC (OpenFGA/SpiceDB) on sharing/hierarchy trigger; Cedar/OPA on attribute-heavy trigger |
| 4S.3 | Sessions | **Opaque, revocable server sessions** (`HttpOnly` cookie); org-configurable idle/absolute timeouts per NIST 800-63B-4 AAL2 (≤1h idle, 24h reauth); step-up for sensitive actions; revoke-all; JWT only short service-to-service |
| 4S.4 | ASVS 5.0 target | MVP **L1** → Growth **L2** → Enterprise **L2 + buyer/regulator-required L3 items** |
| 4S.5 | Supply chain | MVP: frozen lockfile installs, release-age cooldown, install-script allowlist, SHA-pinned CI actions + least-privilege tokens, OIDC to cloud, secret scanning + push protection, SCA → Growth: SBOM per release + signed artifacts (SLSA L2) → Enterprise: SLSA L3 + deploy-time verification |
| 4S.6 | Threat modeling | **Per new data flow / trust boundary**: ~30-min STRIDE template, + LINDDUN for personal data; full review at Architecture and pre-GA |
| 4S.7 | Keys | MVP platform-managed at rest + key hierarchy designed (tenant key-id reserved) → Growth per-tenant DEKs for object storage + classified fields (crypto-shred) → Enterprise CMEK/BYOK on bridge/silo placement |
| 4S.8 | Agent/MCP access | Day 1: scopes ↔ permissions, `agent` principal type, on-behalf-of in audit, org kill switch → Growth: MCP server per spec 2026-07-28 (RFC 9728/8707, audience-bound, no passthrough), human approval for destructive tools |

| 4S.9 | Vuln mgmt | MVP: `security.txt` + VDP + fix SLA **Critical 24h / High 72h** / Medium 30d / Low 90d *(user chose tighter SLAs)* → Growth: third-party pentest before first enterprise deal, then yearly → Enterprise: bug bounty + per-major-release pentest. Skill notes the tight SLAs presume on-call + patch automation |
| 4S.10 | SOC 2 timing | MVP: run the controls (overlap hard gates) + public security page → Growth: compliance automation, Type I if a deal needs it, Type II window opened ≥6 months before the first deal that needs it, trust center (report, subprocessors, DPA) → Enterprise: yearly Type II, ISO 27001 if the market needs it, pre-filled SIG Lite / CAIQ (+ AI-CAIQ) |

Adopted from research (not asked): identity keyed on `(iss, sub)`, never email; no auto-link on unverified email ·
SSO rollout = DNS domain verification → JIT → per-org "SSO required" + break-glass owner; SCIM deprovision revokes
sessions + API keys · API keys owned by org/service account, prefixed + checksummed, hashed, scoped, expiring,
last-used, overlapping rotation · authz fails closed (OWASP A10:2025) · audit events tiered: MVP append-only store →
Growth viewer + CSV/API export → Enterprise SIEM streaming + tamper-evidence + configurable retention · IP allowlist
applies to UI, API and API keys · secrets in cloud secret manager + workload identity.

### §5 — Backend Architecture (module `backend`)
| # | Decision | Choice |
|---|---|---|
| 5.1 | Topology | Modular monolith with tool-enforced module boundaries + table ownership per module (from 1.7); extraction triggers: independent scaling, blast-radius/compliance boundary, multiple teams |
| 5.2 | Control plane | **Separately owned module from day 1** (tenant registry: id, tier, region, cell, status; provisioning; entitlements; metering; billing integration) with own tables + API; extract to a service when silo tier or multi-region arrives |
| 5.3 | Public API | **REST + OpenAPI design-first** (author 3.1 → 3.2 when tooling ready), Spectral lint + breaking-change diff gate in CI, RFC 9457 errors, opaque cursor pagination, Idempotency-Key, URL major + additive evolution + Deprecation (RFC 9745)/Sunset; date-pinned versions when many integrators; GraphQL/gRPC internal or complex first-party UI only |
| 5.4 | Datastore | **PostgreSQL default** (RLS, FTS/pg_trgm, jsonb, outbox + jobs in the same DB); other stores only on documented trigger |
| 5.5 | Async | **Transactional outbox + `SKIP LOCKED` job table + idempotent consumers**; durable execution for lifecycle workflows (provisioning, offboarding, billing runs); broker (SQS/Pub/Sub/Kafka) on throughput/fan-out trigger; never dual-write |

Adopted from research (not asked): UUIDv7 internal + prefixed public IDs (never sequential) · request id on every
response · Standard Webhooks (signed raw bytes, `webhook-id` dedupe, backoff+jitter ~3 days, SSRF-safe egress proxy,
delivery log + redelivery) at Growth · RateLimit headers per current IETF draft + `429`/`Retry-After` · expand/contract
migrations with `lock_timeout`, `CONCURRENTLY`, `NOT VALID`, batched backfills · tenant-prefixed object keys + short-TTL
presigned URLs + malware scan · cache-aside with tenant-scoped keys, outbox-driven invalidation · search in-Postgres
first, engine via CDC later with tenant filter in index · generated SDKs + MCP surface from OpenAPI at Growth/Enterprise ·
integration tests against real Postgres; auto-generated cross-tenant authz tests per endpoint.

### §6 — Multi-Tenancy & Monetization (module `tenancy-billing`)
| # | Decision | Choice |
|---|---|---|
| 6.1 | Isolation model | **Pool + tier placement**: pooled default; bridge (dedicated DB/schema) for Enterprise; silo (stamp/cell) for regulated/very large; placement is a control-plane attribute → moving a tenant is an operation |
| 6.2 | Enforcement | **Scoped data-access layer + Postgres RLS backstop** (`FORCE RLS`, non-owner app role without `BYPASSRLS`, `SET LOCAL`/`set_config(...,true)` per txn) + CI cross-tenant read attempts |
| 6.3 | Deployment options | Multi-tenant default + **dedicated SKU at Enterprise** from the same IaC modules with a cap on live versions; **BYOC/self-host only on documented trigger** |
| 6.4 | Pricing guidance | **Value-metric exercise → hybrid default** (platform fee/seats + included usage/credit pool + overage; Enterprise annual commits); spend caps + alerts mandatory whenever usage is billed |
| 6.5 | Entitlements | **Own entitlement module** in control plane: plan → features → limits as data + per-tenant overrides/add-ons/trials; synced from billing webhooks, cached locally; single `entitled(tenant, feature)` API; billing provider owns prices/invoices |
| 6.6 | MoR vs direct | **Matrix**: MoR when a small team sells self-serve globally → direct billing + tax engine once enterprise invoicing (POs, net terms, wire/ACH, e-invoicing) matters; ledger + catalog stay owned |
| 6.7 | Finance depth | **Full finance guidance** (user chose it over the recommendation): ASC 606/IFRS 15 treatment (credits as contract liability, breakage, variable consideration for outcome pricing), tax engines/MoR, e-invoicing mandates, dunning, enterprise contract shapes. Implementation guard: every finance/tax section carries "confirm with your accountant/tax advisor" plus dated facts under the 1.8 re-verify policy |

Adopted from research (not asked): tenant context only from verified token/API key → request context → `SET LOCAL`;
org switch only after membership check · unique constraints scoped `(tenant_id, …)` unless deliberately global ·
`security_invoker` views · tenant-aware cache keys, queue payloads (workers re-establish ctx), object prefixes, search
filters, vector namespaces · `tenant_id` on logs/traces, metrics only bounded labels · region/cell as tenant attribute
from day 1 (global control plane, regional data planes) · noisy neighbor: per-tenant rate limits (MVP), fair-queued jobs
+ per-tenant quotas + `statement_timeout` (Growth) · onboarding/offboarding as durable workflows; offboarding = grace →
export → soft delete → hard delete/crypto-shred across DB, search, object store, analytics, subprocessors, backups →
deletion certificate · usage ledger: `event_id, tenant_id, meter, quantity, ts, dimensions, source`, dedupe, watermark
for late events, reconciliation vs provider, real-time quota path separate from billing aggregation · money in integer
minor units / decimal, never float · dunning: smart retries → grace → read-only, never delete on payment failure ·
billing webhooks verified, re-fetch object (no ordering assumption) · versioned price books + grandfathered cohorts ·
EU Data Act switching support required from the first EU customer whenever the EU pack is on.

### §7 — Resilience & Data Engineering (module `resilience-data`)
| # | Decision | Choice |
|---|---|---|
| 7.1 | SLA ladder | MVP internal **99.9% SLO**, single region multi-AZ, no contractual SLA → Growth **99.9% SLA** + credits → Enterprise **99.95% SLA**; 99.99% only behind the multi-region trigger (warm standby + rehearsed failover). SLA always looser than SLO |
| 7.2 | Restore/DR proof | MVP **monthly automated restore test** with measured RPO/RTO logged → Growth single-tenant restore + immutable cross-account vault → Enterprise **quarterly DR game day** + yearly region-loss exercise |
| 7.3 | Erasure | **Hard delete across every store + backup age-out (≤35 days, documented) + deletion ledger re-applied after any restore**; crypto-shred added at Growth with per-tenant keys |
| 7.4 | Analytics | MVP reports from **read replica** with statement timeouts (never primary) → **CDC/outbox to OLAP** (ClickHouse-style) or warehouse with proven tenant isolation → Iceberg when engine portability/data sharing matters |

Adopted from research (not asked): ORR resilience rules — explicit timeouts everywhere; sync deps retry once then
fail; async = capped exponential backoff + jitter + retry budget (~10%); circuit breakers only with a defined fallback;
shallow vs deep health checks; static stability (N+1 per AZ, no control-plane calls needed during AZ loss) · fail-open
vs fail-closed decided **per dependency** (authN/Z closed; quotas/recs/analytics degrade) · residency = per-jurisdiction
stamps, not failover · cells: cell-ready mapping day 1, cells added on blast-radius trigger · load tests with tenant
mixes (few huge / many tiny / single-tenant surge), pre-GA then quarterly · data classification (Public / Internal /
Confidential / Restricted + PII tag), no PII in logs/traces · Kafka only on replay/fan-out trigger · self-serve full
export in open formats (CSV/JSON/Parquet) + API · artifacts: tiering matrix, dependency inventory, failure model,
DR plan + drill log, backup policy + restore evidence, RoPA/data map, retention schedule, erasure runbook, export spec.

### §8 — DevOps, SRE & Production Readiness (module `devops-sre-orr`)
| # | Decision | Choice |
|---|---|---|
| 8.1 | IaC default | **OpenTofu** (MPL, CNCF); Terraform fine if org standard; Pulumi for GP-language teams; never CDKTF (archived 2025-12-10); remote locked encrypted state, no laptop applies, lockfile committed, providers pinned + mirrored |
| 8.2 | Config = deployment | **Promoted to core principle (tiered)**: MVP config in VCS + schema validation + size limits → Growth staged rollout + kill switches for config/flags → Enterprise health-mediated progressive config rollout + last-known-good fallback |
| 8.3 | ORR | **Light ORR at Architecture; blocking ORR before GA and before any new Enterprise-tier capability; quarterly + after every Sev-1**; checklist = AWS ORR App. B + Google PRR areas + SaaS additions (isolation tests, noisy-neighbor throttles, per-tenant SLO view, single-tenant restore, export/erasure, cost per tenant); every postmortem adds a question. ORR items are also baked into Build-mode gates ("production-ready by default") |
| 8.4 | Incidents/on-call | MVP: page only on SLO burn-rate alerts, each with runbook; named on-call; status page off-stack → Growth: rotation, severity matrix, IC + comms roles, blameless postmortems → Enterprise: 24×7, customer RCA ≤5 business days, per-tenant incident notices |

Adopted from research (not asked): compute = managed containers/serverless containers with OCI images; Kubernetes on
trigger (many services, platform team, customer/on-prem deploys) · landing zone: prod/non-prod separation + log
archive at MVP, full multi-account (security, shared services) at Growth · environments from the same modules +
ephemeral per-PR previews with synthetic data (never prod PII) · trunk-based, build once, promote the same digest;
canary/blue-green with automated SLO-based rollback at Growth; GitOps if on Kubernetes · migrations as a separate
pipeline step, N-1 compatible, roll forward · flags via OpenFeature with owner + expiry · CI hardening: SHA pins +
workflow lockfiles, least-privilege `permissions:`, no `pull_request_target` with PR-head checkout, OIDC to cloud ·
OTel-native instrumentation, swappable backend, `tenant.id` on spans/logs, bounded metric labels + cardinality budget,
PII scrubbed in collector · SLO doc per critical user journey + error-budget policy; burn-rate alerts (14.4×/1h+5m,
6×/6h+30m, 1×/3d+6h) · DORA 5 metrics tracked at Growth (never to rank individuals) · FinOps: cost per tenant at
Growth, gross margin per plan at Enterprise (FOCUS-format cost data).

Decided defaults (not asked): ADRs in MADR format; diagrams in Mermaid (C4 levels 1–2) so they render on
GitHub with no tooling; artifact tree under `docs/architecture/` = `context.md`, `adr/NNNN-*.md`, `nfr-slo.md`,
`threat-model.md`, `risk-register.md`, `orr.md`, `audits/YYYY-MM-DD-<scope>.md`.

Core-principle format (decided, not asked): each principle = rule · why (with the incident/standard behind it) ·
how to verify · the slop it prevents · tier tag.

**Interpretation of 0.1 + 0.8 + 0.9:** the "golden path" lives at the *pattern* level (e.g. Postgres default, BFF session,
OpenAPI-first, outbox, OpenTelemetry, IaC); language, framework and cloud are chosen per project via the selection matrix.

### Final round
| # | Decision | Choice |
|---|---|---|
| F.1 | Eval scenarios | **All four**: greenfield design · audit of a flawed MVP fixture repo · single-module calls (security, uiux, tenancy-billing) · Build-mode hard-gate refusal |
| F.2 | Install | ~~Plugin via `~/.claude/skills/` symlink to the repo root~~ — **superseded 2026-12-18**: not installed locally; published as a public GitHub repo (`zackyalgiffari/enterprise-saas-skill`) installable as a plugin marketplace |
| F.3 | Extra personal rules | None; research + answers are the spec |

---

## Appendix A — Research digest (dated facts to encode; re-verify volatile ones at build time)

**How existing public SaaS skills fail (what we must beat):** locked to one stack; single layer (DB tenancy only); no
interview; no maturity tiers/gates; undated regulatory facts; no verification/tests; no UX/admin coverage; delegate
real decisions to unnamed "specialists". Ours: decision-first interview, tiers + deferred-risk register, artifacts with
acceptance criteria, one tenant-context contract across all layers, dated facts with re-verify flags, callable modules.

**Principles/compliance (A):** AWS SaaS Lens (2023, no 2025-26 revision) · Azure multitenant checklist (2026-11-16) ·
EnterpriseReady 12 categories + WorkOS 2026 adds (agent/MCP auth, bot detection, per-tenant KMS keys) · SOC 2 Type II
(no AICPA min window; ~3mo floor, first report 5–12mo) · ISO 27001:2013 dead since 2025-10-31 · HIPAA Security Rule
overhaul still *proposed* (final projected Jul 2027) · EU AI Act: Art.50 transparency 2026-08-02; high-risk Annex III
moved to 2027-12-02 by AI Omnibus · EU Data Act Ch.VI (SaaS, since 2025-09-12): ≤2mo notice, 30-day transition (≤7mo),
≥30 days retrieval, machine-readable export, free open interfaces, switching charges banned after 2027-01-12 · CRA
reporting from 2026-09-11 · SIG 2026 + CSA AICM (AI questionnaires) · buyers ask: training on customer data, model
retention, AI subprocessors, admin kill switch.
**Lifecycle (A):** no widely adopted MVP→enterprise maturity model exists → skill defines its own tiers. Phase gates
0 Discovery → 1 Architecture → 2 Build (walking skeleton with tenant ctx/authz/audit/telemetry) → 3 Hardening (pentest,
restore drill, noisy-neighbor load test, ACR) → 4 Launch (ORR) → 5 Operate → 6 Scale. NIST SSDF 1.2 draft; OWASP SAMM v2.
**UI/UX (A):** WCAG 2.2 = ISO/IEC 40500:2025; WCAG 3 not a target · EAA mostly B2C · ADA Title II deadline 2027-04-26 ·
VPAT 2.5Rev INT → ACR · DTCG tokens spec 2025.10 stable (resolver modifiers for themes/brands) · MessageFormat 2.0 stable
(CLDR 47) · Polaris→web components lesson: avoid vendor DS coupling; headless primitives + own tokens · org context in
path slug `/o/{slug}` · per-screen state inventory (empty/loading/error+correlation id/no-permission/plan-gated/suspended).
**Frontend (B):** RFC 10017 (Aug 2026) BFF = BCP for browser OAuth; `HttpOnly; Secure; SameSite`, `__Host-` · OAuth 2.1
still draft, RFC 9700 binding · React2Shell CVE-2025-55182 (RSC RCE, CVSS 10) · Next.js 16 `proxy.ts`; "Proxy is not an
authorization boundary" (2026-12); 51 advisories in 2026 → patch SLA · Trusted Types Baseline Feb 2026 · OWASP Top 10:2025
(A03 supply chain, A10 exceptional conditions/fail-open) · ASVS 5.0.0 (2025-05-30), target L2 · supply chain: Shai-Hulud
1/2, s1ngularity, Mini Shai-Hulud/TanStack (valid provenance!) → npm 12 scripts-off default, pnpm 11 minimumReleaseAge
1 day, frozen lockfiles, SHA-pinned Actions · TanStack Query keys must include tenant id; purge on org switch.
**IAM (B):** NIST 800-63B-4 (Jul 2025) AAL2 ≤1h idle, 24h reauth, phishing-resistant option required · MCP spec
2026-07-28: server = OAuth resource server, RFC 9728/8707, no token passthrough, Enterprise-Managed Authorization ·
OWASP Agentic Top 10 (2025-12) · AuthZEN 1.0 Final (2026-01-12) · OpenFGA CNCF incubating, Cedar sandbox · identity key
`(iss, sub)` not email · own user/org/membership IDs even when buying IdP · per-tenant data keys → crypto-shred + CMEK.
**Backend (C):** modular monolith default · control plane vs application plane · OpenAPI 3.2 (Sep 2025; author 3.1 until
tooling) · RFC 9457 errors · Idempotency-Key draft -09 (400/409/422) · RateLimit headers draft -12 (new syntax) · RFC 9745
Deprecation + Sunset · Stripe date versioning · Standard Webhooks (ed25519 v2a, sign raw bytes, SSRF egress proxy) · PG18
`uuidv7()`; PG19 (2026-11) · outbox + SKIP LOCKED; durable execution (Temporal/Restate/DBOS) · prefixed public IDs.
**Tenancy/billing (C):** pool default + bridge/silo per tier; tier = placement · RLS pitfalls: owner/BYPASSRLS bypass,
`FORCE RLS`, `SET LOCAL` only inside txn, unique-constraint covert channels, `security_invoker` views · tenant-partitioned
vector stores · pricing: hybrid 41% (seat 15%), credits +126% (2025) · Stripe bought Metronome; Adyen→Orb; Salesforce→m3ter;
Kong→OpenMeter; Lago independent → *own your usage ledger + catalog* · Stripe Meters limits (35-day backdate, identifier
dedupe) · e-invoicing mandates (BE 2026, PL 2026, FR Sep 2026, DE 2027-28) · ASC 606 credits = contract liability.
**Resilience/data (D):** AWS Multi-Region Fundamentals (Sep 2025): most goals met in one region; hot standby ≈2× cost;
99.99% needs pre-built failover · ORR Appendix B: sync deps retry once then fail; async backoff+jitter; explicit SDK
timeouts; static stability on AZ loss; AZ evacuation ≤15 min · load-test tenant mixes (few huge / many tiny / single-tenant
surge) · 2025 outages → *config & data changes are deployments* (AWS DynamoDB DNS Oct 2025; GCP Service Control Jun 2025
no flag/no backoff; Cloudflare Nov 18 2025 feature-file limit + `unwrap()`; Cloudflare "Fail Small"); status page off-stack ·
Kafka 4.x KRaft-only; Iceberg v3; pg_lake · EDPB erasure report (2026-02-10): backups + weak anonymisation are top
failures → deletion ledger re-applied after restore · fail-open vs fail-closed decided per dependency.
**DevOps/SRE (D):** OpenTofu CNCF sandbox (1.13, 2026-09); Terraform BSL/IBM; **CDKTF archived 2025-12-10**; HashiCorp CI
compromise Dec 2026 → pin/mirror providers · DORA 2025: 5 metrics (+rework rate), 7 archetypes, AI = amplifier ·
SLSA 1.2 (Nov 2025, Source track) · CISA SBOM min elements 2025 · GitHub Actions: SHA-pin enforcement, workflow lockfiles
GA 2026-10-28, `pull_request_target` blocked by default in public repos 2026-12-02 · OpenTelemetry graduated 2026-05-21;
JS/Python logs still Development; profiles alpha · burn-rate alerts 14.4×/1h+5m, 6×/6h+30m, 1×/3d+6h · AWS ORR (custom
lens) + Google PRR → ORR at design, pre-GA, quarterly, post-Sev1 · FOCUS 1.5 (AI token billing) · cost per tenant.

**Flagged unverified by research (keep hedged / re-verify at build):** SIG 2026 domain list · AICM v1.1 counts ·
EN 301 549 v4 status · TC39 `Intl.MessageFormat` stage · NIS2 transposition counts · Data Act article numbering and
30-day transition text · `__Host-Http-` prefix browser support · vendor pricing (WorkOS, Clerk, Auth0) · Stripe
Entitlements "boolean-only" · RLS `(SELECT current_setting())` perf trick · whether OWASP API Top 10 has a post-2023
edition · OpenFeature 2026 maturity · CRA scope for pure SaaS · HashiCorp Dec 2026 compromise end state.

## Appendix B — Canonical sources (for module "Sources" sections)
- Principles/UX: docs.aws.amazon.com/wellarchitected/latest/saas-lens · learn.microsoft.com/azure/architecture/guide/
  multitenant/checklist · learn.microsoft.com/azure/well-architected/saas · enterpriseready.io ·
  workos.com/blog/enterprise-readiness-checklist-2026 · w3.org/WAI/WCAG3 · itic.org/policy/accessibility/vpat ·
  designtokens.org/tr/2025.10 · nngroup.com/articles/complex-application-design · workos.com/guide/a-guide-to-organization-modeling
- Compliance: dlapiper.com …/2026/cloud-exit-under-the-eu-data-act · whitecase.com …/eu-ai-omnibus-enters-force ·
  cloudsecurityalliance.org/artifacts/ai-controls-matrix · csrc.nist.gov/pubs/sp/800/218/r1/ipd
- Frontend/IAM: rfc-editor RFC 10017 · RFC 9700 · top10.owasp.org/2025 · github.com/OWASP/ASVS ·
  cheatsheetseries.owasp.org (CSRF) · pages.nist.gov/800-63-4/sp800-63b · modelcontextprotocol.io/specification/latest/
  basic/authorization · openid.net/specs/authorization-api-1_0-final.html · nextjs.org/blog/december-2026-security-release ·
  github.blog changelog 2026-07-08 (npm 12) · pnpm.io/supply-chain-security · nx.dev/blog/s1ngularity-postmortem ·
  genai.owasp.org (Agentic Top 10)
- Backend/tenancy/billing: AWS SaaS Lens tenant-isolation · AWS cell-based architecture · Azure tenancy models + Deployment
  Stamps · postgresql.org/docs/current/ddl-rowsecurity.html · spec.openapis.org/oas/v3.2 · RFC 9457 · IETF idempotency-key
  draft · IETF ratelimit-headers draft-12 · RFC 9745 · github.com/standard-webhooks · docs.stripe.com/api-versions ·
  docs.stripe.com/billing (usage, entitlements) · dart.deloitte.com (outcome-based pricing)
- Resilience/ops: AWS ORR Appendix B · sre.google (PRR, launch checklist, alerting-on-slos) · AWS Multi-Region
  Fundamentals · aws.amazon.com/builders-library (timeouts/retries/jitter) · GCP incident ow5i3PPK96RduMcb1SsW ·
  blog.cloudflare.com (18-november-2025-outage, fail-small-resilience-plan) · aws.amazon.com/message/101925 ·
  dora.dev/dora-report-2025 · slsa.dev (v1.2) · github.blog (SHA pinning 2025-08-15, workflow lockfiles 2026-10-28) ·
  opentelemetry.io/status · edpb.europa.eu (CEF 2025 right-to-erasure report) · finops.org (FOCUS 1.5) · github.com/xataio/pgroll
