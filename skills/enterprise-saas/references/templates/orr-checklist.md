# Operational Readiness Review (ORR) checklist: <product / capability>

> **Sources:** AWS ORR (Appendix B question bank), the Google SRE Production Readiness Review areas, and
> SaaS-specific additions. The process (when it runs, who signs, what blocks) is in `../modules/devops-sre-orr.md`.

**Columns:**
- **Phase:** `design` is checked at Architecture (light ORR). `pre-GA` is checked at the launch gate. `recurring`
  is re-checked quarterly and after every Sev-1.
- **Tier:** the tier at which the item becomes required.
- **Blocking:** at the GA gate, every hard-gate (**HG**) item and every failed item that would be a High or Critical
  finding at the target tier block launch. Blocking items cannot be deferred (ORR-002, ORR-003 in
  `../modules/devops-sre-orr.md`).
- **Status:** `pass` / `fail` / `n/a (reason)` / `deferred (risk-register ID)`. Every `pass` links its evidence; a
  "yes" without evidence counts as `fail`. Prefix the evidence with ⚙ when the check is automated (CI or
  policy-as-code), so the manual share can shrink over time (ORR-008).

Record each run in `docs/architecture/orr.md`: the date, the scope, who reviewed, the result and the open items.

## A. Architecture and dependencies
| # | Item | Phase | Tier | Status | Evidence |
|---|---|---|---|---|---|
| A1 | C4 L1–L2 diagrams are current and show the control plane vs application plane and the tenant-context flow | design | MVP | | |
| A2 | Dependency inventory: every downstream dependency has an explicit timeout, a retry policy (sync: retry once then fail; async: capped backoff + jitter), a fallback, and a fail-open/fail-closed decision | design | MVP | | |
| A3 | No circular dependencies; the cold-start order is documented and tested | pre-GA | Growth | | |
| A4 | A failure model exists per component (failure type → service impact → customer impact), covering loss of an AZ and of a dependency | design | Growth | | |
| A5 | Static stability: losing one AZ needs no new capacity and no control-plane calls (N+1 per AZ) | pre-GA | Growth | | |
| A6 | Traffic can be shifted away from an impaired AZ within 15 min | recurring | Enterprise | | |
| A7 | Hidden regional dependencies (IdP, DNS control plane, CI/CD, secrets, status page) are listed, with a mitigation for each | design | Growth | | |
| A8 | Every escalation of complexity (microservices, Kubernetes, Kafka, multi-region, cells) cites a fired trigger in an ADR (CORE-03) | design | MVP | | |
| A9 | Pre-authentication throttling and request-size limits are enforced before authentication | pre-GA | MVP | | |

## B. Tenant isolation and SaaS
| # | Item | Phase | Tier | Status | Evidence |
|---|---|---|---|---|---|
| B1 | **HG-1:** tenant context comes only from verified credentials and propagates to DB/cache/queue/storage/search/logs | pre-GA | MVP | | |
| B2 | **HG-1:** automated cross-tenant read/write/list tests run in CI for every endpoint and job type | recurring | MVP | | |
| B3 | Postgres RLS is enabled and **forced**, the app role is not the owner and has no BYPASSRLS, and `SET LOCAL` is used per transaction | pre-GA | MVP | | |
| B4 | Per-tenant rate limits exist at the edge or API | pre-GA | MVP | | |
| B5 | Fair-queued background jobs and per-tenant quotas; `statement_timeout` is set | pre-GA | Growth | | |
| B6 | Load test covers the tenant mixes (few huge, many tiny, single-tenant surge) at projected 12-month scale | pre-GA | Growth | | |
| B7 | Per-tenant health view: you can answer "is tenant X OK?" without a code change | recurring | Growth | | |
| B8 | Tenant onboarding and offboarding are automated durable workflows; offboarding produces a deletion certificate | pre-GA | Growth | | |
| B9 | Single-tenant restore has been tested | recurring | Growth | | |
| B10 | Tenant export (full, open formats, API) has been tested on the largest tenant | pre-GA | Growth | | |
| B11 | Cost per tenant is measurable | recurring | Growth | | |
| B12 | The tenant placement (pool/bridge/silo) move procedure is documented and has been rehearsed once | recurring | Enterprise | | |

## C. Security
| # | Item | Phase | Tier | Status | Evidence |
|---|---|---|---|---|---|
| C1 | **HG-2:** every route, action, job and webhook handler calls server-side `check()`; deny by default; fails closed | pre-GA | MVP | | |
| C2 | **HG-2:** no tokens in browser storage; session cookies are `HttpOnly; Secure; SameSite` | pre-GA | MVP | | |
| C3 | **HG-4:** the audit event catalog is implemented; the app role cannot UPDATE or DELETE audit rows | pre-GA | MVP | | |
| C4 | Threat model is current for every data flow added since the last ORR | recurring | MVP | | |
| C5 | Secrets live in a secret manager; CI uses OIDC with no static cloud keys; secret scanning with push protection is on | pre-GA | MVP | | |
| C6 | Supply-chain baseline: frozen lockfile, release-age cooldown, script allowlist, SHA-pinned actions | pre-GA | MVP | | |
| C7 | Vulnerability fix deadlines (Critical 24h / High 72h) met for the last quarter | recurring | MVP | | |
| C8 | `security.txt` and a vulnerability disclosure policy are published | pre-GA | MVP | | |
| C9 | Third-party pentest done; Critical and High findings fixed or retested | pre-GA | Growth | | |
| C10 | SBOM per release; signed artifacts (SLSA L2) | pre-GA | Growth | | |
| C11 | ASVS 5.0 Level 2 self-assessment completed | pre-GA | Growth | | |
| C12 | SSO enforcement, SCIM deprovisioning (revokes sessions and keys), and IP allowlist tested end to end | pre-GA | Enterprise | | |
| C13 | Staff access to customer data needs consent or JIT approval, is time-boxed, and is audited where the customer can see it | pre-GA | Growth | | |

## D. Release quality and change management
| # | Item | Phase | Tier | Status | Evidence |
|---|---|---|---|---|---|
| D1 | Every change (code, config, infra, ops tooling) is reviewed by someone other than its author | recurring | MVP | | |
| D2 | All infrastructure goes through IaC; no console click-ops in prod; state is remote, locked and encrypted | pre-GA | MVP | | |
| D3 | Build once, promote the same artifact digest across environments | pre-GA | MVP | | |
| D4 | Config lives in version control with schema validation and size limits (CORE-06) | pre-GA | MVP | | |
| D5 | Rollback (or roll-forward) has been rehearsed; DB migrations are expand/contract and compatible with N-1 | pre-GA | MVP | | |
| D6 | Canary or blue/green with automated SLO-based rollback | pre-GA | Growth | | |
| D7 | Staged config/flag rollout with kill switches; flags have owners and expiry dates | pre-GA | Growth | | |
| D8 | Health-gated progressive config rollout with last-known-good fallback | pre-GA | Enterprise | | |
| D9 | New hosts and tasks are health-checked before they take traffic | pre-GA | Growth | | |

## E. Observability and alerting
| # | Item | Phase | Tier | Status | Evidence |
|---|---|---|---|---|---|
| E1 | SLOs defined per critical user journey (`nfr-slo.md`), with an error-budget policy | design | MVP | | |
| E2 | Paging is only on multiwindow burn-rate alerts; every page has a runbook | pre-GA | MVP | | |
| E3 | Traces and logs carry `tenant.id` and a request ID; metrics use only bounded labels; PII is scrubbed | pre-GA | MVP | | |
| E4 | Synthetic canaries exercise critical journeys and alarm within 5 min; dashboards show p50/p99/p99.9 | pre-GA | Growth | | |
| E5 | Dashboards include critical dependencies | pre-GA | Growth | | |
| E6 | A game day proved that alarms fire and on-call responds | recurring | Growth | | |

## F. Incident management
| # | Item | Phase | Tier | Status | Evidence |
|---|---|---|---|---|---|
| F1 | A named on-call exists, with an escalation path | pre-GA | MVP | | |
| F2 | The status page is hosted off your own stack; communication templates are pre-approved | pre-GA | MVP | | |
| F3 | Severity matrix; incident commander and comms roles; blameless postmortems with tracked actions | pre-GA | Growth | | |
| F4 | 24×7 coverage; customer RCA within 5 business days; per-tenant incident notices | pre-GA | Enterprise | | |
| F5 | Weekly ops review with a fixed agenda | recurring | Growth | | |

## G. Capacity and performance
| # | Item | Phase | Tier | Status | Evidence |
|---|---|---|---|---|---|
| G1 | Capacity plan for the 12-month scale points; scaling limits and quotas known (cloud, DB connections, third-party APIs) | pre-GA | Growth | | |
| G2 | Production-scale load test before GA, then quarterly | recurring | Growth | | |
| G3 | Frontend performance budgets defined, with real-user monitoring on | pre-GA | MVP | | |

## H. Resilience and DR
| # | Item | Phase | Tier | Status | Evidence |
|---|---|---|---|---|---|
| H1 | **HG-3:** PITR enabled; RPO and RTO stated; monthly automated restore test with measured numbers logged | recurring | MVP | | |
| H2 | Backups in an immutable vault in a separate account | pre-GA | Growth | | |
| H3 | DR plan written (`dr-plan.md`); quarterly DR game day | recurring | Enterprise | | |
| H4 | Yearly region-loss exercise (if multi-region, or if the SLA is ≥ 99.95%) | recurring | Enterprise | | |
| H5 | The contractual SLA is looser than the SLO, and the composite availability of dependencies supports it | pre-GA | Growth | | |

## I. Data lifecycle
| # | Item | Phase | Tier | Status | Evidence |
|---|---|---|---|---|---|
| I1 | Data classification and data map / RoPA are current | design | MVP | | |
| I2 | Retention schedule enforced; erasure covers every store; the deletion ledger is re-applied after restore | pre-GA | Growth | | |
| I3 | Analytics never run on the primary DB; warehouse and export paths are tenant-filtered and tested | pre-GA | Growth | | |
| I4 | EU Data Act switching runbook (if the EU pack is on) | pre-GA | MVP | | |

## J. AI features (if any)
| # | Item | Phase | Tier | Status | Evidence |
|---|---|---|---|---|---|
| J1 | No training on customer data without tenant opt-in; admin kill switch per AI feature | pre-GA | MVP | | |
| J2 | Vector stores, prompts, caches and logs are tenant-partitioned; covered by the cross-tenant tests | pre-GA | MVP | | |
| J3 | The LLM provider dependency has a timeout, a fallback and a token budget per tenant; AI subprocessors are listed | pre-GA | Growth | | |
| J4 | Model and prompt changes ship like config (staged, eval-gated) | pre-GA | Growth | | |

## K. Questions added by postmortems
| # | Item (from incident <ID>, YYYY-MM-DD) | Phase | Tier | Status | Evidence |
|---|---|---|---|---|---|
| K1 | | recurring | | | |
