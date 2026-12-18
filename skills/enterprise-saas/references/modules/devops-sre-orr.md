# DevOps, SRE & Production Readiness — module `devops-sre-orr` (rule prefixes `OPS`, `SRE`, `ORR`)

> Load when the request involves infrastructure as code, accounts and environments, CI/CD and releases, config or
> feature-flag rollout, CI hardening, observability, SLO alerting, on-call and incidents, status pages, DORA,
> operational readiness reviews (ORR/PRR), launch checklists, or cost per tenant.
> Assumes `../../SKILL.md` is loaded (HG-1..4, CORE-01..12, tiers, severity scale).

## Contents
1. Scope · 2. Discovery deep-dive · 3. Decisions · 4. Rules by tier · 5. If the product has AI features ·
6. Slop detector · 7. Artifacts · 8. Dated facts · 9. Sources

## 1. Scope

**Covers:** `OPS` = IaC and state, landing zone, environments, compute, CI/CD and releases, CI hardening (where the
supply-chain policy is implemented), config and flag rollout (CORE-06), change management, FinOps. `SRE` = telemetry,
SLO alerting, on-call, incidents, status page, DORA, ops review. `ORR` = the readiness-review process.

**Does not cover:** SLO/SLA targets, DR, backups, timeouts/retries, load-test design → `resilience-data.md` ·
supply-chain policy, vuln SLAs, secrets policy → `security.md` · migration rules → `backend.md` · per-tenant quotas
and pricing → `tenancy-billing.md` · compute or cloud choice → `../stack-selection.md`.

## 2. Discovery deep-dive

| # | Question | Why it matters | Default if unanswered |
|---|---|---|---|
| 1 | Which cloud(s) and how many accounts/projects/subscriptions exist today? | Splitting prod out later is a re-platform | One account → split prod/non-prod now (OPS-007) |
| 2 | Does anyone run Kubernetes in production today? Is there a platform team? | K8s without a platform team is pure overhead | No → managed containers (OPS-013) |
| 3 | Is infrastructure in IaC today? Which tool? Where is the state? | Drift and click-ops block SOC 2 change evidence | Partial → OpenTofu, remote state (OPS-001..003) |
| 4 | How often do you deploy, and how long does a rollback take? | Baseline for DORA and the release gates | Unknown → measure before setting targets |
| 5 | What does telemetry look like? Do logs and traces carry the tenant ID? | Without it you can't answer "is tenant X down?" | No → OTel + `tenant.id` (SRE-001..002) |
| 6 | Who is paged today, how, and under what contractual SLA or response times? | Sets the on-call tier | Founders, no SLA → MVP ladder (SRE-011) |
| 7 | Customer commitments: change windows, dedicated deployments, incident-notification clauses? | These become release and comms constraints | None yet |
| 8 | Which CI platform is used? Are artifacts published (npm, images, SDKs)? | Decides which hardening rules apply | GitHub Actions; examples translate to GitLab CI and others |

## 3. Decisions

### 1. IaC tool (decision 8.1)
- **Default:** **OpenTofu** (MPL-2.0, CNCF Sandbox).
- **Deviate when:** Terraform is already the org standard (fine; check its BSL licence if you sell infrastructure
  automation) · the team wants general-purpose languages → Pulumi · AWS-only and committed → AWS CDK · building a
  Kubernetes control-plane platform → Crossplane. **Never** start on CDK for Terraform (archived 2025-12-10).
- **Late cost:** migrating state between tools, stack by stack, so pick once per org. **ADR:** yes.

### 2. Compute platform
- **Default:** OCI images on managed or serverless containers (AWS ECS Fargate / GCP Cloud Run / Azure Container Apps).
- **Deviate when:** many services **and** a platform team, or deploys into customer clouds/on-prem → Kubernetes
  (EKS / GKE / AKS) driven by GitOps.
- **Late cost:** low if apps stay 12-factor with OCI images; early Kubernetes costs permanent ops headcount.
  **ADR:** yes, citing the trigger (CORE-03).

### 3. Account / landing-zone structure
- **Default:** MVP: separate prod and non-prod accounts plus a log archive. Growth: full landing zone (security/audit,
  shared services, log archive, per-environment workload accounts).
- **Deviate when:** silo/dedicated tenants need their own account (Enterprise, OPS-009).
- **Late cost:** splitting a shared account later re-platforms networking, IAM and data. **ADR:** yes.

### 4. Environment strategy
- **Default:** dev/staging/prod from the same modules; per-PR ephemeral previews on synthetic data (Growth);
  per-tenant environments only for contracted dedicated tiers, from the same module.
- **Deviate when:** customers or regulators require a dedicated pre-prod (Enterprise, priced in).
- **Late cost:** drifted environments make staging evidence meaningless. **ADR:** no (standard).

### 5. Release strategy
- **Default:** trunk-based, build once, promote the same digest → canary/blue-green with automated SLO rollback
  (Growth) → waves by cell/region (Enterprise).
- **Deviate when:** contractual change windows for dedicated tenants add a schedule, not a different pipeline.
- **Late cost:** long-lived release branches make every release a merge project. **ADR:** no.

### 6. Config and data change rollout (decision 8.2, CORE-06)
- **Default:** MVP config in version control, schema-validated, size-limited → Growth staged rollout plus kill switches
  for config and flags → Enterprise health-gated progressive rollout plus last-known-good fallback.
- **Deviate when:** never downward; a config push is a deployment.
- **Late cost:** a global outage from a "harmless" config file, the shared root cause of the 2025 Google Cloud (Jun),
  AWS (Oct) and Cloudflare (Nov/Dec) outages. **ADR:** no (principle).

### 7. Observability backend
- **Default:** instrument with OpenTelemetry and route through the OTel Collector to any backend.
- **Deviate when:** vendor-specific features are needed; fine as long as the instrumentation stays OTel.
- **Late cost:** re-instrumenting every service when a vendor or its pricing changes. **ADR:** yes (backend choice).

### 8. ORR cadence and gating (decision 8.3)
- **Default:** light ORR at Architecture; **blocking** ORR before GA and before any new Enterprise-tier capability;
  re-run quarterly and after every Sev-1; every postmortem adds a question.
- **Deviate when:** never looser; tighten (more reviewers, more often) when the incident rate rises.
- **Late cost:** launching blind to your failure modes, so the first enterprise outage becomes the ORR. **ADR:** no.

### 9. On-call and incident ladder (decision 8.4)
- **Default:** MVP named on-call, pages only on SLO burn, every page has a runbook, status page off-stack → Growth
  rotation, severity matrix, IC + comms roles, blameless postmortems → Enterprise 24×7, customer RCA ≤5 business days,
  per-tenant incident notices.
- **Deviate when:** a contract commits to tighter response times; staff and price them first.
- **Late cost:** an SLA you cannot staff becomes a stream of service credits. **ADR:** no (lives in the incident plan).

## 4. Rules by tier

### 4.1 Infrastructure as code and state
- **OPS-001** [MVP] Define all cloud infrastructure in IaC (default OpenTofu). No console click-ops in prod
  except a logged break-glass path.
  - *Why:* reproducibility, a dedicated SKU built from the same modules (CORE-05), and SOC 2 change-management evidence.
  - *Verify:* a scheduled `tofu plan` (or `terraform plan`) on prod shows no drift; cloud audit logs show no
    console writes in prod outside break-glass sessions. *Prevents:* snowflake environments; "staging differs from prod".
- **OPS-002** [MVP] Keep state remote, locked, encrypted and access-restricted. Never use local state, and never
  commit `*.tfstate`.
  - *Why:* state holds secrets and resource IDs, and concurrent applies corrupt it.
  - *Verify:* a `backend` block exists; the state bucket/container is encrypted and versioned with locking; there is
    no `*.tfstate` in git history. *Prevents:* leaked state, and two engineers applying at once.
- **OPS-003** [MVP] Plan in the PR; apply only from the pipeline, using the reviewed plan. Nobody applies from a
  laptop.
  - *Why:* the reviewed change must be the applied change, and laptops are not an audit trail.
  - *Verify:* CI posts the plan on the PR and applies on merge through an OIDC role; humans hold no standing prod
    write credentials. *Prevents:* "I just ran apply locally".
- **OPS-004** [MVP] Commit `.terraform.lock.hcl`, pin provider and module versions, and never auto-upgrade
  providers. Upgrades arrive as reviewed PRs.
  - *Why:* the HashiCorp CI compromise of Dec 2026 targeted provider repositories (no compromised release found as
    of 2026-12-09; final status unverified).
  - *Verify:* the lockfile is tracked and not in `.gitignore`; no `>=` or unpinned `version` constraints; the
    dependency bot opens PRs instead of auto-merging them. *Prevents:* a poisoned provider arriving silently through `init -upgrade`.
- **OPS-005** [Growth] Mirror providers and modules into an internal registry/mirror, with checksums verified.
  - *Why:* this removes the live dependency on upstream at apply time and lets you pause intake during an
    ecosystem compromise.
  - *Verify:* the CLI config points to the mirror; `init` fails on a checksum mismatch. *Prevents:* outages and compromises that come from the upstream registry.
- **OPS-006** [Growth] Keep a versioned internal module library, reused across every environment and every
  dedicated tenant, and run policy-as-code checks on every plan.
  - *Why:* one module set means dedicated tenants don't fork (CORE-05), and policies catch public buckets and open
    security groups before apply.
  - *Verify:* environment directories contain only module calls plus variables; the policy check (e.g.
    OPA/Conftest or an IaC scanner) is a required CI status. *Prevents:* `prod/` and `staging/` being copy-pasted trees that drift apart.

### 4.2 Landing zone and environments
- **OPS-007** [MVP] Separate prod from non-prod at the account/project/subscription boundary, and send audit logs to
  a separate log-archive account with write-once retention.
  - *Why:* non-prod credentials must not be able to reach prod, and an attacker in prod must not be able to delete
    the evidence.
  - *Verify:* the org structure shows distinct accounts; cross-account trust is explicit; log buckets use object
    lock or an immutability policy. *Prevents:* one leaked dev key exposing production.
- **OPS-008** [Growth] Run a full landing zone: security/audit account, shared services, log archive and
  per-environment workload accounts, with guardrails (AWS SCPs / GCP org policies / Azure Policy).
  - *Why:* this is the account structure enterprise security reviews expect, and splitting later is a re-platform.
  - *Verify:* the account map in the repo matches the org; guardrails deny disabling audit logs and creating public
    storage. *Prevents:* everything living in one account forever.
- **OPS-009** [Enterprise] Provision per-tenant accounts/projects **only** for silo or dedicated tenants, through
  the control plane, from the same modules, with a documented cap on how many versions run at once.
  - *Why:* dedicated tiers are SKUs, not forks (CORE-05; decision 6.3 in `tenancy-billing.md`).
  - *Verify:* provisioning is a control-plane workflow; the dedicated-deployment version report shows N ≤ the cap. *Prevents:* "Customer X's environment" running a 9-month-old hand-patched build.
- **OPS-010** [MVP] Build dev, staging and prod from the same modules and the same artifact; they may differ only in
  variables.
  - *Why:* parity is what makes staging evidence mean something.
  - *Verify:* a diff of environment configs shows only sizing, endpoints and secrets references. *Prevents:* bugs that only exist in prod.
- **OPS-011** [MVP] Never put production personal data into non-production. Seed with synthetic or fixture data;
  masked copies need a documented approval and an expiry.
  - *Why:* GDPR purpose limitation, and non-prod is the least-guarded copy of your data.
  - *Verify:* there are no scripts that restore prod dumps into staging or previews; seed scripts exist. *Prevents:* a breach of the staging database being a breach of customer data.
- **OPS-012** [Growth] Give every PR an ephemeral preview environment with a TTL and automatic teardown on
  merge/close.
  - *Why:* realistic review without shared staging contention; TTLs stop cost leaks.
  - *Verify:* the preview workflow creates and destroys the environment; a scheduled job reaps any older than the
    TTL. *Prevents:* orphaned preview stacks billing for months.

### 4.3 Compute and runtime
- **OPS-013** [MVP] Ship OCI images to managed or serverless containers and keep apps 12-factor. Adopt Kubernetes
  only on a recorded trigger.
  - *Why:* earned complexity (CORE-03); a 3–15 person team should spend its time on the product.
  - *Verify:* the compute ADR names the trigger if Kubernetes is used; config comes from the environment and secret
    manager, never baked into images. *Prevents:* Kubernetes for a three-person team.
- **OPS-014** [MVP] Build minimal, immutable images: base image pinned by digest, no `:latest`, a non-root user, a
  distroless or minimal base; rebuild on base-image CVEs within the SLA in `security.md`.
  - *Why:* smaller attack surface, and reproducible deploys.
  - *Verify:* Dockerfiles use `FROM …@sha256:`, a `USER` that isn't root, and no `:latest` in manifests. *Prevents:* "latest" silently changing under you; containers running as root.
- **OPS-015** [Growth] If you run Kubernetes, GitOps (Argo CD or Flux) is the only write path to clusters. No manual
  `kubectl apply` in prod.
  - *Why:* "GitOps plus hand fixes" is drift with extra steps.
  - *Verify:* cluster RBAC gives humans read-only access plus break-glass; the GitOps tool reports Synced and
    Healthy. *Prevents:* undocumented hotfixes that get reverted on the next sync.

### 4.4 CI/CD and release
- **OPS-016** [MVP] Use trunk-based development with short-lived branches. Required checks block merge: tests
  (including the cross-tenant suite from HG-1), SAST, SCA, secret scanning, and a frozen-lockfile install.
  - *Why:* small batches cut change-fail rate, and the hard gates need CI enforcement to be real.
  - *Verify:* branch protection lists the required statuses; CI installs with `npm ci`, `pnpm install
    --frozen-lockfile` or an equivalent. *Prevents:* long-lived release branches; hard gates that are only enforced by convention.
- **OPS-017** [MVP] Build once and promote the same image digest through every environment. Deploy manifests
  reference digests, not tags.
  - *Why:* what you tested is what you ship.
  - *Verify:* each environment's deployment records the same `sha256` digest for a given release. *Prevents:* separate builds per environment drifting apart.
- **OPS-018** [MVP] Make every deploy reversible within minutes: roll back the app to the previous digest; run DB
  migrations as a separate pipeline step before the app deploy, keep them N-1 compatible, and roll the schema
  forward. Migration rules live in `backend.md`.
  - *Why:* app rollback is only safe when the previous version still works against the current schema.
  - *Verify:* the rollback has been rehearsed (a logged drill or a past use); the pipeline has a distinct migrate
    stage; the migration PR template asks "is this compatible with N-1?". *Prevents:* rollbacks that crash on a renamed column.
- **OPS-019** [Growth] Use progressive delivery: canary or blue/green, with automated rollback on SLO/error metrics
  before full rollout.
  - *Why:* AWS ORR expects automated rollback before an SLA breach, and DORA 2025 found AI-assisted teams ship more
    *and* break more.
  - *Verify:* the deploy config defines the analysis metrics and abort thresholds; a recent rollback was triggered
    automatically, or a drill shows it would be. *Prevents:* "deploy, watch Slack, hope".
- **OPS-020** [Enterprise] Deploy in waves by cell and region (one cell first), with bake times between waves;
  honour contractual change windows for dedicated tenants.
  - *Why:* this bounds the blast radius to one cell (cell-based architecture; Cloudflare's "Fail Small" programme).
  - *Verify:* the pipeline defines its waves; the release log shows cell order and the bake intervals. *Prevents:* a global, simultaneous rollout of a bad build.
- **OPS-021** [MVP] Every change to code, config, infrastructure or ops tooling is peer-reviewed by someone other
  than its author, and enforced by branch protection.
  - *Why:* SOC 2 change-management evidence (CC8), and AWS ORR's "reviewed by someone other than the author".
  - *Verify:* branch protection requires at least one approving review and dismisses stale approvals; admins cannot
    bypass it, or bypasses are alerted. *Prevents:* self-merged changes to prod; un-reviewed config pushes.

### 4.5 CI hardening (implements the policy in `security.md`)
- **OPS-022** [MVP] Pin third-party CI actions by full commit SHA, enforce it with org policy, and use workflow
  lockfiles where the platform supports them (GitHub GA 2026-10-28).
  - *Why:* in tj-actions/changed-files (CVE-2025-30066, Mar 2025) the attackers rewrote version tags.
  - *Verify:* every `uses:` points at a 40-character SHA; the org policy blocks unpinned actions. *Prevents:* `uses: some/action@v3` pulling in attacker code.
- **OPS-023** [MVP] Give workflow tokens least privilege: read-only by default (`contents: read`), elevated per job
  only where needed.
  - *Why:* a compromised step can only do what the token allows.
  - *Verify:* a top-level `permissions:` block exists and no workflow uses `write-all`. *Prevents:* a lint step that is able to push to main or publish packages.
- **OPS-024** [MVP] Never run untrusted PR code with access to secrets: no `pull_request_target` (or `workflow_run`)
  job that checks out the PR head, and no secrets for fork PRs.
  - *Why:* s1ngularity (Nx, 2025-08-26) stole a publish token exactly this way.
  - *Verify:* search the workflows for `pull_request_target` together with `ref: ${{ github.event.pull_request.head`. *Prevents:* a fork PR exfiltrating your publish and deploy credentials.
- **OPS-025** [MVP] Federate CI to the cloud with OIDC, using roles scoped by repository, branch and environment.
  Store no long-lived cloud keys in CI secrets.
  - *Why:* static keys leak and never expire.
  - *Verify:* there are no `AWS_SECRET_ACCESS_KEY`, `GOOGLE_CREDENTIALS` or `AZURE_CLIENT_SECRET` style secrets; the
    trust policies restrict `sub` claims. *Prevents:* a leaked CI secret becoming a cloud takeover.
- **OPS-026** [Growth] Treat runners and caches as attack surface: release and publish jobs run on isolated runners,
  with no cache shared between untrusted and release workflows.
  - *Why:* Mini Shai-Hulud / TanStack (2026-05-11) poisoned the Actions cache and lifted an OIDC token from runner
    memory, and the resulting packages carried *valid* provenance.
  - *Verify:* release workflows use dedicated cache keys or none; they run on separate runner groups. *Prevents:* a PR-triggered job planting artifacts that the release job then ships.
- **OPS-027** [Growth] The release pipeline produces an SBOM (SPDX or CycloneDX), a signed artifact (e.g. keyless
  cosign) and build provenance (SLSA L2), per the supply-chain policy in `security.md`.
  - *Why:* buyers ask for an SBOM on request, and signing is what makes deploy-time verification possible later.
  - *Verify:* release assets include the SBOM and signature; `cosign verify` (or an equivalent) passes. *Prevents:* "we can't tell you what's in the build".
- **OPS-028** [Enterprise] Verify signatures and provenance at deploy or admission time, and refuse unsigned or
  unattested artifacts (SLSA L3 build).
  - *Why:* signing without verification is decoration.
  - *Verify:* an admission policy or deploy step rejects a test image that isn't signed. *Prevents:* a registry compromise pushing straight to prod.

### 4.6 Config, flags and change (CORE-06)
- **OPS-029** [MVP] Keep all runtime config in version control: generated config, feature definitions,
  allow/deny lists, rate-limit tables. Validate it against a schema and enforce size limits in CI and again at
  load time.
  - *Why:* Cloudflare (2025-11-18): a generated feature file doubled, hit a hard limit and caused a global panic.
    Google (2025-06-12): a policy with blank fields replicated globally in seconds.
  - *Verify:* config schemas exist and run as a CI step; loaders validate before applying and reject oversize or
    invalid input with an alert instead of crashing. *Prevents:* unvalidated config as a single point of global failure.
- **OPS-030** [Growth] Roll out config and flag changes in stages (one environment, cell or percentage first), each
  with a kill switch. Never push them globally and instantly.
  - *Why:* the 2025 Cloudflare Dec 5 and Azure Front Door Oct 29 incidents were config changes deployed too widely,
    too fast.
  - *Verify:* the config delivery system records stage progression; kill switches are documented and exercised. *Prevents:* a typo taking down every tenant at once.
- **OPS-031** [Growth] Put risky changes on critical paths (auth, billing, tenancy, request routing) behind a flag
  that defaults to off, with error handling for the new path.
  - *Why:* Google's June 2025 commitment after a new code path shipped with neither a flag nor error handling.
  - *Verify:* PRs touching critical modules reference a flag; the flag defaults are visible in config. *Prevents:* "the new code path only runs in prod, and only for everyone".
- **OPS-032** [Enterprise] Gate progressive config rollout on health, with automatic halt; consumers cache a
  last-known-good config and fall back to it on invalid input.
  - *Why:* this is Cloudflare's "Fail Small" rule: config gets the same health-mediated rollout as software.
  - *Verify:* a deliberately invalid config in staging is rejected and LKG is served; the rollout halts on a health
    regression. *Prevents:* a bad config cascading after detection.
- **OPS-033** [MVP] Evaluate feature flags server-side through an OpenFeature-compatible SDK. Every flag has an owner
  and an expiry date; at Growth, expired flags fail CI. Flags are never authorization (HG-2) or entitlements (see
  `tenancy-billing.md`).
  - *Why:* vendor-neutral flags; stale flags become hidden permanent forks; client-side flags are user-editable.
  - *Verify:* flag definitions carry `owner` and `expires` fields; a CI check lists expired flags; no permission or
    plan check reads a flag. *Prevents:* `if (flags.enterprise)` standing in for an entitlement check.

### 4.7 FinOps
- **OPS-034** [MVP] Tag every resource with `env`, `service` and `cell`, and with `tenant` for dedicated resources.
  Untagged resources fail the policy check.
  - *Why:* you can't allocate cost you didn't label.
  - *Verify:* an IaC default-tags block exists; a policy rule denies untagged creates. *Prevents:* a cloud bill no one can explain.
- **OPS-035** [Growth] Compute cost per tenant monthly: direct costs for dedicated resources, plus shared costs
  allocated by usage drivers. Export cost data in FOCUS format; set budgets and anomaly alerts per account and
  environment.
  - *Why:* the FinOps Foundation recommends cost per tenant as the first unit metric, and FOCUS 1.3 added
    shared-cost splitting (as of 2025-12).
  - *Verify:* a monthly cost-per-tenant report exists; budget alerts are configured. *Prevents:* unprofitable tenants that nobody notices.
- **OPS-036** [Enterprise] Report gross margin per plan and tier, and feed it into pricing reviews (see
  `tenancy-billing.md`).
  - *Why:* enterprise discounts and dedicated SKUs must clear their cost.
  - *Verify:* a margin report by plan exists and is referenced in pricing ADRs. *Prevents:* a dedicated tier sold below its infrastructure cost.

### 4.8 Observability
- **SRE-001** [MVP] Instrument with OpenTelemetry (traces and metrics; logs through OTel where the language SDK's log
  signal is stable, otherwise structured logs correlated by trace ID). Route through the OTel Collector so the
  backend can be swapped.
  - *Why:* OTel graduated in CNCF (2026-05-21) and avoids vendor lock-in. The log signal is still in Development for
    JavaScript and Python (as of 2026-05).
  - *Verify:* services export OTLP; the backend is configured only in the Collector. *Prevents:* re-instrumenting everything to change vendor.
- **SRE-002** [MVP] Put `tenant.id` and the request ID on every span and log line, and propagate them through queues
  and jobs (HG-1, CORE-08).
  - *Why:* incident scoping and enterprise support both start with "which tenants are affected?".
  - *Verify:* sample a trace from an async job and confirm it carries `tenant.id`; the logger's context includes it. *Prevents:* "we can't tell whether customer X was affected".
- **SRE-003** [MVP] Keep metric labels bounded: tier, plan, cell, region, and a top-N tenant label at most. Never use
  `user_id`, `tenant_id` or email as a metric label. Set a cardinality budget per service and use exemplars to link
  metrics to traces.
  - *Why:* unbounded labels blow up cost and break the metrics backend.
  - *Verify:* a label-cardinality report stays within budget; per-tenant questions are answered from traces and
    logs. *Prevents:* a metrics bill that scales with your customer count.
- **SRE-004** [MVP] Scrub personal data and secrets in the Collector (redaction processors), on top of not logging
  them in the first place (data classes are defined in `resilience-data.md`).
  - *Why:* telemetry is a long-retention copy of your data that many people can read.
  - *Verify:* Collector config includes redaction rules; a test event containing an email and a token comes out
    masked. *Prevents:* GDPR deletion requests that can't be honoured because PII sits in logs.
- **SRE-005** [Growth] Provide a per-tenant health view: SLIs by tenant (derived from traces/logs) that answer "is
  tenant X healthy?" without a code change.
  - *Why:* CORE-08; enterprise support and per-tenant incident notices depend on it.
  - *Verify:* support can query error rate and latency for one tenant over 24h in under a minute. *Prevents:* "all green" dashboards while your biggest customer is down.
- **SRE-006** [Growth] Run synthetic canaries on critical journeys from outside your stack, alarming within 5 minutes
  and reporting p50/p99/p99.9. Dashboards also show the health of critical dependencies.
  - *Why:* these are AWS ORR Appendix B expectations; synthetics catch failures that internal metrics miss.
  - *Verify:* the canary configuration and its alarm exist; the dependency panels are on the service dashboard. *Prevents:* learning about an outage from a customer tweet.

### 4.9 SLOs and alerting
- **SRE-007** [MVP] Define an SLO for every critical user journey (sign-in, core workflow, public API, billing
  webhooks) in `nfr-slo.md`: the SLI definition, the target from the ladder in `resilience-data.md`, the window,
  and an error-budget policy. See `../templates/nfr-slo.md`.
  - *Why:* alerts, SLAs and release gates all derive from SLOs.
  - *Verify:* `docs/architecture/nfr-slo.md` lists the journeys with numeric targets and how each is measured. *Prevents:* "we aim for high availability".
- **SRE-008** [MVP] Page only on symptoms, using multi-window burn-rate alerts. For a 99.9% SLO: page at 14.4× burn
  over 1h with a 5m confirming window, page at 6× over 6h/30m, and ticket at 1× over 3d/6h. CPU and memory are
  dashboards or tickets, never pages.
  - *Why:* the Google SRE Workbook parameters catch fast burns quickly and slow burns before the budget is gone,
    without noise.
  - *Verify:* the paging alert rules reference SLO burn rates; there are no paging rules on CPU or memory. *Prevents:* 3 a.m. pages for 80% CPU while users are fine.
- **SRE-009** [MVP] Every paging alert links to a runbook with diagnosis and mitigation steps. Alerts and on-call
  response are exercised in game days (DR game days are in `resilience-data.md`).
  - *Why:* a page without a runbook is a puzzle at 3 a.m.; AWS ORR expects game days to prove that alarms fire and
    reach a human.
  - *Verify:* every alert's annotations include a runbook URL; the game-day log shows alerts firing and being
    acknowledged. *Prevents:* alerts that never fire, or that fire to nobody.
- **SRE-010** [Growth] Enforce the error-budget policy: when the budget is exhausted, feature releases pause for
  reliability work, as signed off by engineering and product.
  - *Why:* without consequences an SLO is a wish.
  - *Verify:* the policy document is signed; the release log shows a freeze during a past budget exhaustion. *Prevents:* shipping features through a reliability crisis.

### 4.10 On-call, incidents and the status page
- **SRE-011** [MVP] Name an on-call owner and a backup, with an escalation path. Pages go to a person, not a channel.
  - *Why:* this is the MVP rung of decision 8.4; unowned alerts are unanswered alerts.
  - *Verify:* the paging tool's schedule and escalation policy exist; a test page was acknowledged. *Prevents:* alerts dumped in a Slack channel that nobody watches at night.
- **SRE-012** [MVP] Host the status page on infrastructure independent of your product's cloud, CDN and DNS, with
  pre-approved message templates (investigating / identified / monitoring / resolved).
  - *Why:* Google's status dashboard went down in the June 2025 outage, and Cloudflare's status-page outage misled
    responders in Nov 2025.
  - *Verify:* the status page's DNS and hosting differ from production's; the templates live in the repo or the
    status tool. *Prevents:* the status page going down along with the product.
- **SRE-013** [Growth] Run an on-call rotation with handoffs and tracked load (pages per shift), and keep a severity
  matrix (Sev-1..4) defined by customer impact and SLA exposure.
  - *Why:* sustainable on-call, and consistent triage.
  - *Verify:* the rotation schedule, the severity matrix in the incident plan, and the page-load report all exist. *Prevents:* one engineer carrying every page; every incident treated as Sev-1.
- **SRE-014** [Growth] Use defined incident roles (incident commander, comms lead, operations/scribe), declare
  incidents with one command, and capture the timeline as you go.
  - *Why:* separating fixing from communicating shortens incidents and makes the RCA possible.
  - *Verify:* the incident plan defines the roles; past incident records show a commander and a timeline. *Prevents:* five people debugging and nobody updating customers.
- **SRE-015** [Growth] Write a blameless postmortem for every Sev-1 and Sev-2 using `../templates/postmortem.md`.
  Action items get owners and due dates and are tracked to closure.
  - *Why:* learning only compounds when the actions close.
  - *Verify:* each postmortem links its action items; the open-action age is reviewed weekly (SRE-020). *Prevents:* the same incident recurring next quarter.
- **SRE-016** [Growth] The incident process has a security-incident branch with legal and notification clocks
  (regulators, controllers and customers, per `../compliance.md` and your contracts).
  - *Why:* breach-notification deadlines run from awareness, not from the end of the investigation.
  - *Verify:* the incident plan names who assesses notification duty and when; contacts for counsel and the DPO are
    listed. *Prevents:* missing a statutory or contractual notification deadline.
- **SRE-017** [Enterprise] Provide 24×7 coverage (follow-the-sun or paid on-call) that meets the contractual
  response times.
  - *Why:* enterprise SLAs promise response times around the clock.
  - *Verify:* the schedule has no coverage gaps; the measured time-to-acknowledge meets the contract. *Prevents:* an SLA signed without anyone to staff it.
- **SRE-018** [Enterprise] Deliver a customer-facing RCA within 5 business days for any incident that breached the
  SLA or affected the customer, and notify the affected tenants directly.
  - *Why:* enterprise contracts and vendor-risk teams expect both.
  - *Verify:* the RCA template and delivery dates are in the incident records; notices are targeted using the
    per-tenant impact data (SRE-005). *Prevents:* a generic status-page blurb standing in for accountability.

### 4.11 DORA and the operations review
- **SRE-019** [Growth] Track DORA's five metrics (change lead time, deployment frequency, failed-deployment recovery
  time, change fail rate, deployment rework rate) per team or service. Never use them to rank individuals.
  - *Why:* DORA 2025 found AI tools amplify whatever delivery system they land in, so measure the system.
  - *Verify:* a DORA dashboard exists, and the metrics appear in the ops review rather than in performance reviews. *Prevents:* gamed metrics; AI throughput gains hiding rising instability.
- **SRE-020** [Growth] Hold a weekly operations review with a fixed agenda: SLO and error-budget status, incidents
  and open actions, alert noise (tune or delete non-actionable pages), top tenant issues, cost anomalies and upcoming
  risky changes.
  - *Why:* this is an AWS ORR expectation, and it is where problems are caught before they become incidents.
  - *Verify:* the review notes are dated weekly, and non-actionable pages trend down. *Prevents:* alert fatigue; postmortem actions rotting.

### 4.12 Operational Readiness Review process
- **ORR-001** [MVP] Run a light ORR at the Architecture phase: failure model, dependencies, tenancy and isolation,
  data protection, observability plan. Record it in `docs/architecture/orr.md`.
  - *Why:* readiness problems are cheapest to fix in design (AWS ORR is used "across the lifecycle").
  - *Verify:* `orr.md` has an Architecture-phase entry with its date and reviewers. *Prevents:* discovering at launch that nothing can be failed over.
- **ORR-002** [MVP] Hold a **blocking** ORR before GA, using `../templates/orr-checklist.md`. Launch is blocked while
  any hard-gate item, or any item rated High or above for the target tier, is open. The sign-off comes from the
  service owner plus an independent reviewer who is not the author (adding the security and on-call leads at Growth).
  - *Why:* this is the Phase 4 exit gate; independent review is what turns "we think so" into evidence.
  - *Verify:* `orr.md` shows the GA review with every blocking item marked Pass, plus the reviewers' names. *Prevents:* "we'll fix it after launch" for things that cause the first outage.
- **ORR-003** [MVP] Score each ORR item as Pass, Fail, N/A (with a reason) or Deferred. Deferred items go into the
  risk register with an owner, a trigger and the tier they are due. **Blocking items cannot be deferred.**
  - *Why:* CORE-11; a deferral that isn't recorded is just an omission.
  - *Verify:* every Deferred item in `orr.md` has a matching entry in `risk-register.md`. *Prevents:* open blocking items quietly reclassified as "later".
- **ORR-004** [MVP] Every ORR answer links its evidence: a test run, dashboard, restore log, runbook or config. A
  "yes" without evidence counts as "no".
  - *Why:* CORE-12; the review is only as good as what it checked.
  - *Verify:* evidence links resolve; spot-check two items per review. *Prevents:* checkbox ORRs.
- **ORR-005** [Growth] Hold a blocking ORR before launching any new Enterprise-tier capability (SSO enforcement,
  SCIM, a dedicated tier, a new region or cell, CMEK, SIEM streaming) and before any major architecture change.
  - *Why:* these capabilities carry new failure modes and contractual exposure.
  - *Verify:* the launch tickets for these capabilities link a passed `orr.md` entry. *Prevents:* the first dedicated tenant also being the first test of dedicated provisioning.
- **ORR-006** [Growth] Re-run the ORR every quarter and after every Sev-1, recording what changed since the last run.
  - *Why:* readiness decays as the system changes, so ORR is continuous, not a launch ceremony.
  - *Verify:* `orr.md` has quarterly entries and post-Sev-1 entries that reference the incident. *Prevents:* a GA-day ORR that describes a system which no longer exists.
- **ORR-007** [Growth] Every postmortem adds or sharpens at least one ORR question.
  - *Why:* AWS builds its ORR questions from its Correction-of-Errors reviews; the checklist should grow out of your
    own incidents.
  - *Verify:* the postmortem template has an "ORR question added" field, and the checklist's changelog references
    the incidents. *Prevents:* repeating a failure mode that was already learned once.
- **ORR-008** [Growth] Make the system production-ready by default: every ORR item that can be automated becomes a
  CI check, a policy-as-code rule or a Build-mode gate (`../modes/build.md`), so the manual ORR shrinks to judgment
  questions.
  - *Why:* Google moved from per-launch reviews to platforms that are production-ready by default; AWS automates ORR
    checks (e.g. with AWS Config).
  - *Verify:* the checklist marks each item as automated or manual, and the share of automated items grows over
    time. *Prevents:* ORRs re-checking by hand what a policy could enforce on every change.

**How to run an ORR.** Copy `../templates/orr-checklist.md` into `docs/architecture/orr.md` (or append a dated
section). Its sections: **A** architecture and dependencies (failure model, dependency inventory, static
stability); **B** tenant isolation and SaaS (cross-tenant tests, noisy-neighbour throttles, per-tenant health view,
single-tenant restore, export, cost per tenant); **C** security (hard gates plus target-tier security rules);
**D** release quality and change management (review, rollback, progressive delivery, config rollout);
**E** observability and alerting (SLOs, burn-rate alerts, runbooks, synthetics); **F** incident management
(on-call, roles, status page); **G** capacity and performance (load tests with tenant mixes); **H** resilience and
DR (backups, restore evidence, drills); **I** data lifecycle (classification, retention, erasure, analytics
isolation); **J** AI features; **K** questions added by postmortems (ORR-007). Walk each
item with the owner, attach evidence, score it (ORR-003), and write blocking items and deferrals back into the risk
register.

## 5. If the product has AI features
- **SRE-021** [MVP] Treat LLM and model providers as dependencies: explicit timeouts, a fallback that degrades the
  feature rather than the product, and their own SLIs (latency, error/timeout rate). The vendor's status page is
  never your only signal.
  - *Why:* model APIs are slow and rate-limited dependencies with their own outages.
  - *Verify:* the AI call sites have timeouts and fallbacks; the dependency dashboard includes the model provider. *Prevents:* an LLM outage taking down unrelated core workflows.
- **SRE-022** [Growth] Record token usage and cost per tenant, feature and model, feeding cost per tenant and the
  spend caps (see `tenancy-billing.md`).
  - *Why:* AI cost is variable and tenant-driven; FOCUS 1.5 added AI token billing (as of 2026-12).
  - *Verify:* token metrics carry tier and feature labels, and per-tenant token totals come from the usage
    ledger/traces, not metric labels. *Prevents:* one tenant's agent loop eating the month's margin unnoticed.
- **OPS-037** [MVP] Ship model, prompt and retrieval-config changes like config (CORE-06): versioned, reviewed and
  staged, with model versions pinned in prod (no floating "latest" alias).
  - *Why:* a silent model upgrade is an untested deployment.
  - *Verify:* model IDs in config are explicit versions; prompt changes go through PRs. *Prevents:* behaviour changing overnight with no diff to point at.
- **OPS-038** [Growth] A regression evaluation suite runs in CI on every prompt or model change and blocks release
  when results drop below the threshold. Results are archived.
  - *Why:* without evals, "it seemed better" is the only quality gate.
  - *Verify:* an eval job exists as a required check, with stored scores per change. *Prevents:* quality regressions found by customers.

## 6. Slop detector (Audit mode signals)

| Signal (grep pattern / file / config) | Suggests | Rule | Confirm by |
|---|---|---|---|
| `uses: [^@]+@v?[0-9]` or `@main` in `.github/workflows/*` | Tag-pinned or branch-pinned actions | OPS-022 | Check it isn't a 40-char SHA |
| `pull_request_target` together with `ref: ${{ github.event.pull_request.head` | Untrusted code with secrets | OPS-024 | Read the job's checkout and secrets use |
| `permissions: write-all`, or no `permissions:` block | Over-privileged token | OPS-023 | Check the org default token permissions |
| `AWS_SECRET_ACCESS_KEY`, `GOOGLE_CREDENTIALS`, `AZURE_CLIENT_SECRET` in workflows | Static cloud keys | OPS-025 | Check whether OIDC is configured instead |
| `npm install` / `pnpm install` without frozen flags in CI | Non-reproducible installs | OPS-016 | Read the CI install step |
| `FROM [^@]*:latest`, or `image: .*:latest` | Mutable images | OPS-014 | Check manifests and Dockerfiles |
| `*.tfstate` in git, or no `backend` block | Local or committed state | OPS-002 | `git log --all -- '*.tfstate'` |
| `.terraform.lock.hcl` missing or listed in `.gitignore` | Unpinned providers | OPS-004 | Check `required_providers` constraints |
| `cdktf` in dependencies | Archived IaC tool | Decision 1 | Read `package.json` / `cdktf.json` |
| Per-environment copies of the same `.tf` resources | Drift-prone environments | OPS-006, OPS-010 | Diff the env dirs |
| `pg_dump` or restore scripts targeting staging from prod | Prod PII in non-prod | OPS-011 | Read the seeding scripts |
| `docker build` in each environment's deploy job | Not build-once | OPS-017 | Compare the digests per environment |
| `kubectl apply` / `kubectl edit` in runbooks or scripts against prod | GitOps bypass | OPS-015 | Check cluster RBAC |
| Alert rules on `cpu`/`memory` with paging severity | Cause-based paging | SRE-008 | Read the alert routing |
| Metric labels `user_id`, `tenant_id`, `email` | Cardinality bomb | SRE-003 | Run a cardinality report |
| Logger context without a tenant field; spans without `tenant.id` | Not tenant-observable | SRE-002 | Sample a trace from a job |
| Status page on the product's domain, CDN or cloud | Correlated failure | SRE-012 | Check its DNS and hosting |
| Config loaded with no schema check (e.g. `JSON.parse(readFileSync(...))` used directly) | Unvalidated config | OPS-029 | Read the loader |
| Flag definitions without owner or expiry | Flag debt | OPS-033 | Read the flag config |
| No `docs/architecture/orr.md`, or no GA entry | No readiness review | ORR-002 | Ask for an ORR held elsewhere |
| Model ID like `*-latest` in prod config | Floating model | OPS-037 | Read the AI config |

## 7. Artifacts

| Artifact | Tier | Template | Acceptance criteria |
|---|---|---|---|
| IaC layout and module standards | MVP | — | All environments built from shared modules; remote state; plan in PR, apply from pipeline |
| Account / landing-zone map | MVP | — | Prod and non-prod separated; log archive is write-once; Growth: guardrails listed |
| Environment matrix | MVP | — | Every environment's purpose, data class (no prod PII outside prod) and parity notes |
| Pipeline spec | MVP | — | Stages, required checks, digest promotion, migration step, rollback procedure, rollback rehearsal date |
| Config and flag rollout policy | MVP→Enterprise | — | Validation and size limits; stages and kill switches (Growth); LKG behaviour (Enterprise) |
| SLO document per critical journey | MVP | `../templates/nfr-slo.md` | Numeric SLI/SLO, window, measurement method, error-budget policy |
| Alert catalogue | MVP | — | Every page is a burn-rate or symptom alert with a runbook link |
| Status-page playbook | MVP | — | Independent hosting; four message templates; owner |
| Incident response plan | Growth | — | Severity matrix, roles, declaration, security branch with notification clocks, customer RCA SLA (Enterprise) |
| Postmortem | Growth | `../templates/postmortem.md` | Timeline, contributing factors, owned and dated actions, ORR question added |
| ORR record (`docs/architecture/orr.md`) | MVP | `../templates/orr-checklist.md` | Date, scope, reviewers, scored items with evidence, deferrals mirrored in the risk register |
| DORA dashboard | Growth | — | All five metrics, per team or service |
| Unit-economics model | Growth (per tenant) / Enterprise (margin per plan) | — | FOCUS-format cost data; allocation method documented |

## 8. Dated facts
- OpenTofu: MPL-2.0, CNCF Sandbox since 2025-04-23; 1.13 released 2026-09-29 (as of 2026-12). Terraform: BSL 1.1,
  IBM-owned since 2025 (as of 2026-12). CDK for Terraform deprecated and archived 2025-12-10. Crossplane v2 2025-08-12,
  CNCF graduated 2025-11-06.
- HashiCorp CI compromise 2026-12-05..07: bot accounts pushed secret-stealing workflows into repos incl. Vault and the
  AWS/Google/Azure providers; no compromised release found as of 2026-12-09. **[unverified: final status]**
- Argo CD v3.3 (2026-02). Flux current version **[unverified]**. OpenFeature CNCF Incubating since late 2023; 2026
  maturity **[unverified]**.
- DORA 2025 report (2025-09-23): five metrics incl. deployment rework rate; seven team archetypes replaced the
  elite/high/medium/low tiers; AI as an amplifier. No 2026 report found (as of 2026-12).
- GitHub Actions (as of 2026-12): SHA-pinning enforcement policy (2025-08-15); `pull_request_target` environment rules
  evaluated against the default branch (2025-12-08); `actions/checkout` v7 refuses fork code in `pull_request_target`
  (2026-06); workflow lockfiles GA (2026-10-28); `pull_request_target` blocked by default in public repos (2026-12-02).
- CI incidents: tj-actions/changed-files CVE-2025-30066 (2025-03, tag rewrite); s1ngularity/Nx (2025-08-26,
  `pull_request_target` injection); Mini Shai-Hulud/TanStack (2026-05-11, cache poisoning plus an OIDC token taken
  from runner memory; packages carried valid provenance).
- OpenTelemetry graduated in CNCF 2026-05-21; logs still Development in JavaScript and Python; profiles public alpha
  since 2026-03 (as of 2026-05).
- SLSA v1.2 (2025-11) added the Source track (as of 2026-12). FOCUS 1.3 (2025-12-05) adds shared-cost splitting;
  FOCUS 1.5 (2026-12-03) adds AI token/model-API billing.
- 2025 outages behind CORE-06: Google Cloud Service Control 2025-06-12 (no flag, no error handling, no randomized
  backoff; status dashboard went down) · AWS us-east-1 DynamoDB DNS automation 2025-10-19..20 · Azure Front Door
  config defect 2025-10-29 **[final PIR wording unverified]** · Cloudflare 2025-11-18 (feature file over its limit,
  then `unwrap()` panic) · Cloudflare 2025-12-05 (config change → "Fail Small").
- Burn-rate parameters (14.4×/1h/5m, 6×/6h/30m, 1×/3d/6h for a 99.9% SLO) are from the Google SRE Workbook (stable).

## 9. Sources
- https://docs.aws.amazon.com/wellarchitected/latest/operational-readiness-reviews/appendix-b-example-orr-questions.html — the concrete ORR question bank
- https://docs.aws.amazon.com/wellarchitected/latest/operational-readiness-reviews/wa-operational-readiness-reviews.html — the ORR mechanism and its lifecycle use
- https://sre.google/sre-book/evolving-sre-engagement-model/ — Google PRR phases; production-ready-by-default platforms
- https://sre.google/sre-book/launch-checklist/ — launch coordination checklist
- https://sre.google/workbook/alerting-on-slos/ — multi-window, multi-burn-rate alerting
- https://status.cloud.google.com/incidents/ow5i3PPK96RduMcb1SsW — Google June 2025 incident report
- https://blog.cloudflare.com/18-november-2025-outage/ — the config-as-input lesson
- https://blog.cloudflare.com/fail-small-resilience-plan/ — staged, health-mediated config rollout
- https://aws.amazon.com/message/101925 — AWS October 2025 post-event summary
- https://dora.dev/dora-report-2025/ and https://dora.dev/guides/dora-metrics/history/ — DORA 2025 and the five metrics
- https://slsa.dev/blog/2025/11/announce-slsa-v1.2 — SLSA v1.2
- https://github.blog/changelog/2025-08-15-github-actions-policy-now-supports-blocking-and-sha-pinning-actions/ — SHA-pinning enforcement
- https://github.blog/changelog/2026-10-28-github-actions-workflow-lockfiles-are-generally-available — workflow lockfiles
- https://nx.dev/blog/s1ngularity-postmortem — the `pull_request_target` attack
- https://opentelemetry.io/status/ and https://opentelemetry.io/blog/2026/profiles-alpha — OTel signal maturity
- https://www.finops.org/insights/introducing-focus-1-5/ — FOCUS 1.5
