# Security & IAM — module `security` (rule prefix `SEC`)

> Load when: identity, login, SSO (SAML/OIDC), SCIM, MFA/passkeys, sessions, roles and permissions, API keys,
> service accounts, AI agent / MCP access, audit logs, encryption and keys, secrets, supply chain, threat modeling,
> pentests, vulnerability SLAs, SOC 2 timing, trust center or security questionnaires come up — or for any `audit`
> that targets Growth or Enterprise. Assumes `../../SKILL.md` is loaded (HG-1..4, CORE-01..12, tiers).

## Contents
1. Scope · 2. Discovery deep-dive · 3. Decisions · 4. Rules by tier · 5. If the product has AI features ·
6. Slop detector · 7. Artifacts · 8. Dated facts · 9. Sources

## 1. Scope
Covers the identity model, authentication (SSO, SCIM, MFA, passkeys, sessions), authorization, API keys and service
accounts, agent/MCP access, the audit-event pipeline, IP allowlisting, staff access controls, keys/encryption/secrets,
supply-chain policy, ASVS verification, threat modeling, vulnerability management, SOC 2 timing and the trust center.

Does not cover (one pointer each):
- Browser-side plumbing — cookie attributes, CSRF, CSP, CORS, Trusted Types → `frontend.md`.
- SSO/SCIM onboarding UX, audit-log viewer UX, staff-console UX → `uiux.md`.
- CI hardening implementation and the incident process → `devops-sre-orr.md`.
- RLS and tenant-context implementation (HG-1) → `tenancy-billing.md`.
- Erasure / crypto-shred process and data classification → `resilience-data.md`.
- Control-by-control mapping to SOC 2 / ISO / GDPR / EU law → `../compliance.md`.

## 2. Discovery deep-dive
| # | Question | Why it matters | Default if unanswered |
|---|---|---|---|
| S1 | Which IdPs do target customers run (Entra ID, Okta, Google Workspace, Ping, other)? | SAML vs OIDC mix, SCIM support, test matrix | Entra ID + Okta + Google; support SAML 2.0 and OIDC |
| S2 | Buy or self-host identity? Any sovereignty, air-gap or on-prem requirement? | Decides broker vs Keycloak/Zitadel-style self-host | Buy/adopt a broker; own the user/org/membership model (CORE-04) |
| S3 | Does the product share individual objects or nest teams/folders with inherited access? | ReBAC trigger | No → tenant-scoped RBAC |
| S4 | Do access rules depend on attributes (data class, IP, region, time)? | Policy-engine trigger | Only IP allowlist (Enterprise) |
| S5 | Machine access: public API, integrations, AI agents / MCP clients? | API-key, OAuth client and agent scope design | Public API with API keys at MVP; MCP server at Growth |
| S6 | Most sensitive data and regimes (PHI, card data, public sector, FIPS needs)? | ASVS L3 items, crypto modules, sector packs | Business PII only; ASVS L1→L2 |
| S7 | Do you publish packages, SDKs or images others install? | Publishing controls, provenance | SDKs from Growth |
| S8 | When is the first deal that needs a SOC 2 report? | When to open the Type II window | ~12 months out |

## 3. Decisions

### 1. Identity: build vs buy
- **Default:** buy or adopt an IdP/broker for passwords, MFA, passkeys, SAML, OIDC and SCIM; keep your own users, orgs,
  memberships and roles, and store the IdP identity as an external `(iss, sub)` reference.
- **Deviate when:** sovereignty, air-gapped or customer-hosted deployments, or cost at scale → self-hosted open-source
  IdP (Keycloak/Zitadel class), still behind your own model.
- **Late cost:** the highest in this module — every enterprise customer's IT team must redo SAML/SCIM setup.
- **Record as ADR:** yes.

### 2. SSO packaging (4S.1 — author's choice, deviates from the common pattern)
- **Default:** **SAML 2.0 + OIDC SSO on every paid plan — no SSO tax.** Enterprise differentiates on SCIM, audit-log
  SIEM streaming, custom roles, IP allowlists, CMEK and support/SLA.
- **Deviate when:** never on paid plans; a free plan may exclude SSO.
- **Late cost:** reputation and churn among security-conscious buyers; repricing existing contracts.
- **Record as ADR:** yes (packaging ADR, shared with `tenancy-billing.md` entitlements).

### 3. Authorization model (4S.2)
- **Default:** tenant-scoped RBAC — `resource:action` permissions, 3–5 built-in roles — behind one AuthZEN-shaped
  `check(subject, action, resource, context)` call; custom roles at Enterprise.
- **Deviate when:** per-object sharing or nested hierarchies with inherited access → ReBAC (OpenFGA/SpiceDB class);
  attribute-heavy conditions (data class, IP, region, time) → policy engine (Cedar/OPA class).
- **Late cost:** retrofitting sharing onto `role ===` checks spread through the code.
- **Record as ADR:** yes, including the triggers.

### 4. Sessions (4S.3)
- **Default:** opaque, revocable server-side sessions in an `HttpOnly` cookie; org-configurable idle/absolute timeouts
  aligned with NIST 800-63B-4 AAL2; step-up for sensitive actions; revoke-all. JWTs only for short service-to-service.
- **Deviate when:** never for browser users (hard gate HG-2 forbids tokens in browser storage).
- **Late cost:** stateless tokens can't be revoked; permission changes land late.
- **Record as ADR:** yes.

### 5. ASVS 5.0 target (4S.4)
- **Default:** MVP L1 → Growth L2 → Enterprise L2 plus the L3 items buyers or regulators require.
- **Deviate when:** handling health, financial or public-sector data from day 1 → L2 at MVP.
- **Late cost:** a failed buyer pentest or questionnaire delays the deal.
- **Record as ADR:** no (record in `nfr-slo.md`).

### 6. Supply-chain baseline (4S.5)
- **Default:** MVP: frozen lockfile installs, release-age cooldown, install-script allowlist, SHA-pinned CI actions
  with least-privilege tokens, OIDC to cloud, secret scanning with push protection, SCA. Growth: SBOM per release and
  signed artifacts (SLSA Build L2). Enterprise: SLSA Build L3 and deploy-time verification.
- **Deviate when:** you sell into regulated/federal buyers → pull SBOM and signing forward.
- **Late cost:** one compromised dependency in CI can steal every secret the pipeline holds.
- **Record as ADR:** no (dependency policy document).

### 7. Threat-modeling cadence (4S.6)
- **Default:** ~30-minute STRIDE pass on `../templates/threat-model.md` for every feature that adds a data flow or
  crosses a trust boundary, plus LINDDUN when personal data is involved; full review at Architecture and pre-GA.
- **Deviate when:** none; scale the depth, not the cadence.
- **Late cost:** design flaws found by a pentest after launch cost a redesign.
- **Record as ADR:** no.

### 8. Key hierarchy (4S.7)
- **Default:** MVP platform-managed encryption at rest with the hierarchy designed and a tenant key-id reserved →
  Growth per-tenant data keys for object storage and classified fields → Enterprise CMEK/BYOK on bridge/silo placement.
- **Deviate when:** a regulated launch customer demands CMEK → place that tenant on bridge/silo early.
- **Late cost:** re-encrypting everything to introduce per-tenant keys.
- **Record as ADR:** yes.

### 9. Agent / MCP access (4S.8)
- **Default:** day 1: scopes map to permissions, `agent` is its own principal type, on-behalf-of recorded in audit,
  org kill switch. Growth: MCP server built to the MCP spec (2026-07-28), human approval for destructive tools.
- **Deviate when:** agent access is the product's core value → MCP server at MVP, same rules.
- **Late cost:** confused-deputy incidents and data exfiltration through tools.
- **Record as ADR:** yes.

### 10. Vulnerability SLA and testing cadence (4S.9 — author's choice, tighter than common)
- **Default:** `security.txt` + VDP at MVP; fix SLA **Critical 24h / High 72h / Medium 30d / Low 90d**; third-party
  pentest before the first enterprise deal, then yearly; bug bounty and per-major-release pentests at Enterprise.
- **Deviate when:** never looser. The 24h/72h SLA **presumes** a named on-call, automated dependency updates and a
  pipeline that can ship a fix the same day — if those are missing, register that gap, don't relax the SLA silently.
- **Late cost:** a public exploit window measured in weeks.
- **Record as ADR:** no (policy document + risk register for exceptions).

### 11. SOC 2 timing (4S.10)
- **Default:** MVP: run the controls and publish a security page → Growth: compliance automation, Type I if a deal
  needs it, Type II window opened ≥6 months before the first deal that needs the report, trust center → Enterprise:
  yearly Type II, ISO 27001 if the market needs it, pre-filled SIG Lite / CAIQ (+ AI-CAIQ).
- **Deviate when:** a funded team sells to enterprises from day 1 → start the window at MVP.
- **Late cost:** a first Type II takes ~5–12 months end to end; the deal waits.
- **Record as ADR:** no.

## 4. Rules by tier

### 4.1 Identity model
- **SEC-001** [MVP] Keep users, orgs, memberships and roles in your own database, even when an IdP is bought.
  - *Why:* vendor exit must be a migration, not a rewrite (CORE-04); identity vendors were acquired repeatedly in 2025–26.
  - *Verify:* your schema has `users`, `orgs`, `memberships`, `identities(iss, sub, user_id)`; vendor IDs appear only in `identities`.
  - *Prevents:* the vendor's user ID used as the primary key across every table.
- **SEC-002** [MVP] Key external identities on `(iss, sub)`; never on email, and never auto-link accounts on an unverified email.
  - *Why:* an attacker-controlled IdP can assert a victim's email address and take over the account.
  - *Verify:* login/SSO callbacks look up by `(iss, sub)`; linking requires a verified email *and* a verified domain or an explicit user action.
  - *Prevents:* `findUserByEmail(assertion.email)` account takeover.
- **SEC-003** [MVP] Model user↔org as many-to-many memberships with role and status; deactivating a membership revokes its sessions.
  - *Why:* users belong to several orgs; a removed member must lose access immediately.
  - *Verify:* test — deactivate membership → that user's next request to the org is 401/403 and the session row is gone.
  - *Prevents:* `user.tenant_id` single-org models and ghost access after removal.

### 4.2 Authentication and MFA
- **SEC-004** [MVP] Use a maintained IdP/broker or a mature, maintained library for passwords, MFA, passkeys, SAML and OIDC; never hand-roll protocol or crypto code.
  - *Why:* SAML signature handling and token validation have a long CVE history even in mature libraries.
  - *Verify:* no custom XML-signature, JWT-signing or password-hashing code; dependency is actively maintained.
  - *Prevents:* home-grown SAML parsers and SHA-256 password hashing.
- **SEC-005** [MVP] Offer MFA with at least one phishing-resistant option (passkeys/WebAuthn).
  - *Why:* NIST SP 800-63B-4 requires AAL2 verifiers to offer a phishing-resistant option (as of 2025-07).
  - *Verify:* a user can enroll a passkey or security key; TOTP alone is not the only factor offered.
  - *Prevents:* SMS-only MFA as the strongest option.
- **SEC-006** [MVP] Protect login, signup, password reset and MFA endpoints against brute force, credential stuffing and bots.
  - *Why:* these are the most attacked endpoints of any SaaS; bot/abuse detection is now a buyer checklist item.
  - *Verify:* per-account and per-IP rate limits with backoff; breached-password check; reset tokens single-use and short-lived.
  - *Prevents:* unlimited login attempts and enumerable "user not found" responses.
- **SEC-007** [Growth] Let org admins enforce MFA for their org; no login or recovery path bypasses the enforcement.
  - *Why:* enterprise security teams require MFA by policy, not by user choice.
  - *Verify:* test — enforced org, user without MFA → forced enrollment; password reset does not skip MFA.
  - *Prevents:* MFA that reset flows silently bypass.
- **SEC-008** [Enterprise] When a contract requires AAL3, use hardware-bound authenticators (no synced passkeys), ≤15 min inactivity and ≤12 h overall session.
  - *Why:* NIST SP 800-63B-4 excludes syncable authenticators at AAL3 (as of 2025-07).
  - *Verify:* org policy flag restricts authenticator types and timeouts for that org.
  - *Prevents:* claiming AAL3 with synced passkeys.

### 4.3 SSO and SCIM
- **SEC-009** [Growth] Ship SAML 2.0 and OIDC SSO by the Growth tier (earlier if a design partner requires it), on every paid plan — no SSO tax; reserve SCIM, SIEM streaming, custom roles, IP allowlists, CMEK and support/SLA for Enterprise.
  - *Why:* author's packaging decision (4S.1); SSO is a security baseline buyers resent paying extra for.
  - *Verify:* the entitlement catalog grants `sso` to all paid plans (`tenancy-billing.md`); docs and pricing page agree.
  - *Prevents:* SSO gated behind the top tier.
- **SEC-010** [Growth] Require DNS TXT domain verification before an org can enable SSO, JIT provisioning or auto-join by email domain.
  - *Why:* without it, anyone can claim `@bigcorp.com` users.
  - *Verify:* SSO/JIT settings are disabled until a verified-domain record exists; re-verification on a schedule.
  - *Prevents:* domain squatting and JIT takeover.
- **SEC-011** [Growth] Roll out SSO in order — configure → test connection → JIT → per-org "SSO required" — and keep at least one break-glass owner. Any change to the connection (IdP metadata, certificate, enforcement) invalidates the earlier test, notifies every org owner, and appears in the customer-visible audit log.
  - *Why:* enforcing an untested connection locks the whole customer out, and a hijacked admin who repoints the IdP takes over every account in the org; the customer has to be able to see that happen.
  - *Verify:* enforcement toggle requires a successful test login against the current configuration (an edit resets it); break-glass account has hardware MFA and its use raises an audit event and alert; a connection edit produces an owner email and a customer-visible audit event.
  - *Prevents:* lockout incidents and support-desk password resets that skip SSO.
- **SEC-012** [Growth] Validate federation protocols fully: SAML — signature on the assertion actually consumed (no signature wrapping), Audience, Destination/Recipient, InResponseTo, validity window, assertion-ID replay cache; OIDC — `iss`, `aud`, `nonce`, `state`, PKCE, exact redirect URI.
  - *Why:* each missing check is a known bypass class (XML signature wrapping, IdP mix-up, replay).
  - *Verify:* negative tests per check (tampered assertion, wrong audience, replayed ID, wrong issuer) all fail login.
  - *Prevents:* "signature valid somewhere in the document" SAML acceptance.
- **SEC-013** [Growth] Honor SSO enforcement on every entry path: password, magic link, social login, API-key creation and account recovery.
  - *Why:* enforcement that one path skips is not enforcement.
  - *Verify:* test matrix — SSO-required org × each login/recovery path → only SSO succeeds.
  - *Prevents:* password reset as an SSO bypass.
- **SEC-014** [Enterprise] Support SCIM 2.0 (RFC 7643/7644) for users and groups, with group→role mapping and SCIM-managed attributes read-only in the app.
  - *Why:* enterprise IT provisions and deprovisions from the IdP, not by hand.
  - *Verify:* conformance tests with at least Entra ID and Okta; UI shows managed fields as locked (`uiux.md`).
  - *Prevents:* manual seat management and drift between IdP and app.
- **SEC-015** [Enterprise] On SCIM deprovision, revoke the user's sessions, personal tokens and user-bound credentials within a documented SLA, and audit it. Org-owned keys and integration secrets the user created or viewed are not silently kept: flag them for rotation with a deadline, notify the org's admins, and audit the rotation (SEC-028).
  - *Why:* a terminated employee keeping a live session is the incident buyers ask about. Transferring a key's ownership does not remove the secret from the leaver's memory or password manager.
  - *Verify:* test — `active=false` → existing session rejected on next request; deprovisioning latency measured and published; the leaver's created/viewed org keys appear in a rotation queue.
  - *Prevents:* SCIM that only flips a flag.
- **SEC-071** [Enterprise] Guard SCIM against mass changes. Single deactivations apply at once (SEC-015), but a burst above a per-org threshold (e.g. >10% of members or >50 in an hour) is accepted and **held** for an org admin's review, not applied and not rejected; deactivating, demoting or removing the last Owner or the break-glass account is always held (UX-060). Admins are alerted immediately, and a manual security hold still ends any single user's access at once.
  - *Why:* a mis-scoped IdP assignment or group rename can deprovision a whole company in one sync. Rejecting the requests instead makes some IdPs (e.g. Entra ID) quarantine the provisioning job.
  - *Verify:* tests: a sync deactivating 30% of members creates a pending batch and an alert, with no sessions revoked; the last-Owner deactivation is held; a single deactivation below the threshold revokes access within the SLA.
  - *Prevents:* one IdP mistake locking every customer user and owner out.

### 4.4 Sessions
- **SEC-016** [MVP] [HG-2] Use an opaque, server-side session ID in an `HttpOnly` cookie; access/refresh tokens stay on the server (BFF).
  - *Why:* any XSS becomes full account takeover when tokens are script-readable; RFC 10017 makes BFF the browser best practice.
  - *Verify:* no token in `localStorage`/`sessionStorage`/JS-readable cookies; cookie attributes per `frontend.md`.
  - *Prevents:* JWTs in browser storage.
- **SEC-017** [MVP] Revoke sessions server-side on logout, password change, MFA change, membership deactivation and "revoke all sessions".
  - *Why:* revocation is the reason for opaque sessions.
  - *Verify:* tests per event; a user-facing "sign out everywhere" exists.
  - *Prevents:* sessions that live until expiry regardless of events.
- **SEC-018** [Growth] Make idle and absolute timeouts org-configurable, defaulting to ≤1 h idle and re-authentication at least every 24 h.
  - *Why:* NIST SP 800-63B-4 AAL2 guidance (as of 2025-07); enterprise security teams set their own policy.
  - *Verify:* org settings drive session expiry; frontend idle UX matches backend (`frontend.md`).
  - *Prevents:* 30-day sessions with no admin control.
- **SEC-019** [Growth] Require step-up re-authentication for sensitive actions: SSO/SCIM config, role grants, API-key creation, data export, ownership/billing-owner change, org deletion.
  - *Why:* a hijacked idle session shouldn't be able to exfiltrate or take over the org.
  - *Verify:* these endpoints check `auth_time` / recent-MFA freshness.
  - *Prevents:* one-click export from a stale session.
- **SEC-020** [MVP] Use JWTs only for short-lived service-to-service calls, validating an allowlisted `alg` (never `none`), `iss`, `aud` and `exp`, with no long-lived permissions baked in.
  - *Why:* stateless tokens can't be revoked and carry stale permissions.
  - *Verify:* verifier config pins algorithms and audience; token lifetime is minutes.
  - *Prevents:* `alg: none` acceptance and month-long bearer tokens.

### 4.5 Authorization
- **SEC-021** [MVP] [HG-2] Route every request, server action, job and agent tool call through one `check(subject, action, resource, context)` interface; deny by default.
  - *Why:* broken access control is OWASP Top 10:2025 A01; AuthZEN 1.0 standardizes this call shape (as of 2026-01), so the engine behind it can change.
  - *Verify:* a route inventory test fails if any handler lacks a `check()`; unauthenticated and wrong-role tests per route.
  - *Prevents:* scattered `if (role === 'admin')` and unprotected new endpoints.
- **SEC-022** [MVP] [HG-2] Fail closed: an authz error, timeout or unknown action denies and logs.
  - *Why:* OWASP Top 10:2025 A10 (mishandling exceptional conditions) — fail-open is the classic form.
  - *Verify:* fault-injection test — policy store unavailable → 403/503, never 200.
  - *Prevents:* `catch { return true }` in authorization middleware.
- **SEC-023** [MVP] Model permissions as data — `resource:action` permissions and built-in roles in one permission matrix — and generate checks, UI gating, docs and tests from it.
  - *Why:* one source of truth keeps backend, UI and tests consistent and makes custom roles possible later.
  - *Verify:* `../templates/permission-matrix.md` filled; tests enumerate the matrix.
  - *Prevents:* roles hard-coded as string comparisons.
- **SEC-024** [MVP] [HG-2] Enforce object-level checks on every ID and filter list/search/export results by permission on the server.
  - *Why:* BOLA/IDOR is the top API risk; list endpoints leak what single-object checks protect.
  - *Verify:* tests request another user's/tenant's object IDs → 404/403; lists never return unauthorized rows.
  - *Prevents:* fetch-all-then-filter-in-the-client.
- **SEC-025** [MVP] [HG-1] Build the authz subject's tenant from the verified credential only and include it in every `check()`; resource lookups are tenant-scoped (implementation in `tenancy-billing.md`).
  - *Why:* tenant from body/query/header is the most common cross-tenant leak.
  - *Verify:* no `tenantId` read from `body`, `query`, `params` or custom headers feeds authorization.
  - *Prevents:* `?tenantId=other` access.
- **SEC-026** [MVP] Record an authz ADR naming the triggers for ReBAC (per-object sharing, nested hierarchies) and for a policy engine (attribute conditions); keep the `check()` signature stable.
  - *Why:* switching engines then touches the backend only, not every call site.
  - *Verify:* ADR exists; call sites depend on the interface, not the engine SDK.
  - *Prevents:* a rewrite when the first sharing feature lands.
- **SEC-027** [Enterprise] Offer custom roles composed from the permission catalog; built-in roles stay immutable; every role change is audited.
  - *Why:* large customers map roles to their own org structure.
  - *Verify:* custom role CRUD gated by `role:manage`; audit events on create/update/assign.
  - *Prevents:* one "Admin" role for everyone.

### 4.6 Machine and agent access
- **SEC-028** [MVP] Make API keys owned by an org or a service account, never by an individual user.
  - *Why:* user-owned keys break when the employee leaves (or worse, keep working).
  - *Verify:* `api_keys.owner` references org/service account; `created_by` is kept; creation and revocation emit audit events; removing a member (manual or SCIM) lists the keys they created and prompts rotation — ownership transfer alone is not offboarding.
  - *Prevents:* integrations silently tied to a former employee.
- **SEC-029** [MVP] Issue API keys with an identifiable prefix and checksum, store only a hash, show the secret once, record last-used, and set an expiry.
  - *Why:* prefixes let secret scanners detect leaks; hashing limits breach impact.
  - *Verify:* key format documented; DB stores hash only; `last_used_at` updated.
  - *Prevents:* plaintext keys in the database and undetectable leaks.
- **SEC-030** [Growth] Scope keys to permissions, support overlapping rotation and admin expiry policies, and offer OAuth 2.0 `client_credentials` for machine-to-machine.
  - *Why:* least privilege and zero-downtime rotation are standard integration asks.
  - *Verify:* scopes enforced via `check()`; two keys valid during rotation; expiry policy in org settings.
  - *Prevents:* all-powerful, never-expiring keys.
- **SEC-031** [MVP] Model `agent` as its own principal type with `on_behalf_of`, map API/OAuth scopes 1:1 to permissions, and give org admins a kill switch for all agent access.
  - *Why:* author's decision 4S.8; agents need distinguishable identity in authz and audit.
  - *Verify:* audit events show `actor.type=agent` and `on_behalf_of`; kill switch blocks agent tokens org-wide.
  - *Prevents:* agents acting as indistinguishable copies of the user.
- **SEC-032** [Growth] Build any MCP server to the MCP authorization spec (2026-07-28): OAuth resource server with Protected Resource Metadata (RFC 9728), audience-bound tokens via resource indicators (RFC 8707), `iss` validation, no token passthrough; human approval for destructive tools; per-agent rate limits.
  - *Why:* token passthrough and missing audience checks create confused-deputy attacks (OWASP Agentic Top 10: tool misuse, identity/privilege abuse).
  - *Verify:* server rejects tokens with a foreign audience; upstream calls use the server's own credentials; destructive tools require confirmation.
  - *Prevents:* an MCP server forwarding the user's upstream token.

### 4.7 Audit events (HG-4)
- **SEC-033** [MVP] [HG-4] Maintain an audit event catalog and test emission for: login success/failure, MFA change, invite, membership/role change, API key create/revoke, SSO/SCIM config, session revocation, data export, deletion, ownership/billing-owner change, staff access, security settings.
  - *Why:* past events cannot be backfilled.
  - *Verify:* catalog file exists; a test per event asserts emission.
  - *Prevents:* "we'll add audit logs for enterprise".
- **SEC-034** [MVP] [HG-4] Write each event with actor (type: user / API key / service account / agent / staff, ID, on-behalf-of), tenant, action, target, redacted before/after, timestamp, IP, user agent, request ID and result — never secrets, tokens or unnecessary PII.
  - *Why:* incomplete events can't answer "who did what, from where"; secrets in logs become a breach.
  - *Verify:* schema validation on write; redaction tests.
  - *Prevents:* free-text audit messages and logged passwords.
- **SEC-035** [MVP] [HG-4] Make the audit store append-only: the application's DB role has INSERT only, and no tenant admin can delete events.
  - *Why:* a log an attacker or admin can edit is not evidence.
  - *Verify:* `GRANT` shows no UPDATE/DELETE on audit tables for the app role; no delete endpoint.
  - *Prevents:* mutable audit tables.
- **SEC-036** [Growth] Expose tenant audit logs through a paginated export API and CSV, with retention documented per plan (viewer UX in `uiux.md`).
  - *Why:* customers' security teams investigate in their own tools.
  - *Verify:* API returns filtered, tenant-scoped events; retention enforced by a job.
  - *Prevents:* audit logs only visible to your staff.
- **SEC-037** [Enterprise] Stream audit events to customer SIEMs (e.g. Splunk HEC, Datadog, Microsoft Sentinel, object storage), with tamper evidence (hash chain or WORM/object lock) and configurable retention.
  - *Why:* enterprise SOCs correlate SaaS events centrally.
  - *Verify:* delivery log with retries; chain verification job; retention setting per org.
  - *Prevents:* "export a CSV weekly" as the SIEM answer.

### 4.8 Access policies and staff access
- **SEC-038** [MVP] [HG-4] Give staff access to tenant data only through an authenticated, audited path that uses a staff credential separate from customer login (its own session cookie or token audience, with MFA) — never a customer token plus a staff flag — and no shared production credentials or ad-hoc production queries outside a recorded procedure.
  - *Why:* insider access is a standard questionnaire topic and HG-4 covers staff actions. If staff power rides on the customer session, a stolen customer token or an XSS in the customer app becomes cross-tenant access.
  - *Verify:* customer sessions/tokens are rejected on staff routes (test); staff actions emit `actor.type=staff` events; production DB access is brokered and logged.
  - *Prevents:* everyone on the team holding the prod DB password.
- **SEC-039** [Growth] Run support access through a staff console with staff SSO + MFA + IP restriction, customer consent or JIT approval, time-boxed sessions and a customer-visible audit entry (UX in `uiux.md`).
  - *Why:* author's decision 3.7; enterprise reviews increasingly flag unconsented impersonation.
  - *Verify:* "view as" requires an approval record with expiry; banner shown to the user; event visible in the tenant's audit log.
  - *Prevents:* silent impersonation.
- **SEC-040** [Growth] Review production and admin access quarterly and record the result.
  - *Why:* access reviews are core SOC 2 evidence (logical access).
  - *Verify:* dated review records with removals.
  - *Prevents:* access that outlives the role.
- **SEC-041** [Enterprise] Enforce per-org IP allowlists on UI sessions, the API and API keys alike.
  - *Why:* an allowlist that the API ignores is a bypass.
  - *Verify:* tests from a non-allowed IP → denied on all three surfaces.
  - *Prevents:* UI-only allowlisting.

### 4.9 Encryption, keys and secrets
- **SEC-042** [MVP] Encrypt in transit (TLS 1.2+, prefer 1.3) and at rest on every store, including backups, replicas and object storage.
  - *Why:* baseline in every framework and questionnaire.
  - *Verify:* storage encryption flags in IaC; TLS config scan; HSTS per `frontend.md`.
  - *Prevents:* unencrypted snapshots and internal plaintext hops.
- **SEC-043** [MVP] Design the key hierarchy now — envelope encryption through a cloud KMS (AWS KMS / Cloud KMS / Azure Key Vault) — and reserve a tenant key-ID attribute.
  - *Why:* author's decision 4S.7; adding per-tenant keys later otherwise means re-encrypting everything.
  - *Verify:* key-management design doc; tenant records carry a (possibly null) key-ID.
  - *Prevents:* "AES-256" as the whole encryption story.
- **SEC-044** [Growth] Use per-tenant data keys for object storage and classified fields, enabling crypto-shredding (process in `resilience-data.md`).
  - *Why:* per-tenant keys make tenant erasure provable and limit blast radius.
  - *Verify:* objects/fields carry key-ID; destroying a tenant key renders its data unreadable in a test.
  - *Prevents:* one platform key for every tenant's sensitive fields.
- **SEC-045** [Enterprise] Offer CMEK/BYOK for tenants on bridge/silo placement, with documented behavior when the customer revokes the key.
  - *Why:* BYOK increasingly blocks large deals; revocation semantics are what buyers test.
  - *Verify:* revocation drill → tenant data unreadable, service fails closed for that tenant, ops alerted.
  - *Prevents:* CMEK claims nobody has exercised.
- **SEC-046** [MVP] Keep secrets in a secret manager (AWS Secrets Manager / GCP Secret Manager / Azure Key Vault) and authenticate workloads and CI with workload identity / OIDC — no static cloud keys anywhere.
  - *Why:* long-lived keys in repos and CI are the most reused breach path.
  - *Verify:* secret scan of repo and CI config is clean; IaC shows IAM roles / Workload Identity / Managed Identity.
  - *Prevents:* `.env` files with production keys and `AWS_SECRET_ACCESS_KEY` in CI variables.

### 4.10 Supply chain
- **SEC-047** [MVP] Install dependencies reproducibly and defensively: committed lockfile with frozen installs in CI, a release-age cooldown for new versions (security fixes excepted), and dependency install scripts disabled except for an explicit allowlist.
  - *Why:* the 2025–26 npm worms (Shai-Hulud waves, s1ngularity, the TanStack compromise) spread through fresh versions and install scripts.
  - *Verify:* CI uses `npm ci` / `pnpm install --frozen-lockfile` (or the ecosystem equivalent); cooldown configured (e.g. pnpm `minimumReleaseAge`, npm `min-release-age`, Renovate minimum release age); script allowlist file reviewed.
  - *Prevents:* `npm install` in CI pulling whatever was published an hour ago.
- **SEC-048** [MVP] Pin third-party CI actions by full commit SHA, give workflows least-privilege tokens and use OIDC to cloud (implementation in `devops-sre-orr.md`).
  - *Why:* tag-rewrite attacks (tj-actions/changed-files, 2025) hit every workflow using `@v`-tags.
  - *Verify:* no `uses: …@v1`-style references; `permissions:` set explicitly.
  - *Prevents:* `permissions: write-all` with mutable tags.
- **SEC-049** [MVP] Run secret scanning with push protection and SCA on every repo, routing findings into the fix SLA (SEC-059).
  - *Why:* leaked keys are exploited within minutes; known-vulnerable deps are the cheapest attack.
  - *Verify:* scanning enabled on all repos; SCA alerts have owners and due dates.
  - *Prevents:* alerts nobody triages.
- **SEC-050** [MVP] Verify that every newly added dependency exists, is the intended package and is maintained before merging — especially names suggested by AI tools.
  - *Why:* "slopsquatting" registers package names that AI assistants hallucinate.
  - *Verify:* PR template asks for the source of each new dependency; reviewers check registry metadata.
  - *Prevents:* installing a typo-squatted or hallucinated package.
- **SEC-051** [Growth] Produce an SBOM (SPDX or CycloneDX) per release and sign build artifacts (keyless Sigstore/cosign or platform attestations), reaching SLSA Build L2.
  - *Why:* buyers ask for SBOMs; signatures let you prove what you deployed.
  - *Verify:* SBOM and signature attached to each release; verification step documented.
  - *Prevents:* "we can't tell which version is in production".
- **SEC-052** [Growth] If you publish packages or SDKs, use trusted publishing (OIDC), no long-lived publish tokens, and 2FA/staged publishing.
  - *Why:* stolen publish tokens turned single compromises into worms.
  - *Verify:* registry settings show trusted publishing; no publish tokens in CI secrets.
  - *Prevents:* a classic token in a repo secret publishing to npm.
- **SEC-053** [Enterprise] Reach SLSA Build L3 and verify signatures/provenance at deploy or admission time — while keeping cooldowns and allowlists, because valid provenance alone does not prove safety.
  - *Why:* the May 2026 TanStack compromise shipped malicious versions with valid provenance.
  - *Verify:* admission/deploy policy rejects unsigned or unattested images; SEC-047 controls still on.
  - *Prevents:* treating a provenance badge as a security review.

### 4.11 Verification, threat modeling and vulnerability management
- **SEC-054** [MVP] Verify against OWASP ASVS 5.0 Level 1 and record the checklist state.
  - *Why:* author's decision 4S.4; ASVS gives buyers a recognizable yardstick.
  - *Verify:* ASVS L1 checklist with pass/fail/N.A. and evidence links.
  - *Prevents:* "we follow best practices" with nothing to show.
- **SEC-055** [Growth] Raise verification to ASVS 5.0 Level 2 for the whole product.
  - *Why:* L2 is the appropriate bar for B2B apps holding business data.
  - *Verify:* L2 checklist; pentest scope references it.
  - *Prevents:* stalling at L1 once real customer data arrives.
- **SEC-056** [Enterprise] Add the ASVS Level 3 items your buyers or regulators require (e.g. health, finance, public sector).
  - *Why:* regulated buyers specify them in contracts.
  - *Verify:* each adopted L3 item traced to a contract or regulation.
  - *Prevents:* blanket L3 claims or ignoring contractual L3 asks.
- **SEC-057** [MVP] Threat-model every feature that adds a data flow or crosses a trust boundary (~30-min STRIDE on `../templates/threat-model.md`, plus LINDDUN for personal data); do a full review at Architecture and pre-GA.
  - *Why:* author's decision 4S.6; design flaws are cheapest before code.
  - *Verify:* `docs/architecture/threat-model.md` has an entry per new flow, mitigations mapped to rule IDs.
  - *Prevents:* one threat model written for the pitch deck and never updated.
- **SEC-058** [MVP] Publish `/.well-known/security.txt` (RFC 9116) and a vulnerability disclosure policy with safe harbor.
  - *Why:* researchers need a channel; buyers check for one.
  - *Verify:* file served with contact and expiry; VDP page linked.
  - *Prevents:* vulnerabilities reported on social media.
- **SEC-059** [MVP] Fix vulnerabilities within **Critical 24 h / High 72 h / Medium 30 days / Low 90 days** of triage; exceptions go to the risk register with an owner.
  - *Why:* author's decision 4S.9 — deliberately tighter than common practice; it presumes a named on-call, automated dependency updates and a same-day release path (register any of those that is missing).
  - *Verify:* vuln tracker shows triage date, severity, fix date; SLA breach report.
  - *Prevents:* critical CVEs open for weeks.
- **SEC-060** [Growth] Commission a third-party pentest before the first enterprise deal, then yearly, and publish a summary letter in the trust center.
  - *Why:* enterprise questionnaires ask for a recent independent test.
  - *Verify:* dated report; findings tracked to closure under SEC-059.
  - *Prevents:* "we scanned it with a free tool".
- **SEC-061** [Enterprise] Run a bug bounty and a pentest per major release.
  - *Why:* continuous external testing at the scale enterprise buyers expect.
  - *Verify:* program page; per-release reports.
  - *Prevents:* annual-only testing on a fast-moving product.

### 4.12 Assurance, compliance timing and trust
- **SEC-062** [MVP] Run the SOC 2-relevant controls from day 1 (change review, access control, logging, backups, vendor list) and publish a security page.
  - *Why:* most controls overlap the hard gates; evidence starts accruing early.
  - *Verify:* controls map in `../compliance.md` shows evidence sources; security page live.
  - *Prevents:* reconstructing a year of evidence before the audit.
- **SEC-063** [Growth] Adopt compliance automation, get Type I if a deal needs it, open the SOC 2 Type II window at least 6 months before the first deal that needs the report, and stand up a trust center (report under NDA, pentest letter, subprocessor list, DPA).
  - *Why:* author's decision 4S.10; a first Type II takes ~5–12 months end to end.
  - *Verify:* observation window start date recorded vs. pipeline dates; trust center live.
  - *Prevents:* the deal waiting on the audit.
- **SEC-064** [Growth] Keep a versioned security-questionnaire answer bank in which every answer links to evidence (rule ID, document, test or log).
  - *Why:* questionnaires (SIG, CAIQ) repeat; unsupported answers fail follow-up review.
  - *Verify:* each answer has an evidence link and owner; reviewed each release cycle.
  - *Prevents:* copy-pasted "yes" answers nobody can substantiate.
- **SEC-065** [Enterprise] Maintain a yearly SOC 2 Type II, add ISO 27001:2022 when the market needs it, and pre-fill SIG Lite and CAIQ (plus AI-CAIQ if the product has AI features).
  - *Why:* large buyers' procurement accepts these instead of custom questionnaires.
  - *Verify:* current reports and pre-filled questionnaires in the trust center.
  - *Prevents:* answering 300-question spreadsheets from scratch per deal.

## 5. If the product has AI features
- **SEC-066** [MVP] Treat all model input (tenant content, web pages, tool results) as untrusted: every tool call an AI feature makes goes through `check()` as the agent principal with the intersection of the user's permissions and the agent's scopes.
  - *Why:* prompt injection turns into tool misuse and privilege abuse (OWASP Top 10 for Agentic Applications).
  - *Verify:* tests with injected instructions in retrieved content cannot trigger unauthorized tool calls.
  - *Prevents:* "the model decided to" as an authorization path.
- **SEC-067** [MVP] [HG-1] Scope retrieval to the tenant and filter by the user's permissions before content reaches the model (vector namespace design in `tenancy-billing.md`).
  - *Why:* RAG over a shared index leaks other tenants' and other users' documents.
  - *Verify:* cross-tenant and cross-permission retrieval tests return nothing.
  - *Prevents:* one global vector index with a metadata filter applied "usually".
- **SEC-068** [MVP] Never train or fine-tune shared models on customer data unless the tenant explicitly opts in; state it in the DPA/AI addendum (CORE-09).
  - *Why:* the first AI question in every 2025–26 enterprise review.
  - *Verify:* contracts and model-provider settings match; opt-in stored per tenant.
  - *Prevents:* opt-out-by-default "product improvement" carve-outs.
- **SEC-069** [MVP] List model providers as subprocessors with their retention and human-access terms.
  - *Why:* buyers map the AI subprocessor chain per feature.
  - *Verify:* subprocessor list includes every model API; retention terms recorded.
  - *Prevents:* undisclosed model providers.
- **SEC-070** [Growth] Give org admins a per-feature AI kill switch and audit AI actions (feature, agent, tools used, on-behalf-of) without logging secrets.
  - *Why:* admins need control and evidence; AI-CAIQ/SIG AI domains ask for both.
  - *Verify:* toggle disables the feature server-side; audit events per AI action.
  - *Prevents:* AI features only the vendor can turn off.

## 6. Slop detector (Audit mode signals)
| Signal (grep pattern / file / config) | Suggests | Rule | Confirm by |
|---|---|---|---|
| `localStorage\.(set\|get)Item\(.*(token\|jwt)`, `sessionStorage.*token`, `document.cookie.*token` | Tokens in browser storage | HG-2, SEC-016 | Read the auth client; check cookie `HttpOnly` |
| `role\s*===?\s*['"]admin`, `isAdmin\b` in handlers | Scattered role checks | SEC-021, SEC-023 | Look for a central `check()` |
| `catch[^}]*\{\s*(return true\|next\(\))` near authz | Fail-open authz | SEC-022 | Read error path of middleware |
| `algorithms.*none`, `verify.*=\s*False`, `ignoreExpiration`, `jwt.decode(` without verify | Weak JWT validation | SEC-020 | Read verifier config |
| `findBy.*[Ee]mail` in SSO/OAuth callback, `email_verified` unchecked | Email-keyed identity / unsafe linking | SEC-002 | Trace callback lookup |
| `DOMParser\|xmldom\|getElementsByTagName\(['"]Assertion` in auth code | Hand-rolled SAML | SEC-004, SEC-012 | Identify the SAML library |
| `api_key` / `apiKey` column compared directly (`where key =`) | Plaintext API keys | SEC-029 | Inspect schema and lookup |
| `UPDATE .*audit`, `DELETE FROM .*audit`, audit model with update/delete methods | Mutable audit log | SEC-035 | Check DB grants |
| `AKIA[0-9A-Z]{16}`, `AWS_SECRET_ACCESS_KEY`, `-----BEGIN .*PRIVATE KEY` in repo/CI | Static credentials | SEC-046 | Secret scan history |
| `npm install` / `yarn install` without frozen flag in CI; no lockfile | Unpinned installs | SEC-047 | Read CI config |
| `uses: [^@]+@v?\d` (not a 40-hex SHA) | Unpinned actions | SEC-048 | Read workflows |
| No `.well-known/security.txt` route/file | No disclosure channel | SEC-058 | Request the URL |
| SCIM handler sets `active=false` without session revocation | Incomplete deprovisioning | SEC-015 | Read handler + test |
| MCP/tool server forwarding incoming `Authorization` upstream | Token passthrough | SEC-032 | Trace outbound calls |
| `tenantId` from `req.body`/`req.query`/`params` used in authz | Tenant from request | HG-1, SEC-025 | Trace to `check()` |

## 7. Artifacts
| Artifact | Tier | Template | Acceptance criteria |
|---|---|---|---|
| Identity & tenancy entity model | MVP | ADR (`../templates/adr-madr.md`) | Users, orgs, memberships, identities `(iss, sub)`, roles, permissions, sessions, API keys, service accounts, agents |
| Permission matrix | MVP | `../templates/permission-matrix.md` | Every route/action maps to ≥1 permission; tests enumerate it |
| Authz ADR with ReBAC/policy triggers | MVP | `../templates/adr-madr.md` | Triggers concrete; `check()` interface defined |
| Session policy spec | MVP | — | Timeouts, revocation events, step-up action list |
| Audit event catalog | MVP | — | Event list, schema, redaction, retention per plan, a test per event |
| Threat model | MVP (per flow) | `../templates/threat-model.md` | DFD, STRIDE per element, LINDDUN if PII, mitigations → rule IDs |
| Key-management design | MVP | — | Hierarchy, rotation, tenant key-ID, CMEK revocation behavior |
| Dependency / supply-chain policy | MVP | — | Lockfile, cooldown, script allowlist, pinning, SBOM/signing by tier |
| VDP + `security.txt` + fix-SLA policy | MVP | — | Contact, safe harbor, SLA 24h/72h/30d/90d, exception process |
| Agent / MCP access policy | MVP (scopes) / Growth (MCP) | — | Scope ↔ permission map, kill switch, approval list for destructive tools |
| SSO/SCIM sequence diagrams | Growth | Mermaid | SP- and IdP-initiated SSO, JIT, SCIM lifecycle, break-glass |
| ASVS checklist | MVP L1 / Growth L2 | — | Every item pass/fail/N.A. with evidence |
| Pentest scope + summary letter | Growth | — | Scope covers authz and cross-tenant tests; findings tracked |
| Questionnaire answer bank + trust center | Growth | — | Every answer has evidence + owner; trust center lists report, pentest, subprocessors, DPA |

## 8. Dated facts
- OWASP Top 10:2025 — A01 Broken Access Control, A03 Software Supply Chain Failures (new), A10 Mishandling of Exceptional Conditions (new) (as of 2026-01; RC Nov 2025, final reported Jan 2026).
- OWASP ASVS 5.0.0 released 2025-05-30, ~350 requirements in 17 chapters (as of 2025-05).
- NIST SP 800-63B-4 final (2025-07): AAL2 re-auth at least every 24 h and ≤1 h inactivity (SHOULD); a phishing-resistant option SHALL be offered; syncable authenticators not permitted at AAL3; AAL3 ≤12 h overall, ≤15 min inactivity (as of 2025-07).
- RFC 10017, OAuth 2.0 for Browser-Based Applications (BCP), ranks BFF first (as of 2026-08); its BCP number is [unverified].
- OAuth 2.1 is still an Internet-Draft; RFC 9700 (OAuth 2.0 Security BCP, Jan 2025) is the binding reference (as of 2026-12).
- OpenID AuthZEN Authorization API 1.0 Final on 2026-01-12. OpenFGA CNCF Incubating (2025-10); Cedar CNCF Sandbox (2025-10); OPA graduated (2021).
- MCP specification 2026-07-28: MCP servers are OAuth resource servers, MUST implement RFC 9728, clients MUST send RFC 8707 resource indicators, servers MUST validate audience and MUST NOT pass tokens through; Client ID Metadata Documents preferred, Dynamic Client Registration deprecated; Enterprise-Managed Authorization is a stable extension (as of 2026-07).
- OWASP Top 10 for Agentic Applications published 2025-12-09 (as of 2025-12).
- npm supply-chain incidents: s1ngularity/Nx (2025-08), Shai-Hulud (2025-09), Shai-Hulud 2.0 (2025-11, `preinstall`), Mini Shai-Hulud / TanStack (2026-05, malicious versions with valid provenance) (as of 2026-05).
- npm: classic tokens revoked (2025-11); `min-release-age` added in 11.10 (2026-02, off by default); npm 12 (2026-07-08) disables dependency install scripts by default with `npm approve-scripts` allowlisting; bypass-2FA tokens lose direct publish around 2027-01 (as of 2026-07). npm 12's `min-release-age` default is [unverified].
- pnpm 11: `minimumReleaseAge` defaults to 1440 minutes, `blockExoticSubdeps` and `strictDepBuilds` default true, `allowBuilds` replaces `onlyBuiltDependencies` (as of 2026); `trustPolicy` default [unverified].
- tj-actions/changed-files compromise via tag rewriting (CVE-2025-30066, 2025-03) (as of 2025-03).
- SLSA v1.2 (2025-11) added the Source track (as of 2025-11).
- Identity vendor landscape: Twilio closed its Stytch acquisition (2025-11); Auth.js moved under Better Auth (2025-09), which Vercel acquired (2026-07); FusionAuth acquired Permify (2025-11) (as of 2026-07). Pricing models split per-connection vs per-MAU; specific prices are [unverified] — re-check before quoting and model margin at 50 and 200 enterprise customers.
- SAML libraries have had repeated signature-handling CVEs; specific 2025 advisories are [unverified] — check the chosen library's advisory history.
- Stable standards: SCIM 2.0 (RFC 7643/7644), `security.txt` (RFC 9116), OIDC issuer identification (RFC 9207).

## 9. Sources
- https://www.ietf.org/ietf-ftp/rfc/rfc10017.html — browser OAuth BCP; BFF and cookie requirements.
- https://datatracker.ietf.org/doc/rfc9700/ — OAuth 2.0 Security BCP.
- https://top10.owasp.org/2025/0x00_2025-Introduction — OWASP Top 10:2025.
- https://github.com/OWASP/ASVS — ASVS 5.0.0 requirements.
- https://pages.nist.gov/800-63-4/sp800-63b/aal — NIST AAL session and authenticator rules.
- https://openid.net/specs/authorization-api-1_0-final.html — AuthZEN 1.0 PEP↔PDP interface.
- https://modelcontextprotocol.io/specification/latest/basic/authorization — MCP authorization rules.
- https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications/ — agent threat categories.
- https://github.blog/changelog/2026-07-08-npm-install-time-security-and-gat-bypass2fa-deprecation — npm 12 defaults.
- https://pnpm.io/supply-chain-security — pnpm cooldown and build allowlists.
- https://nx.dev/blog/s1ngularity-postmortem — CI and AI-CLI abuse lessons.
- https://slsa.dev/blog/2025/11/announce-slsa-v1.2 — SLSA levels.
- https://workos.com/blog/enterprise-readiness-checklist-2026 — enterprise IAM checklist (vendor source).
- https://www.rfc-editor.org/rfc/rfc9116 — `security.txt`.
- https://www.rfc-editor.org/rfc/rfc7644 — SCIM 2.0 protocol.
