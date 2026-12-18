# Resilience & Data Engineering — module `resilience-data` (rule prefixes `RES`, `DATA`)

> Load when: availability targets, SLA/SLO numbers, RTO/RPO, backups, restore, DR, multi-region or cells come up;
> timeouts, retries, circuit breakers, failure modes or load tests; data classification, retention, erasure (GDPR,
> offboarding), tenant export/portability (EU Data Act), analytics, CDC, warehouses or lakehouses.
> Assumes `../../SKILL.md` is loaded (HG-1..4, CORE-01..12, tiers, severity scale).

## Contents
1. Scope · 2. Discovery deep-dive · 3. Decisions · 4. Rules by tier · 5. If the product has AI features ·
6. Slop detector · 7. Artifacts · 8. Dated facts · 9. Sources

## 1. Scope

**Covers.**
- **Resilience:** availability targets and the SLA ladder; service tiering (SLO/RTO/RPO per component); timeouts,
  retries, fallbacks and fail modes; health checks and static stability; failure modeling; backups, restore and DR
  (HG-3); multi-region, residency stamps and cells as *architecture*; load and chaos testing.
- **Data:** classification and the data map; retention; erasure mechanics; export and portability; analytics
  separation; CDC and streaming pipelines.

**Does not cover:**
- SLO burn-rate alerting, on-call, incidents, the status page, the config/flag rollout pipeline and the ORR process
  → `devops-sre-orr.md`.
- Outbox mechanics and schema-migration rules → `backend.md`.
- Tenant lifecycle orchestration (onboard/offboard workflows) and tenant placement/residency assignment →
  `tenancy-billing.md`. This module owns the erasure and export *mechanics* those workflows call.
- Key hierarchy, KMS and encryption → `security.md`.
- Control mapping to SOC 2 A1/C1, GDPR Art. 17/20/30, Data Act → `../compliance.md`.

## 2. Discovery deep-dive

| # | Question | Why it matters | Default if unanswered |
|---|---|---|---|
| R1 | Has any customer been promised, or is asking for, an SLA, RTO or RPO? | Sets the tier on the SLA ladder and can fire the multi-region trigger | None yet → MVP: internal 99.9% SLO, no contractual SLA |
| R2 | Which user journeys are critical? | SLOs are per journey, not per server | Login/SSO, core read/write workflow, public API, billing |
| R3 | How much data loss and downtime is tolerable after DB corruption or a bad migration? | Becomes RPO/RTO per data class | RPO ≤ 15 min (PITR), RTO ≤ 4 h for a full restore; tune after the first drill |
| R4 | Are there residency requirements (EU-only, country-specific)? | Residency means per-jurisdiction stamps, which is a different design from failover | None yet; record a home region per tenant anyway |
| R5 | What data classes are held: business PII, special-category data, PHI, card data, secrets, customer content? | Drives classification, logging scrub, retention and compliance packs | Business PII + customer content; no PHI/PCI |
| R6 | Any retention obligations (finance records, legal hold, audit-log period)? | Retention must be enforced by jobs, not by policy text | Per-class schedule; finance-record periods: confirm with your accountant/counsel |
| R7 | Do customers need analytics or reporting inside the product, and how fresh? | Decides replica vs CDC → OLAP | Basic reports from a read replica |
| R8 | What export do customers expect (formats, frequency, API, attachments)? | Design for exit (CORE-07); EU Data Act duty | Full self-serve export, CSV/JSON + API |

## 3. Decisions

### 1. SLA ladder (decision 7.1)
- **Default:**
  - MVP: internal **99.9% SLO** per critical journey, single region, multi-AZ, no contractual SLA.
  - Growth: **99.9% SLA** with service credits.
  - Enterprise: **99.95% SLA**.
  - **99.99% only behind the multi-region trigger** (warm standby plus rehearsed failover).
  - The SLA is always looser than the internal SLO.
- **Deviate when:** a signed or imminent contract demands a higher number. Then the architecture changes first (multi-region per Decision 3), and the number is promised after.
- **Late cost:** an SLA you cannot meet costs credits, churn and trust. Over-building early costs about 2× infra for hot standby.
- **Record as ADR:** yes.

### 2. Backup and restore proof (decision 7.2, HG-3)
- **Default:**
  - MVP: managed PITR and a **monthly automated restore test**, with measured RPO/RTO logged.
  - Growth: **single-tenant restore**, plus an **immutable vault in a separate account**.
  - Enterprise: **quarterly DR game day** plus a **yearly region-loss exercise**.
- **Deviate when:** never downward (HG-3). Go upward when contracts demand tighter RPO/RTO or more frequent proof.
- **Late cost:** discovering during an incident that restores fail, or that one tenant can't be restored without rolling back all tenants.
- **Record as ADR:** yes, with the backup policy in `../templates/dr-plan.md`.

### 3. Topology: multi-AZ vs multi-region
- **Default:**
  - Single region, multi-AZ, statically stable.
  - Backups copied cross-region (cross-account from Growth).
  - A **region-ready** data model: tenant home-region attribute, globally unique IDs (UUIDv7), idempotency keys, no synchronous cross-region calls.
- **Deviate when:** a contract requires a region-loss RTO under about 1 h, or an SLA above 99.95%. Residency is a different trigger: it calls for stamps, not failover (Decision 5).
- **Late cost:** retrofitting IDs, tenant routing and data partitioning onto a live system.
- **Record as ADR:** yes.

### 4. Active-passive vs active-active
- **Default:** active-passive (pilot light or warm standby) with a scripted, rehearsed failover.
- **Deviate when:** writes are partitioned by tenant home region, or conflicts are explicitly resolved. Only then consider active-active.
- **Late cost:** split-brain incidents and silent data corruption.
- **Record as ADR:** yes.

### 5. Residency and cells
- **Default:**
  - Residency is met with per-jurisdiction **stamps**: separate regional deployments with a global control plane. Placement is decided in `tenancy-billing.md`.
  - The deployment is **cell-ready**: a tenant→cell mapping exists even with one cell.
- **Deviate when:** one deployment unit's blast radius or scale ceiling becomes unacceptable. Then add fixed-size cells; enterprise silo tenants can become single-tenant cells.
- **Late cost:** a single global blast radius; tenant moves become migrations.
- **Record as ADR:** yes.

### 6. Fail-open vs fail-closed, per dependency
- **Default:**
  - Authentication and authorization fail **closed** (HG-2).
  - Quotas/rate limiting, recommendations, analytics, non-critical enrichment and AI features **degrade or fail open**.
  - The choice is written down per dependency.
- **Deviate when:** a dependency's failure would breach security or money correctness. Then fail closed even if it is non-core.
- **Late cost:** an outage turns into a security incident, or a minor dependency takes down the core.
- **Record as ADR:** no; it goes in the dependency inventory.

### 7. Erasure strategy (decision 7.3)
- **Default:**
  - **Hard delete across every store.**
  - **Backups age out within a documented window (≤35 days).**
  - A **deletion ledger is re-applied after any restore.**
  - Crypto-shredding is added at Growth, once per-tenant keys exist.
- **Deviate when:** a regulator or contract imposes a shorter backup window. Shorten it, and keep the ledger regardless.
- **Late cost:** deleted data resurfaces after a restore. The EDPB names backups as a recurring erasure failure.
- **Record as ADR:** yes.

### 8. Analytics separation (decision 7.4)
- **Default:**
  - MVP: reports run on a **read replica** with statement timeouts, never the primary.
  - Growth: **CDC/outbox → OLAP** (ClickHouse-style) or a warehouse, with tenant isolation proven.
  - **Iceberg** when engine portability or data sharing matters.
- **Deviate when:** a customer-facing analytics product is the core value. Then start at OLAP.
- **Late cost:** analytics load takes down OLTP; a tenant-filter bug in the warehouse leaks data across tenants.
- **Record as ADR:** yes.

### 9. Streaming backbone
- **Default:** no Kafka. Use the outbox plus a managed queue (SQS / Pub/Sub / Service Bus).
- **Deviate when:** you need replay, many independent consumers (fan-out) or event-log retention at scale.
- **Late cost:** low if events already flow through an outbox; high if code dual-writes.
- **Record as ADR:** yes.

## 4. Rules by tier

### 4.1 Availability targets and tiering
- **RES-001** [MVP] Define a numeric SLO per critical user journey: internal 99.9% monthly at MVP, written in `nfr-slo.md`.
  - *Why:* SLOs are the contract between engineering and the business; without numbers there is no error budget.
  - *Verify:* `docs/architecture/nfr-slo.md` lists journeys, SLIs (success ratio, latency percentile) and targets.
  - *Prevents:* "highly available" with no number; alerting on CPU instead of user pain.
- **RES-002** [MVP] Keep a service tiering matrix: every component gets a tier, SLO, RTO and RPO.
  - *Why:* not every component needs the same rigor. Tiering spends effort where loss hurts.
  - *Verify:* the matrix covers every stateful store and every external dependency.
  - *Prevents:* gold-plating analytics while the auth path has no RTO.
- **RES-003** [Growth] Offer a 99.9% SLA with service credits only after the SLO has been measured for at least one full window; keep the SLA looser than the SLO.
  - *Why:* the gap between SLO and SLA is the safety margin that keeps credits rare.
  - *Verify:* the SLA document references SLO history; the SLA number is below the SLO target.
  - *Prevents:* promising what has never been measured.
- **RES-004** [Enterprise] Cap the SLA at 99.95%. Promise 99.99% only with a built and rehearsed multi-region failover (RES-029).
  - *Why:* 99.99% leaves about 52.6 min/yr. Detection (≥5 min), engagement (~10 min) and recovery (often 30–45 min) consume that, so it needs a pre-built failover target.
  - *Verify:* any 99.99% commitment maps to an ADR, a failover runbook and a drill log.
  - *Prevents:* "99.99%" on a single-region design with manual failover.
- **RES-005** [Growth] Compute the composite availability of serial hard dependencies (DB, IdP, payment, cloud services) before any availability promise.
  - *Why:* serial availabilities multiply; three 99.95% dependencies cap you below 99.9%.
  - *Verify:* the calculation is in `nfr-slo.md` next to the SLA.
  - *Prevents:* an SLA higher than its own dependencies allow.

### 4.2 Calls between components: timeouts, retries, fallbacks
- **RES-006** [MVP] Set an explicit timeout on every network call, and keep each one below its caller's timeout.
  - *Why:* SDK defaults are often minutes or infinite, and a hung call exhausts pools and cascades.
  - *Verify:* HTTP/DB/queue clients are configured with explicit timeouts; there is no bare default client.
  - *Prevents:* thread/connection pool exhaustion from one slow dependency.
- **RES-007** [MVP] On a synchronous request path, retry at most once immediately, then fail. Retry only idempotent operations or requests that carry an idempotency key.
  - *Why:* AWS ORR guidance. Retries in a user-facing path multiply load exactly when a dependency is struggling.
  - *Verify:* retry config on sync clients is ≤1 retry; non-idempotent calls carry an `Idempotency-Key` (see `backend.md`).
  - *Prevents:* retry storms; duplicate charges or records.
- **RES-008** [MVP] For async work, use capped exponential backoff with jitter, a maximum attempt count and a dead-letter queue.
  - *Why:* in Google Cloud's June 2025 outage, restarts without randomized backoff overloaded Spanner.
  - *Verify:* job and consumer retry policies show a base, cap, jitter and max attempts; the DLQ is monitored.
  - *Prevents:* synchronized retry waves; poison messages retried forever.
- **RES-009** [Growth] Enforce a retry budget (retries ≤ ~10% of requests) and retry at one layer only.
  - *Why:* retrying at every layer multiplies load with stack depth.
  - *Verify:* the retry budget is implemented or measured; inner layers don't retry when outer layers do.
  - *Prevents:* 3 layers × 3 retries = 27× amplification.
- **RES-010** [Growth] Add a circuit breaker only where a defined fallback exists (cached value, degraded feature, queued write).
  - *Why:* a breaker with no fallback just converts slow errors into fast errors.
  - *Verify:* each breaker has its fallback behavior documented and tested.
  - *Prevents:* cargo-cult resilience libraries.
- **RES-011** [Growth] Isolate pools per dependency and per tenant tier (bulkheads), and shed load by priority under saturation.
  - *Why:* one slow dependency or one noisy tenant must not consume shared capacity (per-tenant quotas → `tenancy-billing.md`).
  - *Verify:* separate connection/worker pools; admission control drops non-critical work first.
  - *Prevents:* the whole fleet failing because one integration hangs.
- **RES-012** [MVP] Decide and document fail-open or fail-closed for every dependency. AuthN/AuthZ fail closed; quotas, recommendations and analytics degrade.
  - *Why:* Google's June 2025 fix was to make Service Control fail open. Security dependencies must fail the other way (HG-2).
  - *Verify:* the dependency inventory has a fail-mode column, and tests simulate each dependency down.
  - *Prevents:* outage-driven auth bypass; a recommendation service taking down checkout.
- **RES-013** [MVP] Apply request-size limits and pre-authentication throttles before any expensive work.
  - *Why:* this is an AWS ORR question bank item, because unauthenticated floods should cost you almost nothing.
  - *Verify:* gateway/body-parser limits are configured; the login/signup paths are rate limited.
  - *Prevents:* resource exhaustion from oversized or unauthenticated requests.
- **RES-014** [MVP] Treat internally generated config and data files as untrusted input. Validate size and schema, and fail gracefully with the last known good version instead of crashing.
  - *Why:* in Cloudflare's 18 Nov 2025 outage, a generated feature file doubled in size, exceeded a hard-coded limit, and an `unwrap()` panicked globally.
  - *Verify:* loaders enforce limits, return errors rather than panicking, and keep the previous version (rollout mechanics → `devops-sre-orr.md`, CORE-06).
  - *Prevents:* a crash loop triggered by your own pipeline.

### 4.3 Health checks, static stability, failure modeling
- **RES-015** [MVP] Use shallow health checks for load balancers and orchestrators; keep deep dependency checks for diagnostics and alerting.
  - *Why:* deep checks remove the whole fleet from service when a shared dependency hiccups.
  - *Verify:* the LB health endpoint doesn't call the DB or third parties; a separate endpoint or alert covers dependencies.
  - *Prevents:* self-inflicted total outage.
- **RES-016** [MVP] Deploy every tier, stateless and stateful, across multiple availability zones.
  - *Why:* AZ loss is the most common infrastructure failure that you can design for.
  - *Verify:* IaC shows multi-AZ subnets, instances and DB HA (e.g. Multi-AZ RDS / Cloud SQL HA / Azure zone-redundant HA).
  - *Prevents:* a single-AZ database under a "highly available" app.
- **RES-017** [Growth] Be statically stable: keep N+1 capacity per AZ so AZ loss needs no new capacity and no control-plane calls.
  - *Why:* during regional events, control planes (instance launch, DNS changes) are often what is impaired, as in the AWS Oct 2025 event.
  - *Verify:* capacity math per AZ in the failure model; a game day removes one AZ.
  - *Prevents:* a recovery plan that depends on the broken control plane.
- **RES-018** [Enterprise] Be able to shift traffic away from an impaired AZ within 15 minutes, and rehearse it.
  - *Why:* AWS ORR question bank; gray failures need a manual or automated evacuation lever.
  - *Verify:* a zonal-shift runbook, plus a drill log with the measured time.
  - *Prevents:* riding out a degraded AZ for hours.
- **RES-019** [Growth] Keep a dependency inventory covering timeout, retry, fallback, fail mode, owner and hidden regional dependencies. Hidden regional dependencies include IdP, DNS control plane, CI/CD, secrets and observability.
  - *Why:* Google's status dashboard went down with its outage, and AWS's Oct 2025 event exposed hidden regional dependencies. Monitoring and comms must not depend on what they monitor.
  - *Verify:* the inventory is in `../templates/dr-plan.md` format, and each "hidden" dependency has a stated mitigation.
  - *Prevents:* a "multi-region" diagram that still needs one region's IdP or DNS.
- **RES-020** [Growth] Write a failure model with columns for component, failure type, service impact and customer impact. Cover AZ, cell and region loss.
  - *Why:* this is AWS ORR's failure-model artifact, and it turns vague risk into designed behavior.
  - *Verify:* the failure model exists and links each row to a mitigation or a risk-register entry.
  - *Prevents:* discovering failure behavior in production.

### 4.4 Backups, restore and DR
- **RES-021** [MVP] [HG-3] Back up every stateful store that holds tenant data automatically, with point-in-time recovery, and state the RPO and RTO.
  - *Why:* this is a hard gate, and backups are the last defence against corruption, bad migrations and ransomware.
  - *Verify:* IaC shows PITR enabled with retention ≥7 days (managed PITR typically allows 7–35); RPO/RTO are in `nfr-slo.md`.
  - *Prevents:* `backup_retention_period = 0`, or snapshots taken only by hand.
- **RES-022** [MVP] [HG-3] Run an automated restore test monthly into an isolated environment. Verify integrity (row counts, checksums, app smoke test), and log the measured RPO and RTO.
  - *Why:* a backup that has never been restored is a hypothesis, not a control.
  - *Verify:* the scheduled job plus a drill log with dates, measured numbers and pass/fail.
  - *Prevents:* "we have backups" with no restore evidence.
- **RES-023** [MVP] Copy backups cross-region, and back up everything needed to rebuild: IaC state, config, object storage (versioning or replication) and the secrets recovery path.
  - *Why:* a database restore is useless if the infrastructure, keys or files cannot be rebuilt.
  - *Verify:* cross-region copy rules exist; object versioning is on; the IaC state backend is backed up; a rebuild runbook exists.
  - *Prevents:* region loss turning into total data loss.
- **RES-024** [Growth] Store backups in an immutable (locked/WORM) vault in a separate account with separate credentials.
  - *Why:* ransomware and compromised admin credentials target backups first.
  - *Verify:* vault lock / object lock settings; the production account cannot delete vault contents.
  - *Prevents:* backups deleted along with production.
- **RES-025** [Growth] Be able to restore one tenant to a point in time without rolling back other tenants. Restore to a side instance, extract the tenant's rows and objects, and re-import through the tenant-import path.
  - *Why:* most real restores are a single customer's mistake, not a disaster.
  - *Verify:* a single-tenant restore runbook, exercised within the restore-test schedule.
  - *Prevents:* choosing between "lose this tenant's data" and "roll back everyone".
- **RES-026** [MVP] Maintain a DR plan and restore runbook with a decision tree, owners and exact commands.
  - *Why:* incident-time improvisation is slow and error-prone.
  - *Verify:* `docs/architecture/dr-plan.md` from `../templates/dr-plan.md`, last reviewed within one quarter.
  - *Prevents:* a restore that depends on one engineer's memory.
- **RES-027** [Enterprise] Run a DR game day quarterly and a region-loss exercise yearly. Measure RTO/RPO against targets, and log gaps to the risk register.
  - *Why:* enterprise buyers ask for DR test evidence, and drills find what documents hide.
  - *Verify:* the drill log contains scenario, measured numbers, gaps and follow-ups.
  - *Prevents:* a DR plan that has only ever existed on paper.

### 4.5 Multi-region, residency and cells
- **RES-028** [MVP] Keep the data model region-ready: a tenant home-region attribute, globally unique IDs (UUIDv7), idempotency keys, and no synchronous cross-region calls.
  - *Why:* these are cheap on day 1 and very expensive to retrofit (CORE-03).
  - *Verify:* the tenant registry has `region`; no sequential cross-region IDs; no cross-region call on the request path.
  - *Prevents:* a re-platform when the first residency or failover requirement arrives.
- **RES-029** [Enterprise] Go multi-region only on a documented trigger: a region-loss RTO under about 1 h, or an SLA above 99.95%. Default to active-passive with scripted, rehearsed failover. Allow active-active only with writes partitioned by tenant home region or with explicit conflict resolution.
  - *Why:* AWS's guidance is that most goals are met within one region, and hot standby costs about 2×.
  - *Verify:* an ADR citing the trigger; a failover runbook; a drill log.
  - *Prevents:* paying 2× for multi-region you never tested, or split-brain from naive active-active.
- **RES-030** [Growth] Satisfy residency with per-jurisdiction stamps pinned at tenant creation, not with failover replicas.
  - *Why:* residency is a legal placement constraint. Replicating EU data to a US failover region can breach it.
  - *Verify:* the stamp per jurisdiction is in IaC; DR targets stay inside the jurisdiction (placement logic → `tenancy-billing.md`).
  - *Prevents:* a DR design that violates the residency promise.
- **RES-031** [MVP] Keep a tenant→cell mapping, even when there is only one cell.
  - *Why:* this makes cells an operation later, not a migration.
  - *Verify:* the control plane has a `cell` attribute, and routing reads it.
  - *Prevents:* a global blast radius with no way to partition it.
- **RES-032** [Enterprise] Add fixed-size cells behind a thin router when blast radius or the scale ceiling becomes unacceptable, and deploy one wave of cells at a time.
  - *Why:* this is the AWS cell-based architecture approach, which bounds the impact of bad deploys and noisy tenants.
  - *Verify:* an ADR citing the trigger; cell size limits; a wave-based deployment order.
  - *Prevents:* every tenant hit by every incident.

### 4.6 Load, game days and chaos
- **RES-033** [Growth] Load test against the NFR numbers with tenant mixes (a few huge tenants, many tiny ones, sinusoidal load, a single-tenant surge), before GA and then quarterly.
  - *Why:* averages hide noisy-neighbor and hot-partition failures (AWS ORR guidance).
  - *Verify:* the load test plan and results are stored, and compared with `nfr-slo.md`.
  - *Prevents:* a uniform synthetic load that misses the one tenant that breaks you.
- **RES-034** [Growth] Run game days in staging before GA. Kill a dependency, an AZ and a worker pool, and verify that alarms, runbooks and on-call work.
  - *Why:* AWS ORR treats game days as the way to prove alarms and responders.
  - *Verify:* the game-day log, with findings tracked.
  - *Prevents:* alarms that never fire, and runbooks that don't work.
- **RES-035** [Enterprise] Run production chaos experiments only with a written hypothesis, a limited blast radius and abort conditions.
  - *Why:* production behaves differently from staging; uncontrolled chaos is just an outage.
  - *Verify:* an experiment document per run, with abort criteria and results.
  - *Prevents:* "chaos engineering" that is really unplanned breakage.

### 4.7 Classification, data map and telemetry hygiene
- **DATA-001** [MVP] Classify every store and field as Public, Internal, Confidential or Restricted, and tag personal data.
  - *Why:* retention, logging, encryption and erasure rules all key off the class.
  - *Verify:* classification lives in the schema (comments or annotations) or a data catalog; new tables can't merge without it.
  - *Prevents:* not knowing where PII lives when a deletion request arrives.
- **DATA-002** [MVP] Maintain a data map recording, for each store: data classes, whether it is tenant-scoped, region, retention, backups and subprocessor.
  - *Why:* it is the inventory that erasure, export, residency and the RoPA all depend on.
  - *Verify:* `docs/architecture/data-map.md` lists every store in IaC, including caches, search, object storage, analytics and SaaS subprocessors.
  - *Prevents:* "we deleted it from Postgres" while copies sit in five other places.
- **DATA-003** [Growth] Produce and maintain the Record of Processing Activities (GDPR Art. 30) from the data map.
  - *Why:* DPAs and enterprise privacy reviews ask for it (mapping → `../compliance.md`).
  - *Verify:* the RoPA is dated and consistent with the data map.
  - *Prevents:* a RoPA written once for a questionnaire and never updated.
- **DATA-004** [MVP] Keep PII, secrets and tokens out of logs, traces, metrics labels and error trackers. Redact at the source and scrub again in the telemetry pipeline.
  - *Why:* telemetry is copied widely, retained long and rarely covered by erasure.
  - *Verify:* logger redaction config; tests assert that sensitive fields are masked; no `console.log(req.body)`-style logging.
  - *Prevents:* bearer tokens and emails in a third-party log vendor.
- **DATA-005** [MVP] Use synthetic or irreversibly masked data in every non-production environment; never copy production PII.
  - *Why:* preview and staging environments have weaker access controls.
  - *Verify:* no prod→staging dump scripts; seed and fixture generators exist.
  - *Prevents:* a data breach through a developer environment.

### 4.8 Retention
- **DATA-006** [MVP] Keep a retention schedule per data class with its basis, enforced by automated purge jobs.
  - *Why:* a retention policy without a job is a promise you break silently.
  - *Verify:* `retention schedule` doc plus scheduled jobs with metrics/alerts on failure.
  - *Prevents:* keeping everything forever "just in case".
- **DATA-007** [Growth] Provide an audited legal-hold mechanism that suspends deletion per tenant or record.
  - *Why:* litigation and regulatory holds override retention and erasure.
  - *Verify:* a hold flag that purge jobs check, with an audit event on set and release.
  - *Prevents:* deleting data under hold, or keeping everything because holds can't be targeted.

### 4.9 Erasure
- **DATA-008** [MVP] Implement erasure as a hard delete across every store in the data map: primary DB, replicas, search indexes, object storage including old versions, caches, analytics/warehouse, queues and DLQs, logs containing PII, and subprocessors.
  - *Why:* GDPR Art. 17 and tenant offboarding require deletion everywhere, not just in the main table. The offboarding workflow → `tenancy-billing.md`.
  - *Verify:* the erasure runbook enumerates stores from the data map; a test tenant's erasure leaves zero rows/objects in every store.
  - *Prevents:* partial deletion that leaves copies behind.
- **DATA-009** [MVP] Treat soft delete as a UX feature (undo, trash), not as erasure. Schedule a hard purge with a stated deadline.
  - *Why:* a `deleted_at` flag keeps all the data.
  - *Verify:* the purge job exists and runs; the deadline is documented in the DPA or privacy notice.
  - *Prevents:* "GDPR delete" endpoints that only set a flag.
- **DATA-010** [MVP] Let backups age out within a documented window of ≤35 days, stated in the DPA or privacy notice.
  - *Why:* backups usually can't be selectively edited, so a bounded window is the defensible approach.
  - *Verify:* backup retention settings match the documented window.
  - *Prevents:* indefinite backup retention that defeats erasure.
- **DATA-011** [MVP] Record every erasure in a deletion ledger (identifiers and timestamps, no content), and re-apply the ledger automatically after any restore, before the restored system serves traffic.
  - *Why:* the EDPB's 2026 erasure report found many controllers had no process to stop deleted data returning from backups.
  - *Verify:* the restore runbook includes the ledger replay step, and a restore drill asserts that erased records are absent.
  - *Prevents:* resurrecting deleted tenants or users during DR.
- **DATA-012** [Growth] Add crypto-shredding (destroying per-tenant keys for object storage and classified fields) as an additional erasure path. The key hierarchy is in `security.md`.
  - *Why:* it makes copies you can't reach unreadable. It is industry practice, not something the EDPB has endorsed, so it supplements DATA-008 and never replaces it.
  - *Verify:* key destruction is part of the offboarding runbook, and a shredded tenant's objects are undecryptable.
  - *Prevents:* relying on crypto-shredding alone as "deletion".
- **DATA-013** [Growth] Propagate deletion to subprocessors, track their confirmations, and issue a deletion certificate to the customer.
  - *Why:* the processor chain is part of the controller's obligation, and enterprise customers ask for proof.
  - *Verify:* a per-subprocessor deletion method and a confirmation log; the certificate template exists.
  - *Prevents:* data persisting in an email, support or analytics vendor.
- **DATA-014** [MVP] Never call pseudonymized data "anonymized". Back any anonymization claim with a re-identification analysis.
  - *Why:* weak anonymisation was one of the recurring failures in the EDPB 2025 erasure review; pseudonymised data is still personal data.
  - *Verify:* documents use the correct term; the anonymization method and analysis are recorded.
  - *Prevents:* "we anonymize instead of deleting" being used as an excuse.

### 4.10 Export and portability
- **DATA-015** [MVP] Provide a self-serve full tenant export through UI and API, in open formats (CSV/JSON) with a documented schema. Include attachments, configuration and audit events.
  - *Why:* design for exit (CORE-07); it is the first thing procurement and switching rules ask about.
  - *Verify:* an export endpoint and UI exist; the schema doc is versioned; an export of a seeded tenant contains every entity type.
  - *Prevents:* "email support for a CSV".
- **DATA-016** [Growth] Run large exports asynchronously (Parquet for big tables, delivered to object storage or the customer's bucket), and test that each export is complete.
  - *Why:* synchronous exports time out for large tenants, and an incomplete export is a broken promise.
  - *Verify:* an async job with progress and an expiring link; a completeness test compares counts/checksums or round-trips into an empty tenant.
  - *Prevents:* exports that silently drop tables or truncate.
- **DATA-017** [MVP] When the EU pack is on, support Data Act switching from the first EU customer:
  - at most 2 months' notice;
  - a transition period, about 30 days per secondary sources (re-verify);
  - at least 30 days for data retrieval;
  - machine-readable export plus open interfaces;
  - cost-based switching charges only until 2027-01-12, and none after.

  - *Why:* EU Data Act Chapter VI has applied to SaaS since 2025-09-12 (contract mechanics → `../compliance.md`).
  - *Verify:* contract clause plus export capability plus switching runbook.
  - *Prevents:* lock-in clauses or egress fees that are now unlawful for EU customers.

### 4.11 Analytics and pipelines
- **DATA-018** [MVP] Serve reports from a read replica with statement timeouts, never from the primary, and surface replica lag.
  - *Why:* analytical queries take locks and I/O away from transactional traffic.
  - *Verify:* the reporting code uses the replica DSN and sets `statement_timeout`; lag is shown or alerted.
  - *Prevents:* a customer's big report degrading every tenant.
- **DATA-019** [MVP] [HG-1] Carry `tenant_id` through every analytics, warehouse and export path, and enforce the tenant filter in the query layer (row policies, tenant-scoped views or per-tenant tables). Prove it with an isolation test.
  - *Why:* warehouses and exports are where tenant filters get forgotten, and a leak there is a cross-tenant breach.
  - *Verify:* an automated test queries as tenant A and asserts zero tenant B rows in every report/export path.
  - *Prevents:* a "global" dashboard query that is embedded per tenant.
- **DATA-020** [Growth] Feed customer-facing analytics through CDC or outbox events into an OLAP store or warehouse. Propagate deletes (tombstones) so erasure reaches analytics. Outbox mechanics → `backend.md`.
  - *Why:* it separates workloads without dual writes and keeps erasure end-to-end.
  - *Verify:* the pipeline design shows the delete path; a test tenant's erasure removes its rows downstream.
  - *Prevents:* analytics copies that never forget.
- **DATA-021** [Growth] Version event and CDC schemas as data contracts, with a breaking-change check in CI.
  - *Why:* expand/contract migrations (`backend.md`) can still break downstream consumers.
  - *Verify:* a schema registry or versioned schema files, plus a compatibility check job.
  - *Prevents:* a silent analytics outage after a column rename.
- **DATA-022** [Enterprise] Adopt an open table format (Iceberg v3) when engine portability or customer data sharing matters.
  - *Why:* open formats avoid warehouse lock-in, and v3 deletion vectors make row-level deletes practical.
  - *Verify:* an ADR citing the portability or sharing need; erasure is tested on the table format.
  - *Prevents:* a lakehouse adopted because it is fashionable rather than needed.
- **DATA-023** [Growth] Introduce Kafka (or a similar log) only when replay, fan-out or log retention requires it. Otherwise use the outbox plus a managed queue.
  - *Why:* earned complexity (CORE-03); a streaming cluster is a standing operational cost.
  - *Verify:* an ADR citing the trigger.
  - *Prevents:* a 5-person team running Kafka for 10 messages/s.

## 5. If the product has AI features

- **DATA-024** [MVP] Put embeddings, vector indexes, prompts, completions and AI logs in the data map. Classify them as derived from their source, and include them in erasure and export scope, in tenant-partitioned namespaces (CORE-09).
  - *Why:* embeddings can be inverted toward their source text, so they are personal data whenever the source is.
  - *Verify:* erasing a test tenant removes its vectors; the export includes AI-generated artifacts the tenant owns.
  - *Prevents:* a vector store that never forgets.
- **DATA-025** [MVP] Document each model provider's data retention, choose zero or limited retention where the provider offers it, and list the provider as a subprocessor.
  - *Why:* buyers' AI questionnaires ask about retention and human access first.
  - *Verify:* the provider settings are recorded; the subprocessor list includes the provider.
  - *Prevents:* prompts holding customer data retained by a third party without disclosure.
- **DATA-026** [MVP] Exclude customer data from training, fine-tuning and evaluation datasets unless the tenant has explicitly opted in. Record opt-in and make it revocable.
  - *Why:* this is CORE-09's default, and opt-out training carve-outs are a known red flag for buyers.
  - *Verify:* dataset build jobs filter on the opt-in flag; revocation triggers removal.
  - *Prevents:* training on customer data by accident through logs.
- **RES-036** [Growth] Include RAG indexes and vector stores in the DR plan: back them up, or rebuild them from the source of truth. Count the measured rebuild time toward RTO.
  - *Why:* a restored DB with an empty vector index is a partial outage.
  - *Verify:* the restore drill covers AI retrieval; the rebuild time is logged.
  - *Prevents:* AI features silently returning nothing after DR.
- **RES-037** [Growth] Give each AI provider dependency an explicit timeout, a fallback (degrade or disable the feature, keep the core path) and a documented fail mode.
  - *Why:* model APIs have their own outages and rate limits.
  - *Verify:* the dependency inventory entry, plus a test with the provider unavailable.
  - *Prevents:* a third-party model outage taking down core workflows.

## 6. Slop detector (Audit mode signals)

Audit mode treats every hit as a lead only, and confirms it by reading the code before reporting.

| Signal (grep pattern / file / config) | Suggests | Rule | Confirm by |
|---|---|---|---|
| `fetch(` with no `signal`/`AbortSignal.timeout`; `axios.create(` with no `timeout`; `requests.(get\|post)(` with no `timeout=`; Go `http.DefaultClient` / `http.Client{}` with no `Timeout` | Missing timeouts | RES-006 | Check client construction and wrappers |
| `retry`/`retries`/`backoff` with a constant delay and no `jitter`/`random` | Retry storms | RES-007, RES-008 | Read the retry config and whether it is on a sync path |
| Retry config at several layers (SDK + HTTP wrapper + job runner) | Retry amplification | RES-009 | Trace one call path end to end |
| Health handler (`/health`, `/healthz`, `/ready`) that queries the DB or calls third parties, used by the LB | Deep health checks | RES-015 | Check LB/orchestrator probe config |
| `backup_retention_period = 0`, `skip_final_snapshot = true`, PITR disabled, `deletion_protection = false` | No or weak backups | RES-021 | IaC for every stateful store |
| No restore job, script or drill log anywhere; "restore" absent from runbooks | Backups never proven | RES-022 | Ask for out-of-repo restore evidence before concluding |
| Snapshots with no cross-region/cross-account copy rule; vault without lock | Backups share the production blast radius | RES-023, RES-024 | IaC backup plans |
| "99.99" in SLA, docs or marketing with a single-region IaC | Unsupportable promise | RES-004, RES-029 | Count regions in IaC; look for a failover runbook |
| Single-AZ subnets/instances; DB without HA | No AZ resilience | RES-016 | IaC network and DB config |
| Report/analytics code using the primary DSN; no `statement_timeout` | OLTP harmed by analytics | DATA-018 | Trace the reporting module's DB connection |
| Export/report SQL with no tenant predicate; warehouse tables without `tenant_id` | Cross-tenant analytics leak | DATA-019 | Read queries and warehouse views |
| `deleted_at`/`is_deleted` with no purge job; a "delete account" endpoint that only updates a flag | Soft delete passed off as erasure | DATA-009 | Search for purge jobs and schedules |
| Erasure code that touches only the primary DB | Partial erasure | DATA-008 | Compare against the data map |
| Restore runbook with no deletion-ledger replay | Deleted data can come back | DATA-011 | Read `dr-plan.md` / restore scripts |
| `console.log(req.body)`, `logger.info(user)`, logging `authorization`/`cookie`/`email` | PII or secrets in telemetry | DATA-004 | Read the logger config and redaction |
| `pg_dump` / snapshot restore from prod into staging or preview | Production PII in non-prod | DATA-005 | Read scripts and CI jobs |
| No export endpoint/job; export limited to one entity type | No exit path | DATA-015 | API routes and UI |
| Kafka cluster in IaC with a handful of topics and a small team, and no ADR | Unearned complexity | DATA-023 | Ask for the trigger |
| Circuit breaker created with no fallback handler | Cargo-cult breaker | RES-010 | Read the breaker usage |

## 7. Artifacts

| Artifact | Tier | Template | Acceptance criteria |
|---|---|---|---|
| SLOs per journey and service tiering matrix | MVP | `../templates/nfr-slo.md` | Every critical journey has an SLI, a target and a window; every component has SLO/RTO/RPO |
| DR plan: backup policy, restore runbook, drill log | MVP | `../templates/dr-plan.md` | Exact commands and owners; at least one logged drill with measured RPO/RTO; ledger replay step |
| SLA document mapped to SLOs | Growth | `../templates/nfr-slo.md` (SLA section) | SLA below SLO; composite dependency availability shown; credits defined |
| Dependency inventory | Growth | `../templates/dr-plan.md` (dependencies) | Timeout, retry, fallback, fail mode and owner per dependency; hidden regional dependencies listed |
| Failure model | Growth | `../templates/dr-plan.md` (failure model) | Covers AZ, cell and region loss plus top dependencies; each row has a mitigation or risk entry |
| Load test plan and results | Growth | none (store with `nfr-slo.md`) | Tenant-mix scenarios; results compared to NFRs; re-run quarterly |
| Game-day / DR drill log | Growth / Enterprise | `../templates/dr-plan.md` (drill log) | Scenario, hypothesis, measured numbers, findings and owners |
| Data map and classification register | MVP | none (`docs/architecture/data-map.md`) | Every store in IaC is present, with class, tenant scoping, region, retention, subprocessor |
| RoPA | Growth | none | Derived from the data map; dated |
| Retention schedule | MVP | none (section of `data-map.md`) | Each class has a period and basis; enforcing job named |
| Erasure runbook and deletion ledger design | MVP | none (section of `dr-plan.md`) | Enumerates all stores; test-tenant erasure passes; ledger replay automated |
| Export specification | MVP | none | Formats, schema version, completeness test, SLA for large exports |
| Analytics architecture and tenant-isolation proof | Growth | `../templates/adr-madr.md` | Isolation test exists and passes; delete propagation shown |
| ADRs for SLA ladder, topology, erasure, analytics, streaming | MVP+ | `../templates/adr-madr.md` | Each cites the trigger or default it follows |

## 8. Dated facts

- **Downtime budgets:** 99.99% ≈ 52.6 min/yr; 99.9% ≈ 8.77 h/yr; 99.5% ≈ 1.83 days/yr. This is arithmetic, not a dated fact.
- **AWS *Multi-Region Fundamentals*** (revised as of 2025-09): most availability and continuity goals can be met in one region; hot standby costs about 2× a single region; example tiers are Platinum (RTO 15 min, RPO 5 min), Gold (RTO 15 min–6 h, RPO 2 h) and Silver (RTO 6 h–days, RPO 24 h).
- **AWS ORR question bank** (whitepaper 2022-06-30): synchronous dependencies retry once then fail; async uses backoff with jitter; explicit SDK timeouts; statically stable on AZ loss; shift traffic from an AZ within 15 min; quarterly load tests with tenant mixes.
- **AWS us-east-1, 2025-10-19/20:** a latent race in DynamoDB's DNS automation produced an empty regional endpoint record; impact cascaded into EC2 launches and NLB health checks for about 14–15 h (as of 2025-10). The remediation wording comes from a secondary (InfoQ) summary [unverified against AWS's page].
- **Google Cloud, 2025-06-12:** a Service Control change shipped without a feature flag or error handling; blank policy fields replicated globally; restarts lacked randomized backoff and overloaded Spanner; the status dashboard went down (as of 2025-06).
- **Cloudflare, 2025-11-18:** a generated feature file doubled in size, exceeded a hard-coded 200-feature limit, and an `unwrap()` panicked, impairing the network for about 6 h. A second config-change outage on 2025-12-05 lasted about 25 min. "Code Orange: Fail Small" was announced 2025-12-19 and completed in 2026-05 (as of 2026-05).
- **Azure Front Door, 2025-10-29:** a tenant config change bypassed safety validation through a deployment-system defect [final PIR wording unverified].
- **Google SRE rule of thumb:** keep retries at or below about 10% of requests (retry budget).
- **Kafka:** 4.0 (2025-03-18) removed ZooKeeper, so KRaft is the only mode; share groups became production-ready in 4.2 (2026-02); 4.3 is current (as of 2026-12).
- **Debezium:** moved to the Commonhaus Foundation in 2025, and requires Java 17+ (as of 2026-01).
- **Apache Iceberg v3:** spec ratified in 2025 (deletion vectors, row lineage); AWS support from 2025-11; BigQuery supports deletion vectors but not row lineage (as of 2026-12).
- **pg_lake** (Postgres writing Iceberg tables directly) was open-sourced by Snowflake in 2025-11.
- **EDPB erasure report:** the CEF 2025 report on the right to erasure was adopted 2026-02-10, covering 32 DPAs and 764 controllers. Recurring failures include deletion in backups and reliance on weak anonymisation; many controllers had no process to stop deleted data being restored. The 2026 CEF topic is transparency (as of 2026-02).
- **EU Data Act, Chapter VI**, applies to SaaS from 2025-09-12:
  - At most 2 months' notice; at least 30 days for data retrieval.
  - Switching and egress charges are banned from 2027-01-12; until then only at cost.
  - The ~30-day transition figure comes from secondary sources [unverified against the Act text] (as of 2026-07).
- **EU Cyber Resilience Act:** reporting obligations from 2026-09-11, full obligations from 2027-12-11. Whether pure SaaS is in scope needs legal review [unverified] (as of 2026-12).

## 9. Sources

- https://docs.aws.amazon.com/prescriptive-guidance/latest/aws-multi-region-fundamentals/fundamental-1.html — RTO/RPO/SLA tiers; when multi-region is justified (~2× cost).
- https://docs.aws.amazon.com/wellarchitected/latest/operational-readiness-reviews/appendix-b-example-orr-questions.html — concrete resilience questions (retries, timeouts, static stability, AZ evacuation).
- https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/ — timeout, retry and jitter rules.
- https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/reducing-scope-of-impact-with-cell-based-architecture.html — cells, routers, wave deployments.
- https://aws.amazon.com/message/101925 — AWS Oct 2025 DynamoDB DNS post-event summary.
- https://status.cloud.google.com/incidents/ow5i3PPK96RduMcb1SsW — Google Cloud June 2025 incident report (flags, fail-open, backoff, independent comms).
- https://blog.cloudflare.com/18-november-2025-outage/ — generated config treated as trusted input.
- https://blog.cloudflare.com/fail-small-resilience-plan/ — staged config rollouts, kill switches, break-glass.
- https://sre.google/workbook/alerting-on-slos/ — SLO practice (alerting itself → `devops-sre-orr.md`).
- https://www.edpb.europa.eu/system/files/2026-02/edpb_cef-report_2025_right-to-erasure_en.pdf — erasure and backup enforcement findings.
- https://www.dlapiper.com/en/insights/publications/law-in-tech/2026/cloud-exit-under-the-eu-data-act — Data Act switching mechanics.
