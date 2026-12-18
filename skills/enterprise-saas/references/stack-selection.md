# Stack selection

The skill has **no default language, framework, rendering pattern or cloud**. Choose them per project with the
matrices below, and record each choice as an ADR (`templates/adr-madr.md`) that names the deciding factor. The
*patterns* (Postgres, modular monolith with a control-plane module, REST + OpenAPI, outbox, BFF session,
OpenTelemetry, OpenTofu, managed containers) stay the same whatever the stack.

## Contents
1. How to decide · 2. Language/runtime · 3. Frontend rendering pattern · 4. Cloud · 5. Compute ·
6. Cloud service equivalents · 7. Dated facts

## 1. How to decide

Score each candidate against the factors in the order listed. A candidate that fails a **hard constraint** is out,
whatever its other scores.

1. **Hard constraints:** a customer requirement (e.g. FIPS-validated crypto for US government, a mandated cloud, or
   a sovereign or on-prem deployment), an existing codebase that is too large to rewrite, and a regulatory need.
2. **Team skills:** what the people who will be on call at 3 a.m. know deeply. This outweighs benchmarks.
3. **Workload shape:** I/O-bound CRUD and integrations, CPU-heavy work, data/ML, realtime, long-running workflows.
4. **Enterprise-feature ecosystem:** mature libraries or vendor SDKs for SAML/OIDC, SCIM, OpenTelemetry, Postgres
   (RLS-friendly transaction control), queues and durable execution, and OpenAPI tooling.
5. **Operational cost:** memory footprint, startup time, deploy simplicity, patch cadence of the framework.
6. **Hiring and longevity:** the size of the local hiring market and the governance of the ecosystem.

Write the result as "We choose X because <factor>. We rejected Y because <factor>. We would revisit if <trigger>."

## 2. Language and runtime (backend)

| Option | Strong fit | Weak fit / watch out |
|---|---|---|
| **TypeScript (Node.js)** | One language across frontend and backend; types and validation shared end to end; I/O-heavy CRUD and integrations; the largest pool of SaaS SDKs | CPU-heavy work blocks the event loop, so use workers or another service. The npm supply-chain surface is large (see `modules/security.md`). OpenTelemetry **logs** in JS are still "Development" (as of 2026-05). |
| **Go** | Concurrency, infrastructure-heavy services, small static binaries, low memory, simple deploys; mature OTel | No shared types with a TS frontend (generate them from OpenAPI). Some enterprise-identity libraries are less complete, so prefer a hosted IdP or broker. |
| **Python** | AI/ML-heavy products, data pipelines, fast iteration (FastAPI, Django) | Throughput per instance is lower. OTel **logs** are still "Development" (as of 2026-05). Typing discipline has to be enforced. |
| **Java / Kotlin (JVM)** | Large regulated enterprises; long-lived systems; the strongest library ecosystem for SAML, crypto and FIPS; Spring Modulith suits modular monoliths | Heavier runtime and slower startup (mitigate with tuning or native images). Code can become ceremonious. |
| **C# / .NET** | Microsoft-centric buyers (Entra ID, Azure); strong tooling; good performance | A smaller startup hiring pool in some markets. |
| Others (Ruby, Elixir, Rust, PHP) | Valid if the team already excels in one: Rails and Phoenix for productivity, Rust for performance-critical components | Check enterprise-identity and OTel maturity before committing. |

**Rules that hold for any choice:**
- Hand-rolled SAML is out of bounds. Use a maintained library or a hosted IdP/broker, because SAML libraries have a
  history of signature-wrapping bugs.
- One primary backend language per team until a trigger fires (a separate ML service, a performance hot spot).
- The API contract is OpenAPI, so client types are generated whatever the language.

## 3. Frontend rendering pattern

Several invariants apply whatever you choose:
- HG-2: a BFF holding an `HttpOnly` session, and no tokens in browser storage.
- Tenant-scoped client caches (HG-1).
- The authenticated app and the marketing site can be deployed independently.

| Pattern | Choose when | Costs |
|---|---|---|
| **A. Client-rendered app + BFF** (e.g. Vite + React/Vue/Svelte/Angular, served by or behind the BFF) | Auth-only product with no SEO inside the app; dense interactivity (tables, editors, dashboards); a small team that wants a minimal server attack surface | First load depends on bundle discipline, so perf budgets are needed (`modules/frontend.md`) |
| **B. SSR-light framework behind a BFF** (e.g. React Router framework mode, TanStack Start, SvelteKit, Nuxt, Angular SSR) | You want server data loading and streaming but not a server-components RPC model; mixed public and authenticated pages | Server runtime to patch; loaders must authorize on the server |
| **C. Server-components meta-framework** (e.g. Next.js App Router) | One codebase must serve SEO pages and the app, and the team has the capacity to track a monthly security cadence | Server Actions and RSC endpoints are **public RPC**: authorize inside every action, pass DTOs only, use `server-only`, pin an LTS line with a patch SLA. Next.js had 51 advisories in 2026 and React2Shell (CVE-2025-55182, Dec 2025) was CVSS 10 (as of 2026-12). |

Deciding factors, in order:
1. Is there SEO need *inside* the authenticated app? Usually there isn't.
2. Can the team keep up with the patch cadence? (Critical within 24h, High within 72h; see `modules/security.md`.)
3. How dense is the interactivity?
4. Team familiarity.

The marketing/docs site is separate by default: static or SSR, on its own deploy.

Framework landscape, for orientation only, so re-verify before stating it:
- React 19.3 (2026-09). Next.js 16.x is Active LTS (16.5, 2026-12).
- React Router v8 (2026-06). TanStack Start 1.0 (2026-10). Vite 8 (2026-03).
- Angular 22 (2026-05): Signal Forms stable, OnPush default.

## 4. Cloud

| Factor | Points toward |
|---|---|
| Where buyers already run, and marketplace co-sell (AWS Marketplace, Google Cloud Marketplace, Azure Marketplace) | The buyer's cloud |
| Microsoft-centric buyers (Entra ID, M365) | Azure |
| Data/analytics-heavy product (BigQuery-style), simplest managed containers (Cloud Run) | Google Cloud |
| Deepest published SaaS guidance (SaaS Lens, cell-based architecture, ORR tooling), broadest service catalogue | AWS |
| Residency in specific countries, sovereign-cloud requirements | Whichever has the needed regions and sovereign offerings; check per country |
| BYOC or customer-hosted deployments | Stay portable: OCI images, Postgres, OpenTofu, OTel, minimal proprietary services in the data plane |
| Team experience and credits | Real, but a tie-breaker |

Portability rule: keep the **data plane** on portable building blocks (containers, Postgres, object storage, a queue
abstraction). Lean on proprietary managed services in the control plane and tooling, where switching costs less.

## 5. Compute

| Option | Default for | Escalate when |
|---|---|---|
| **Managed / serverless containers** (ECS Fargate, Cloud Run, Azure Container Apps) | Most teams of 1–30 engineers; stateless APIs, BFF, workers | You hit the platform's limits on networking, sidecars or scheduling, or need customer-hosted deployments |
| **Functions** (Lambda, Cloud Functions/Run functions, Azure Functions) | Spiky or async edges: webhooks in, image processing, scheduled tasks | They start carrying the core domain or chain into multi-step workflows (use durable execution instead) |
| **Kubernetes** (EKS, GKE, AKS) | Many services *and* a platform team, or deploying into customer/on-prem environments | — (this is the escalation) |

## 6. Cloud service equivalents

| Capability | AWS | Google Cloud | Azure |
|---|---|---|---|
| Managed containers | ECS on Fargate, App Runner | Cloud Run | Container Apps |
| Kubernetes | EKS | GKE | AKS |
| Managed Postgres | RDS for PostgreSQL, Aurora PostgreSQL | Cloud SQL for PostgreSQL, AlloyDB | Azure Database for PostgreSQL – Flexible Server |
| Object storage | S3 | Cloud Storage | Blob Storage |
| Queue / pub-sub | SQS / SNS, EventBridge | Pub/Sub, Cloud Tasks | Service Bus, Event Grid |
| Streaming | MSK, Kinesis | Managed Service for Apache Kafka | Event Hubs |
| Keys | KMS (+ CloudHSM) | Cloud KMS (+ Cloud HSM, EKM) | Key Vault / Managed HSM |
| Secrets | Secrets Manager | Secret Manager | Key Vault |
| Workload identity | IAM roles (IRSA / Pod Identity) | Workload Identity | Managed Identity / Workload Identity |
| CDN / WAF | CloudFront / AWS WAF | Cloud CDN / Cloud Armor | Front Door / Azure WAF |
| Org / landing zone | Organizations + Control Tower | Resource Manager (org, folders, projects) | Management groups + landing zone |
| Backups (immutable vault) | AWS Backup (Vault Lock) | Backup and DR Service (backup vault) | Azure Backup (immutable vault) |
| Observability backend | CloudWatch, X-Ray, Managed Prometheus/Grafana | Cloud Logging/Monitoring/Trace | Azure Monitor, Application Insights |
| Warehouse | Redshift | BigQuery | Synapse / Fabric |

Service names change, so re-verify before citing exact product names in customer-facing documents.

## 7. Dated facts

- OpenTelemetry graduated in CNCF on 2026-05-21. Logs are stable in Java, Go and .NET but still "Development" in
  JavaScript and Python; profiles are alpha (as of 2026-05). Source: opentelemetry.io/status.
- Next.js: 51 security advisories in 2026 (vs 14 in 2025). 16.x is Active LTS. "Proxy is not an authorization
  boundary" (as of 2026-12). Source: nextjs.org/blog.
- React2Shell, CVE-2025-55182: RSC Flight deserialization RCE, CVSS 10, published 2025-12-03 (as of 2025-12).
- Framework versions listed in §3 are as of 2026-12. Re-verify them before stating any.
