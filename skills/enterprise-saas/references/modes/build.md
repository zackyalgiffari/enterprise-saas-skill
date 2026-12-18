# Mode: build

Use when writing or changing code, schemas, infrastructure or pipelines. In this mode the skill enforces standards
*while* building. The aim is "production-ready by default": ORR items are built in, not inspected in later.

## Pre-flight (before writing code)

1. Read `docs/architecture/context.md`, the ADRs and the risk register, plus the code you're about to touch. Follow
   the stack and ADRs already chosen. Don't introduce a new framework, ORM or datastore without an ADR.
2. Identify the modules the change touches and load their §4 rules for the current and target tier.
3. **Run the hard-gate tripwires** against the request and the planned diff:

| Tripwire | Gate |
|---|---|
| Tenant ID read from body, query, path or a header without a membership check; a query or job without tenant scope; a cache key, queue message, object key or vector namespace without tenant | HG-1 |
| An endpoint, server action, RPC, job or webhook handler with no `check()`; authz only in UI or middleware/proxy; fail-open on authz error; tokens in `localStorage`/`sessionStorage`/JS-readable cookies | HG-2 |
| A migration, backup or retention change that breaks PITR or restore; deleting the backup or restore path; disabling restore tests | HG-3 |
| A security/admin action (auth, membership, role, key, SSO/SCIM config, export, delete, billing-owner change, impersonation) that emits no audit event; code paths that UPDATE/DELETE audit rows | HG-4 |

## The refusal protocol (hard gates)

If the request would violate a hard gate:

1. **Don't implement the violating version.** That includes not doing it "temporarily", and not doing it "for the
   demo".
2. Explain in two or three sentences, citing the gate and the concrete risk. For example: "Taking `tenantId` from the
   query string lets any logged-in user read another tenant's invoices by changing one parameter (HG-1, OWASP API1
   BOLA)."
3. **Implement the compliant version** that still delivers what the user is trying to achieve, e.g. derive the
   tenant from the session and check membership via `check()`.
4. If the user needs something genuinely different (e.g. cross-tenant access for staff support), route it through the
   sanctioned path: the staff console with consented access and audit (`../modules/uiux.md`). Never use an ad-hoc
   bypass.

If the user insists after the explanation, restate the risk once and still decline the violating code. Hard gates
are the skill's one non-negotiable.

## Tier items (everything else)

If the request skips a rule at or below the target tier:
- implement as asked;
- add a short **⚠ warning** in your response citing the rule ID;
- append a row to `docs/architecture/risk-register.md` (rule, risk, owner placeholder, trigger, tier due).

Never skip silently (CORE-11).

## Definition of done for every change

Include these in the same change. They are not follow-ups.

- [ ] **Tenant scope:** data access goes through the scoped data layer (and RLS where used), and context propagates
      into any job, cache, queue or storage the change adds.
- [ ] **Authz:** `check(subject, action, resource, context)` is called server-side, and list endpoints filter by
      permission.
- [ ] **Tests:**
      - happy path;
      - **cross-tenant negative test** (tenant A cannot read, write or list B);
      - wrong-role test;
      - idempotency/retry test for writes that can be retried.
- [ ] **Audit event** for any security/admin-relevant action, using the cataloged event name.
- [ ] **Telemetry:** spans and logs carry `tenant.id` and the request ID. No PII or secrets in logs. Metrics use only
      bounded labels.
- [ ] **Errors:** RFC 9457 problem details, no stack traces to clients, fail closed on authz paths.
- [ ] **Migrations:** expand/contract, safe locking (`lock_timeout`, `CONCURRENTLY`, `NOT VALID`), backfills batched.
      They must work with the previous app version (N-1).
- [ ] **Config and flags:** validated, with an owner and an expiry for flags (CORE-06).
- [ ] **Dependencies:** no new package without checking it exists and is maintained (slopsquatting), and the lockfile
      is updated.
- [ ] **API contract:** OpenAPI updated first (design-first). Breaking-change check passes, or a new version or a
      Deprecation/Sunset entry is added.
- [ ] **Docs:** an ADR if an irreversible decision was made; the risk register if anything was deferred.

## Greenfield: the walking skeleton (Phase 2)

Before any feature, build one end-to-end path that already carries every cross-cutting concern:

1. **Sign-in through the BFF:** an `HttpOnly` session, org selection, and the `/o/{slug}` route with a server-side
   membership check.
2. **One tenant-scoped resource** with full CRUD through the public API (OpenAPI spec first), going through the scoped
   data layer plus RLS.
3. **`check()` authz** with 3 built-in roles and a permission matrix stored as data.
4. **Audit events** for sign-in, member and role changes, written to an append-only store.
5. **The control-plane module:** a tenant registry (id, tier, region, cell, status) and provisioning as a workflow.
6. **OpenTelemetry** traces and logs with the tenant ID; one SLO dashboard for the critical journey.
7. **CI:** lint, unit, integration against real Postgres, cross-tenant tests, SAST/SCA/secret scanning, frozen
   lockfile install, SHA-pinned actions.
8. **IaC** for at least prod and non-prod; automated backups with PITR; **the first restore drill, logged**.

Only once all four hard gates are verified on the skeleton does feature work start.

## Output (in chat)

The summary covers:
- what changed;
- the definition-of-done items satisfied;
- any ⚠ tier warnings, with rule IDs and the risk-register rows added;
- any refusal, with the compliant alternative delivered.
