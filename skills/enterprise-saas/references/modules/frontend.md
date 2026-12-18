# Frontend Architecture — module `frontend` (rule prefix `FE`)

> Load when: choosing a rendering pattern or frontend framework, wiring login/session plumbing in the browser,
> client state and caching, CSP and browser security headers, typed API clients, frontend performance budgets,
> frontend testing, or native mobile/desktop clients. Assumes `../../SKILL.md` is loaded (HG-1..4, CORE-01..12, tiers).

## Contents
1. Scope · 2. Discovery deep-dive · 3. Decisions · 4. Rules by tier · 5. If the product has AI features ·
6. Slop detector · 7. Artifacts · 8. Dated facts · 9. Sources

## 1. Scope

**Covers:** rendering pattern and its invariants, browser-side session/BFF plumbing, rules for server-components and
server actions, CSRF/CORS/framing, CSP/Trusted Types/SRI/security headers, tenant isolation in client caches, typed API
client and runtime validation, API-first, flags and entitlement gating in the UI, performance budgets, frontend test
strategy, and short guidance for native clients.

**Does not cover** (one pointer each):
- Session *policy*, MFA, SSO protocols, dependency and supply-chain policy (npm/pnpm settings, lockfiles, cooldowns,
  SBOM, patch SLA): `security.md`.
- UX patterns, screen states, accessibility targets, i18n, design system, white-label: `uiux.md`.
- CI pipeline stages and flag rollout process: `devops-sre-orr.md`.
- API design (errors, pagination, versioning): `backend.md`.
- Entitlements: `tenancy-billing.md`.
- Language, framework, rendering and cloud choice matrix: `../stack-selection.md`.

## 2. Discovery deep-dive

| # | Question | Why it matters | Default if unanswered |
|---|---|---|---|
| 1 | Do any **logged-in** pages need SEO, public share previews or no-JS rendering? | Drives the rendering pattern (§3.1) | No. The authenticated app needs no SEO |
| 2 | What frontend framework does the team already ship well? | Team skill is the heaviest weight in the matrix | Use what the team knows, if it can meet the §4 invariants |
| 3 | Who patches the framework, and how fast can they ship a fix? | Server-rendering frameworks carry a monthly advisory cadence (§8) | A named owner; patch SLA from `security.md` (Critical 24h / High 72h) |
| 4 | Will customers embed your UI (iframes, widgets) in their own apps? | Separate origin, CSP and `frame-ancestors` allowlist (FE-016) | No embedding |
| 5 | Native mobile or desktop clients in the next 12 months? | Token handling and MDM differ (§4.11) | Web only, API-first |
| 6 | Largest views: rows per table, points per chart, real-time feeds? | Performance budgets, virtualization, transport | ≤10k rows, server-paginated; SSE for notifications |
| 7 | Target browsers and locked-down environments (VDI, old managed browsers, header-stripping proxies)? | CSP/Trusted Types enforcement, test matrix | Evergreen browsers, last 2 major versions |
| 8 | Offline use or real-time collaboration? | Cache partitioning, channel authorization | Online-only; real-time limited to notifications |

## 3. Decisions

### 3.1 Rendering pattern
- **Default:** none. Choose per project with `../stack-selection.md`. The factors are SEO need inside the app,
  interactivity density, team skills, and patch capacity. The options are:
  - a client-rendered app behind a BFF;
  - an SSR/loader framework behind a BFF (React Router framework mode, TanStack Start, SvelteKit, Nuxt, Angular SSR);
  - a server-components meta-framework (e.g. Next.js App Router), which also brings in §4.2.
- **Invariants, whatever you choose:**
  - HG-2: BFF with an `HttpOnly` session cookie, no tokens in browser storage (§4.1).
  - HG-1: tenant-scoped client caches (§4.5).
  - The CSP strategy in §4.4.
- **Deviate when:** not applicable. The choice itself is per project. Record it as an ADR naming the deciding factor.
- **Late cost:** high. Moving between patterns rewrites the data-loading layer and the session plumbing.
- **Record as ADR:** yes.

### 3.2 Token handling
- **Default (fixed by HG-2):** BFF pattern per RFC 10017. The browser holds an opaque `HttpOnly` session cookie and the
  BFF holds the tokens.
- **Deviate when:** proxying is truly impossible. Then use a token-mediating backend (still no refresh token in the
  browser). A pure public client is acceptable only for low-sensitivity, non-tenant data.
- **Late cost:** every API call is re-plumbed, and until then any XSS equals account takeover.
- **Record as ADR:** yes (it is part of the identity ADR).

### 3.3 API contract on the client
- **Default:** OpenAPI-first. The typed client is generated from the spec and responses are validated at runtime.
- **Deviate when:** a surface is internal-only and TypeScript end to end (tRPC or server actions). The public API must
  still exist (§3.6).
- **Late cost:** medium. Hand-written clients drift silently from the API.
- **Record as ADR:** no, unless you deviate.

### 3.4 Server state and tenant cache isolation
- **Default:** a server-state library (TanStack Query or the framework's loaders).
  - The tenant ID is in every cache key.
  - All caches are purged on org switch, logout and session expiry.
- **Deviate when:** never on isolation. The library choice is free.
- **Late cost:** another tenant's data flashing on screen is a reportable data leak.
- **Record as ADR:** no.

### 3.5 Repository and module structure
- **Default:**
  - One deployable frontend with tool-enforced module boundaries.
  - TypeScript example: pnpm workspaces + Turborepo.
  - Move to Nx when the repo is polyglot, has more than about 10 apps, or needs a project graph to enforce boundaries.
- **Micro-frontends:** no.
  - *Deviate when:* three or more autonomous teams must deploy UI independently, and shared-dependency drift plus a
    CSP/Trusted Types policy per remote are accepted costs.
- **Late cost:** medium. The build tool is also supply-chain surface (the s1ngularity attack came through Nx, see §8).
- **Record as ADR:** yes, for micro-frontends.

### 3.6 Clients: web + API-first (decision 4.2)
- **Default:**
  - Deep investment in the web app.
  - Every UI capability exists in the documented public API first, so mobile, CLI, integrations and AI agents are
    possible.
  - Native mobile/desktop gets the short guidance in §4.11.
- **Deviate when:** native clients are core to the product. Then add a full mobile ADR covering MDM, offline sync
  and release trains.
- **Late cost:** high. UI-only private endpoints become an API you never designed.
- **Record as ADR:** yes.

### 3.7 CSP strategy
- **Default:**
  - Nonce-based CSP for dynamically rendered pages; hash-based for static or CDN-cached pages.
  - `strict-dynamic` in both cases.
  - Report-Only from day 1, enforced at Growth.
- **Deviate when:** the framework's static shells or PPR can't carry a per-request nonce. Then use hashes for those
  routes and document which routes are dynamic.
- **Late cost:** retrofitting CSP onto a codebase full of inline scripts takes months.
- **Record as ADR:** yes (the security-headers spec).

### 3.8 Framework support line
- **Default:**
  - Pin to the framework's current LTS line.
  - Subscribe to its security advisories.
  - Meet the patch SLA owned by `security.md` (Critical 24h / High 72h).
- **Deviate when:** never. A framework with no LTS line needs a named owner who tracks majors.
- **Late cost:** running months behind during a monthly advisory cadence.
- **Record as ADR:** in the rendering ADR.

### 3.9 Feature flags in the UI
- **Default:**
  - Evaluated on the server through an OpenFeature-compatible provider.
  - The client receives resolved values only.
  - Flags never decide authorization.
- **Rollout process:** `devops-sre-orr.md`.
- **Record as ADR:** no.

### 3.10 Performance budget ladder (decision 4.4)
- **Default:**
  - `[MVP]` Budgets defined, and RUM switched on.
  - `[Growth]` A bundle-size budget blocks CI.
  - `[Enterprise]` Per-route Core Web Vitals SLOs with alerting and regression gates.
- **Record as ADR:** no. Budgets live in `nfr-slo.md`.

### 3.11 Test strategy (decision 4.3)
- **Default: all four layers are required at MVP:**
  1. Unit and component tests.
  2. E2E tests on critical paths, including cross-tenant negative tests.
  3. Automated accessibility tests (axe).
  4. Visual regression on design-system components and key screens.
- **Late cost:** regressions in multi-tenant UI ship silently.
- **Record as ADR:** no.

## 4. Rules by tier

### 4.1 Session, tokens and the BFF
- **FE-001** [MVP] [HG-2] The browser holds only an opaque session cookie; access and refresh tokens live server-side in the BFF.
  - *Why:* RFC 10017 (as of 2026-08) ranks BFF first for business apps. With tokens in browser storage, one XSS bug
    is full account takeover.
  - *Verify:* no `localStorage`/`sessionStorage`/IndexedDB writes of anything token-like. No `Authorization: Bearer`
    header built in client-bundle code. Network tab shows API calls carrying only the session cookie.
  - *Prevents:* JWT in `localStorage`; refresh tokens in JS-readable cookies.
- **FE-002** [MVP] [HG-2] Set session cookies with `Secure; HttpOnly; Path=/`, no `Domain` attribute, and the `__Host-` prefix. Use `SameSite=Strict` where the flows allow it; `SameSite=Lax` only with a documented reason (e.g. IdP return or deep links) plus FE-012.
  - *Why:* these are RFC 10017's cookie requirements. `__Host-` pins the cookie to one origin.
    `__Host-Http-` has only partial browser support (as of 2026-12, unverified), so don't depend on it yet.
  - *Verify:* inspect `Set-Cookie` in an E2E test or with `curl -I`.
  - *Prevents:* subdomain cookie injection; session cookies readable by scripts.
- **FE-003** [MVP] [HG-2] The BFF attaches tokens server-side, rotates or sender-constrains refresh tokens, and never returns them to the browser.
  - *Why:* RFC 10017 requires refresh tokens used by browser clients to be rotated or sender-constrained.
  - *Verify:* BFF code path; no response body or header carries a token.
  - *Prevents:* "token-mediating" setups that quietly send the refresh token to the SPA.
- **FE-004** [MVP] Logout and org removal end the server session and revoke the upstream refresh token, not just delete the cookie.
  - *Why:* a deleted cookie leaves a live server session that can be replayed. The revocation policy is owned by
    `security.md`.
  - *Verify:* E2E test: after logout, the old cookie value gets `401`.
  - *Prevents:* client-only logout.
- **FE-005** [MVP] Idle-timeout UX mirrors the server session policy: warn before expiry, re-authenticate without losing unsaved input where feasible, and never extend a session from the client alone.
  - *Why:* enterprise buyers configure timeouts per org (`security.md`). A UI that disagrees with the server is
    either insecure or loses user work.
  - *Verify:* the timeout value comes from the server; there's an E2E test for the expiry warning.
  - *Prevents:* `setInterval` keep-alive pings that defeat idle timeouts.

### 4.2 Server-rendered frameworks (apply when the matrix picks server components, server actions or loaders)
- **FE-006** [MVP] [HG-2] Every server action, server function, loader and RSC data-access path does its own authentication and `check()` call. Treat each one as a public, unauthenticated RPC endpoint.
  - *Why:* React2Shell (CVE-2025-55182, CVSS 10) showed the RSC Flight protocol is reachable without auth. Server
    actions are POST endpoints anyone can call.
  - *Verify:* every `'use server'` function, loader or action calls the session lookup and `check()` before touching
    data. A test calls an action with no session and gets a denial.
  - *Prevents:* "the page is protected, so the action is too."
- **FE-007** [MVP] [HG-2] Middleware or proxy (e.g. Next.js `proxy.ts`, formerly `middleware.ts`) may redirect and route, but is never the authorization check.
  - *Why:* CVE-2025-29927 (2025-03) bypassed middleware. In 2026-12 Next.js stated "Proxy is not an authorization
    boundary", so proxy bypasses are now treated as ordinary bugs.
  - *Verify:* removing the middleware check leaves every data path still denied (tested by FE-006).
  - *Prevents:* role checks living only in middleware.
- **FE-008** [MVP] [HG-1] Server actions and loaders take the tenant from the session, never from an argument, form field or hidden input.
  - *Why:* client-supplied tenant IDs are textbook BOLA/IDOR.
  - *Verify:* no `tenantId`/`orgId` parameter is trusted without a membership check. Test: tamper with the field and
    expect denial.
  - *Prevents:* `updateInvoice({ orgId, ... })` trusted as is.
- **FE-009** [MVP] Pass DTOs, not database rows, into client components, and mark data modules `server-only`.
  - *Why:* everything passed into a client component is serialized into the RSC payload and is visible to the user.
  - *Verify:* DTO mappers exist; `import 'server-only'` is in data-access modules; inspect the payload for internal
    fields.
  - *Prevents:* leaking `password_hash`, internal flags or other tenants' foreign keys in page payloads.
- **FE-010** [MVP] Pin the framework to a supported LTS line and meet the patch SLA from `security.md` (Critical 24h, High 72h).
  - *Why:* Next.js published 51 advisories in 2026, against 14 in 2025 (as of 2026-12). Monthly security releases
    are routine.
  - *Verify:* framework version vs current LTS; time from advisory to deploy in the change log.
  - *Prevents:* "we'll upgrade next quarter" with a CVSS 10 open.
- **FE-011** [Growth] Decide per route between a nonce CSP (dynamic) and a hash CSP (static, PPR or CDN-cached), and document it.
  - *Why:* a per-request nonce forces dynamic rendering and doesn't work with static PPR shells (as of 2026-12).
  - *Verify:* a route table in the security-headers spec.
  - *Prevents:* silently dropping CSP to make caching work.

### 4.3 Request forgery, cross-origin and framing
- **FE-012** [MVP] Every state-changing request carries a primary CSRF defense: a synchronizer token, a required custom request header on JSON APIs, or Fetch Metadata (`Sec-Fetch-Site`) **plus** a mandatory `Origin` check as fallback.
  - *Why:* the OWASP CSRF cheat sheet counts `SameSite` only as defense in depth.
  - *Verify:* a cross-site form POST, sent in a test, is rejected.
  - *Prevents:* "we use SameSite=Lax, so CSRF is solved."
- **FE-013** [MVP] Nothing changes state on `GET`, `HEAD` or `OPTIONS`.
  - *Why:* safe methods are prefetched, cached and exempt from most CSRF defenses.
  - *Verify:* route inventory: mutating handlers are POST/PUT/PATCH/DELETE only.
  - *Prevents:* `GET /invites/:id/accept` style links.
- **FE-014** [MVP] CORS uses an explicit origin allowlist. Never reflect the request `Origin` when allowing credentials, and never use `*` with credentials.
  - *Why:* a reflected origin with credentials lets any site read authenticated responses. Behind a same-origin BFF
    the app usually needs no CORS at all.
  - *Verify:* the CORS config; a test with `Origin: https://evil.example` gets no `Access-Control-Allow-Origin`.
  - *Prevents:* `res.setHeader('Access-Control-Allow-Origin', req.headers.origin)`.
- **FE-015** [MVP] Prevent framing with `Content-Security-Policy: frame-ancestors 'none'`, or an explicit allowlist for embeddable routes. `X-Frame-Options` is a legacy fallback only.
  - *Why:* clickjacking on admin actions, e.g. tricking an admin into "add owner".
  - *Verify:* header check in E2E.
  - *Prevents:* framable admin consoles.
- **FE-016** [Growth] Embeddable surfaces (widgets, customer iframes) run on a separate origin with their own CSP and narrowly scoped credentials. `postMessage` handlers validate `event.origin` and the message schema.
  - *Why:* embedding widens the attack surface into customers' pages.
  - *Verify:* embed origin config; handler code checks the origin before acting.
  - *Prevents:* `window.addEventListener('message', e => doAction(e.data))`.

### 4.4 Content security and headers
- **FE-017** [MVP] Ship a strict CSP in Report-Only mode from day 1, with a report endpoint.
  - The CSP: nonce or hash, plus `'strict-dynamic'`, `object-src 'none'`, `base-uri 'none'`.
  - `script-src` contains no `'unsafe-inline'` or `'unsafe-eval'`.
  - *Why:* report data collected early makes enforcement cheap. Retrofitting later is expensive (§3.7).
  - *Verify:* response headers; the report endpoint receives reports.
  - *Prevents:* allowlist-style CSPs that are trivially bypassed, or none at all.
- **FE-018** [Growth] Enforce the CSP on the authenticated app, and monitor violation reports.
  - *Why:* Report-Only blocks nothing.
  - *Verify:* `Content-Security-Policy` (not `-Report-Only`) on app routes; there's an alert or dashboard on report
    volume.
  - *Prevents:* a Report-Only policy that is never enforced.
- **FE-019** [Growth] Enforce Trusted Types (`require-trusted-types-for 'script'`), with named policies.
  - *Why:* Trusted Types became Baseline in 2026-02, and React 19.3 (2026-09) passes Trusted Types objects through
    natively. Earlier React versions stringified them.
  - *Verify:* CSP directive present; violation reports reviewed.
  - *Prevents:* DOM XSS sinks reachable from new code.
- **FE-020** [MVP] Never inject untrusted HTML. `dangerouslySetInnerHTML`, `v-html`, `[innerHTML]` and `{@html}` are allowed only with a maintained sanitizer (e.g. DOMPurify), and only for content that must be HTML. Render markdown with raw HTML disabled or sanitized.
  - *Why:* stored XSS in a multi-tenant app crosses users and admins.
  - *Verify:* grep the sinks (§6); each one has a sanitizer call next to it.
  - *Prevents:* rendering user markdown as raw HTML.
- **FE-021** [MVP] Keep third-party scripts on authenticated pages to an approved list. Any script loaded from a third-party origin carries SRI (`integrity` + `crossorigin`). Marketing tags and chat widgets stay off admin and data screens.
  - *Why:* every third-party script runs with full page privileges over tenant data.
  - *Verify:* the script inventory; `<script src=` tags without `integrity`.
  - *Prevents:* analytics pixels reading customer data in the admin console.
- **FE-022** [MVP] Send this security-header baseline on every response, asserted in an E2E or CI header check:
  - HSTS (`max-age` ≥ 31536000; `includeSubDomains`; `preload` once every subdomain serves HTTPS);
  - `X-Content-Type-Options: nosniff`;
  - `Referrer-Policy: strict-origin-when-cross-origin`;
  - a minimal `Permissions-Policy`.
  - *Why:* enterprise scanners and questionnaires check these first.
  - *Verify:* an automated header test.
  - *Prevents:* scanner findings blocking a security review.
- **FE-023** [MVP] No secrets in client bundles. Public env prefixes (`NEXT_PUBLIC_*`, `VITE_*`, `PUBLIC_*`) carry only values that are safe to publish.
  - *Why:* anything bundled is public.
  - *Verify:* CI scans the *built* bundle for key patterns; review env var names.
  - *Prevents:* `NEXT_PUBLIC_STRIPE_SECRET_KEY`.

### 4.5 Tenant isolation in the client
- **FE-024** [MVP] [HG-1] Every server-state cache key includes the tenant/org ID, e.g. `['org', orgId, 'invoices', params]`.
  - *Why:* a shared cache otherwise serves org A's data on org B's screen after a switch.
  - *Verify:* grep query-key definitions; there's a key-factory helper that requires `orgId`.
  - *Prevents:* `queryKey: ['invoices']` in a multi-org app.
- **FE-025** [MVP] [HG-1] On org switch, logout or session expiry, clear tenant data from the query cache, client stores, persisted stores (IndexedDB/`localStorage`) and service-worker caches.
  - *Why:* persisted caches outlive the session that wrote them.
  - *Verify:* E2E test: switch org, go offline, assert none of the previous org's data renders.
  - *Prevents:* stale tenant data on shared or kiosk machines.
- **FE-026** [MVP] [HG-1] The org in the URL (`/o/{slug}`) is a routing hint only. The server checks membership on every request, and the client never sends a tenant ID that the server trusts.
  - *Why:* this is decision 3.2. Path context keeps links shareable and lets different orgs run in different tabs.
  - *Verify:* tampering with the slug or an ID in the URL returns not-found/forbidden. Covered by FE-042.
  - *Prevents:* "the dropdown only shows your orgs, so it's safe."
- **FE-027** [MVP] [HG-1] Real-time channels (WebSocket/SSE) authenticate with the session and are authorized per subscription. Channel names include the tenant, and the server checks the subscriber's membership.
  - *Why:* channel names are guessable. Subscriptions are reads.
  - *Verify:* test: subscribing to another org's channel is refused.
  - *Prevents:* a `socket.join(req.query.room)` broadcast leak.
- **FE-028** [Growth] Different orgs work side by side in different tabs, and session events (logout, org removal) reach every tab (BroadcastChannel or storage events).
  - *Why:* enterprise admins and consultants work across several orgs at once.
  - *Verify:* E2E test with two contexts.
  - *Prevents:* the "last org selected wins" session-global context.

### 4.6 API contract and data handling
- **FE-029** [MVP] Generate the typed API client from the OpenAPI spec, regenerate it in CI, and fail the build on drift. No hand-written `fetch` calls with ad-hoc types.
  - *Why:* contract drift between UI and API is a silent runtime failure (CORE-12).
  - *Verify:* a generation script; CI diff check.
  - *Prevents:* `any`-typed responses.
- **FE-030** [MVP] Validate responses at trust boundaries at runtime, and validate forms with the same schema as the server where the stack allows it. Server validation stays authoritative.
  - *Why:* type systems vanish at runtime. Shared schemas stop client and server disagreeing.
  - *Verify:* schema imports in forms and API adapters.
  - *Prevents:* client-only validation treated as enforcement.
- **FE-031** [MVP] Be API-first: every product capability in the UI goes through the documented public API. BFF-only endpoints exist only for session and proxy concerns.
  - *Why:* this is decision 4.2. Integrators, mobile, CLI and AI agents need the same surface.
  - *Verify:* each UI data call maps to an operation in the OpenAPI spec.
  - *Prevents:* private "internal" endpoints that never get versioning or authz review.
- **FE-032** [MVP] Map RFC 9457 problem details to human messages, and show the correlation/request ID on every error state. Never render stack traces, SQL or raw server errors.
  - *Why:* support needs the ID. Stack traces leak internals (OWASP A10:2025 covers mishandled exceptional conditions).
  - *Verify:* the error boundary component; grep for `error.stack` in render code.
  - *Prevents:* "Something went wrong" with nothing support can trace.

### 4.7 Architecture, flags and gating
- **FE-033** [MVP] Evaluate feature flags on the server through an OpenFeature-compatible provider and send resolved values to the client. Flags never grant access.
  - *Why:* client-evaluated flags leak unreleased features and get misused as authorization.
  - *Verify:* no flag SDK secret in the bundle; authz checks don't read flags.
  - *Prevents:* `if (flags.adminPanel) showAdmin()` treated as security.
- **FE-034** [MVP] Plan and entitlement gating in the UI comes from the server's entitlement answer (see `tenancy-billing.md`). Never `plan === 'pro'` in client code. The server enforces.
  - *Why:* plan names change; custom deals break hard-coded checks (CORE-05).
  - *Verify:* grep for plan or tier string comparisons.
  - *Prevents:* features unlocked by editing JS.
- **FE-035** [Growth] Enforce frontend module boundaries with tools (lint rules or a project graph) between the app shell, design system, feature areas and the generated client.
  - *Why:* boundaries erode without enforcement.
  - *Verify:* a lint config that fails on forbidden imports.
  - *Prevents:* features importing each other's internals.
- **FE-036** [MVP] No micro-frontends unless the multi-team trigger (§3.5) has fired and is recorded in an ADR.
  - *Why:* CORE-03 (earned complexity).
  - *Verify:* ADR exists if module federation or similar is in use.
  - *Prevents:* micro-frontends for a team of five.

### 4.8 Performance budgets
- **FE-037** [MVP] Define per-route budgets in `nfr-slo.md`: Core Web Vitals at p75 (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1) and JS kB per route.
  - *Why:* CORE-12 asks for numbers, not "fast".
  - *Verify:* a budget table exists.
  - *Prevents:* "performance is fine on my laptop."
- **FE-038** [MVP] Real-user monitoring collects Core Web Vitals in production per route. Segment by tier or region, never by tenant ID as a metric label.
  - *Why:* lab numbers miss real enterprise networks. Tenant labels explode metric cardinality (`devops-sre-orr.md`).
  - *Verify:* a RUM dashboard per route.
  - *Prevents:* optimizing blind.
- **FE-039** [Growth] A bundle-size budget blocks CI.
  - *Why:* bundles creep by default.
  - *Verify:* a CI step fails on budget breach.
  - *Prevents:* a 3 MB admin console.
- **FE-040** [Growth] Paginate large collections on the server and virtualize them on the client. Never fetch everything to sort or filter in the browser.
  - *Why:* enterprise tenants have 100× the data of design partners.
  - *Verify:* list endpoints take a cursor; tables over a few hundred rows are virtualized.
  - *Prevents:* tables that freeze past 10k rows.
- **FE-041** [Enterprise] Per-route Core Web Vitals SLOs, with alerting and regression gates (synthetic + RUM).
  - *Why:* decision 4.4.
  - *Verify:* SLO definitions and alert rules exist.
  - *Prevents:* regressions found by customers.

### 4.9 Testing (all four layers required at MVP)
- **FE-042** [MVP] [HG-1] E2E tests cover critical paths (signup, login/SSO, invite, the core workflow, billing) and include cross-tenant negative tests: a member of org A cannot view or act on org B through URL tampering, deep links, cached data or real-time channels.
  - *Why:* this is the UI half of the HG-1 verification.
  - *Verify:* a Playwright (or equivalent) suite with a two-tenant fixture runs in CI.
  - *Prevents:* isolation that is only tested by hand.
- **FE-043** [MVP] Unit and component tests cover shared components and critical client logic (permission rendering, money and date formatting, form validation).
  - *Why:* cheap and fast feedback on the logic most likely to break.
  - *Verify:* coverage on the design system and domain utilities.
  - *Prevents:* untested formatting of money and dates.
- **FE-044** [MVP] Automated accessibility checks (axe) run in CI on key pages and components, and new violations block the merge.
  - *Why:* decision 3.5 requires WCAG 2.2 AA on core flows at MVP; the targets live in `uiux.md`.
  - *Verify:* an axe step in CI.
  - *Prevents:* accessibility debt that blocks the first ACR.
- **FE-045** [MVP] Visual regression tests cover design-system components and key screens.
  - *Why:* themed and white-label UIs regress visually without failing functional tests.
  - *Verify:* a screenshot suite with baselines (e.g. Vitest browser mode `toMatchScreenshot`, Playwright snapshots or a
    hosted service).
  - *Prevents:* broken dark mode or brand themes in production.

### 4.10 Framework lifecycle
- **FE-046** [Growth] Write and keep a frontend dependency and upgrade calendar: framework major and LTS end-of-life dates, plus the next planned upgrade.
  - *Why:* LTS windows end (e.g. Next.js 15.5 is in Maintenance LTS as of 2026-12). Unplanned majors under CVE
    pressure are the worst time to upgrade.
  - *Verify:* the calendar is in the rendering ADR or README.
  - *Prevents:* being forced into a major upgrade by an advisory.

### 4.11 Native mobile and desktop (short guidance; decision 4.2)
- **FE-047** [Growth] Native clients use OAuth Authorization Code + PKCE through the system browser (RFC 8252), store tokens in the Keychain/Keystore, and never embed client secrets.
  - *Why:* embedded webviews and plain storage defeat SSO and leak tokens.
  - *Verify:* the auth library config; storage API calls.
  - *Prevents:* passwords typed into an in-app webview.
- **FE-048** [Growth] Offline caches on devices are tenant-partitioned, encrypted at rest, and wiped on logout, org removal and SCIM deprovisioning.
  - *Why:* devices outlive employment.
  - *Verify:* the cache layer is keyed by org; a wipe hook exists.
  - *Prevents:* former employees keeping offline customer data.
- **FE-049** [Growth] App releases use phased rollout plus a server-enforced minimum supported version, so security fixes can be forced.
  - *Why:* you can't hotfix an app sitting in a user's pocket.
  - *Verify:* a version-gate endpoint; release-train docs.
  - *Prevents:* vulnerable versions living for years.
- **FE-050** [Enterprise] Support MDM/AppConfig managed configuration (e.g. a forced SSO domain or data-sharing restrictions) and remote wipe. Use certificate pinning only with backup pins and a remote kill switch.
  - *Why:* enterprise device management expects managed config. Pinning without a rotation plan bricks the app on
    certificate rotation.
  - *Verify:* AppConfig keys are documented; the pin-rotation runbook exists.
  - *Prevents:* outages caused by pinning.

## 5. If the product has AI features
- **FE-051** [MVP] Treat model output as untrusted input. Render it as text or sanitized markdown: no raw HTML, no auto-loading images from non-allowlisted hosts, and no auto-followed links.
  - *Why:* prompt injection can make a model emit markup that exfiltrates data through image beacons or links.
  - *Verify:* the renderer config; the image-host allowlist.
  - *Prevents:* XSS and exfiltration through chat output.
- **FE-052** [MVP] No model-provider API keys in the client. All model calls go through the backend, which applies tenant context, entitlements, metering and the admin kill switch (CORE-09).
  - *Why:* a client-side key is a public key; usage can't be attributed or capped.
  - *Verify:* grep for provider SDK imports in client code and `dangerouslyAllowBrowser`.
  - *Prevents:* leaked keys and unmetered AI spend.
- **FE-053** [MVP] Stream AI responses through the BFF (SSE or fetch streaming), with cancel, in-progress marking, and handling for errors mid-stream.
  - *Why:* the session cookie authorizes the stream; partial output must not look final.
  - *Verify:* the stream endpoint requires the session; the UI shows a cancel control.
  - *Prevents:* opening a direct browser connection to the model provider.
- **FE-054** [MVP] AI output is labeled, offers accept/edit/reject (pattern owned by `uiux.md`), and any AI-proposed action that changes data needs explicit user confirmation.
  - *Why:* CORE-09. EU AI Act Art. 50 transparency obligations apply from 2026-08-02.
  - *Verify:* the component inventory; tests that mutating suggestions require a confirm step.
  - *Prevents:* agents silently changing customer data from the UI.
- **FE-055** [Growth] When an admin disables an AI feature (kill switch or entitlement), its entry points disappear from the UI through resolved flags. The server enforces regardless.
  - *Why:* admins verify that their kill switch works by looking at the UI.
  - *Verify:* E2E test with the AI feature disabled at org level.
  - *Prevents:* AI buttons that error out after being "disabled".

## 6. Slop detector (Audit mode signals)

A hit is a lead only. Confirm it by reading the code before reporting.

| Signal (grep pattern / file / config) | Suggests | Rule | Confirm by |
|---|---|---|---|
| `localStorage.setItem(` / `sessionStorage.setItem(` near `token\|jwt\|access\|refresh` | Tokens in browser storage | FE-001 | Read what's stored and where it's read |
| `Authorization.*Bearer` in client-bundled files | Browser holds tokens | FE-001, FE-003 | Check whether the file ships to the browser |
| `document.cookie` reads; `js-cookie`/`Cookies.set(` with token values | JS-readable session | FE-002 | Inspect `Set-Cookie` flags |
| `'use server'`, `loader`, `action` functions with no session/`check` call | Unauthorized RPC | FE-006 | Trace each one to an auth call |
| Role checks only in `middleware.ts` / `proxy.ts` | Proxy as authz boundary | FE-007 | Call the handler directly |
| `orgId\|tenantId` in action args, form fields, hidden inputs | Client-chosen tenant | FE-008 | Check the server-side membership check |
| `Access-Control-Allow-Origin.*\*` with credentials, or set from `req.headers.origin` | CORS reflection | FE-014 | Test with a foreign Origin |
| `dangerouslySetInnerHTML\|v-html\|\[innerHTML\]\|\{@html` | XSS sink | FE-020 | Look for a sanitizer and the content source |
| `unsafe-inline\|unsafe-eval` in CSP; no CSP header at all | Weak or no CSP | FE-017 | Fetch the headers |
| `<script src="https://` without `integrity=` | Unpinned third-party script | FE-021 | Script inventory |
| `(NEXT_PUBLIC\|VITE\|PUBLIC)_.*(SECRET\|PRIVATE\|_KEY\|TOKEN)` | Secret in bundle | FE-023 | Scan the built bundle |
| `queryKey: \[` / cache keys with no org or tenant segment | Cross-tenant cache bleed | FE-024 | Read the key factory |
| No cache clear on org switch or logout (`queryClient.clear`, store reset) | Stale tenant data | FE-025 | E2E org switch |
| `socket.join(` / channel names from query params | Unauthorized subscriptions | FE-027 | Read the subscribe handler |
| `error.stack` / raw error rendered in JSX or templates | Internal leak | FE-032 | Error boundary review |
| `plan === \|isPro\|tier ===` in client code | Hard-coded gating | FE-034 | Find where the server enforces it |
| No `playwright.config`/E2E suite; no two-tenant fixture | Untested isolation | FE-042 | Test inventory |
| No `axe`/`@axe-core` in dev dependencies or CI | No accessibility gate | FE-044 | CI config |
| Provider SDK in client code; `dangerouslyAllowBrowser` | Client-side model key | FE-052 | Bundle check |

## 7. Artifacts

| Artifact | Tier | Template | Acceptance criteria |
|---|---|---|---|
| Frontend ADR (rendering pattern, framework + LTS line, state strategy, upgrade calendar) | MVP | `../templates/adr-madr.md` | Names the deciding factor from `../stack-selection.md`; lists the §4.2 rules if server components are chosen |
| BFF session sequence diagram (login, API call, refresh, logout, org switch) | MVP | Mermaid in the identity ADR or `../templates/threat-model.md` | Shows where tokens live; no token reaches the browser |
| Security-headers spec (CSP per route, report endpoint, enforcement date, header baseline) | MVP (enforced: Growth) | `../templates/adr-madr.md` | Exact policy strings; route table for nonce vs hash |
| Per-route performance budget | MVP | `../templates/nfr-slo.md` | LCP/INP/CLS at p75 + JS kB per route, with a measurement source |
| Frontend test strategy | MVP | in `nfr-slo.md` or the README | All four layers named; list of cross-tenant E2E scenarios |
| ASVS 5.0 frontend mapping (V3 Web Frontend, V9 tokens, V10 OAuth) | Growth | `security.md` checklist | Each requirement: pass, fail or N/A, with evidence |

## 8. Dated facts
- RFC 10017, "OAuth 2.0 for Browser-Based Applications", is a Best Current Practice ranking BFF first (as of 2026-08). The BCP number is
  reported inconsistently [unverified]. Source: rfc-editor.org.
- OAuth 2.1 is still an Internet-Draft in IESG processing. RFC 9700 (OAuth Security BCP, 2025-01) is the binding
  reference (as of 2026-12).
- `__Host-Http-` cookie prefix: partial browser support (as of 2026-12) [unverified].
- React 19.2 (2025-10) and React Compiler 1.0 (2025-10). React 19.3 (2026-09) adds native Trusted Types passthrough.
  React moved to the Linux Foundation (2026-02) (as of 2026-12).
- React2Shell, CVE-2025-55182 (2025-12-03): CVSS 10 unauthenticated RCE through RSC Flight deserialization.
  Follow-ups CVE-2025-55183 and CVE-2025-55184 (2025-12-11). Initial fixes were reported incomplete.
- Next.js 16 (2025-10-21) renamed `middleware.ts` to `proxy.ts`. Lines: 16.x Active LTS, 15.5 Maintenance LTS, latest
  16.5 (2026-12-02). Monthly security releases since 2026-07. 51 advisories in 2026, against 14 in 2025. "Proxy is not an
  authorization boundary" (2026-12-15). CVE-2025-29927, a middleware bypass (2025-03). Nonce CSP forces dynamic
  rendering (as of 2026-12).
- React Router v8 (2026-06-17); Remix v2 is end-of-life. TanStack Start 1.0 (2026-10-13) requires Vite 8 (2026-03-12).
  Angular 22 (2026-05) has stable Signal Forms and OnPush by default (as of 2026-12).
- Trusted Types is Baseline (2026-02; Firefox 148, Safari 26).
- Core Web Vitals "good" at p75: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1. INP replaced FID on 2024-03-12. Reports of a
  tighter INP threshold are unconfirmed [unverified] (as of 2026-12).
- Vitest 4 (2025-10-22) has stable Browser Mode and `toMatchScreenshot`.
- OpenAPI 3.2.0 (2025-09). OWASP Top 10:2025 (A03 Software Supply Chain Failures, A10 Mishandling of Exceptional
  Conditions). OWASP ASVS 5.0.0 (2025-05-30) with chapter V3 Web Frontend Security.
- s1ngularity (2025-08-26): an Nx publish-token theft through `pull_request_target` injection. Policy is in `security.md`.
- OpenFeature: CNCF project; its 2026 maturity level is [unverified].

## 9. Sources
- https://www.ietf.org/ietf-ftp/rfc/rfc10017.html — browser OAuth BCP: BFF ranking and cookie attributes
- https://datatracker.ietf.org/doc/rfc9700/ — OAuth 2.0 Security BCP
- https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html — CSRF defenses, Fetch Metadata
- https://top10.owasp.org/2025/0x00_2025-Introduction — OWASP Top 10:2025
- https://github.com/OWASP/ASVS — ASVS 5.0 (V3, V9, V10)
- https://nextjs.org/blog/december-2026-security-release — proxy is not an authz boundary; LTS lines
- https://nextjs.org/blog/how-were-using-ai-to-make-nextjs-more-secure — why the advisory volume is rising
- https://react.dev/blog — React2Shell advisories; React 19.3 Trusted Types
- https://nx.dev/blog/s1ngularity-postmortem — build tooling as supply-chain surface
- https://web.dev/articles/vitals — Core Web Vitals thresholds
