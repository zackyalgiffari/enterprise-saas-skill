# Enterprise UI/UX & product design — module `uiux` (rule prefix `UX`)

> Load when the request touches any of these: the org, workspace or account model as users experience it; URLs and
> org switching; the admin console or settings; members, invites or seats; roles and how permissions show up in the
> UI; the SSO/SCIM onboarding experience; the audit-log viewer; data-dense tables; screen states; destructive or bulk
> actions; accessibility; i18n; the design system and tokens; white-labeling; staff/support access; or AI UX.
> Assumes `../../SKILL.md` is loaded (HG-1..4, CORE-01..12, tiers).

## Contents
1. Scope · 2. Discovery deep-dive · 3. Decisions · 4. Rules by tier · 5. If the product has AI features ·
6. Slop detector · 7. Artifacts · 8. Dated facts · 9. Sources

## 1. Scope

**Covers:**
- The account and org model as the user experiences it, and the `/o/{slug}` URL contract.
- Admin console information architecture (IA) and the three settings scopes: personal, org and staff.
- Members, invites, domain capture, and seat UX tied to billing.
- Role and permission UX.
- SSO/SCIM onboarding UX.
- The audit-log viewer.
- Enterprise data tables.
- Per-screen state inventory; destructive and bulk-action patterns.
- Accessibility, i18n, the design system and tokens, white-labeling.
- The staff console and consented "view as".
- AI UX.
- UX deliverables in Design mode.

**Does not cover** (one pointer each; don't duplicate):
- SSO/SCIM protocols, sessions and step-up, the audit-event pipeline, the authorization engine →
  [security.md](security.md) §4.
- Rendering pattern, BFF, client cache purge, CSP, performance budgets, FE test wiring →
  [frontend.md](frontend.md) §4.
- Entitlement checks, plans, pricing, seat billing logic, dunning states →
  [tenancy-billing.md](tenancy-billing.md) §4.

## 2. Discovery deep-dive

| # | Question | Why it matters | Default if unanswered |
|---|---|---|---|
| U1 | Who administers the product on the customer side: IT/security admin, team lead, or each user? | Sets how deep the admin console goes and whether SSO/SCIM setup must be self-serve | An IT admin persona exists from Growth on; self-serve setup |
| U2 | Can one person belong to several customer orgs (agencies, consultants, subsidiaries)? | Locks the account model (D1) | Yes: many-to-many memberships |
| U3 | Is there a natural unit below the org (project, workspace, team)? | Hierarchy depth (D1) | One workspace level |
| U4 | How many rows does the largest tenant have in its biggest table, and are bulk edits common? | Table architecture (UX-030..033) | Design for the largest tenant in `context.md`, at least 10k rows |
| U5 | Which languages and markets at launch and within 24 months? Any right-to-left (RTL) scripts? | i18n scope (D4) | English at launch, i18n-ready, no RTL yet |
| U6 | Any public-sector or education buyers (Section 508, EN 301 549, ADA Title II contracts)? | Accessibility ladder timing (D5) | No; ACR at Growth |
| U7 | Do customers need their own brand (reseller, agency, portal)? | White-label depth (D6) | No: tokens only until Growth |
| U8 | Does support need to see customer data to help? | Staff access model (D7) | Yes: consented, time-boxed "view as" |
| U9 | Does the UI have AI features or agent actions? | §5 applies | Assume yes |

## 3. Decisions

### D1. Org and account model (plan 3.1)
- **Default:** Org plus one optional workspace level, with **many-to-many memberships** that carry a role and a
  state (`pending` / `active` / `inactive`). The org is the billing and security boundary. Keep a slot in the model
  for a future "enterprise above orgs" layer, as GitHub Enterprise has.
- **Deviate when:**
  - The product has no natural sub-unit: use a flat org, still with M:N memberships.
  - A signed deal requires delegated admin per business unit: use a configurable hierarchy, recorded in an ADR.
- **Late cost:** Moving from `user.org_id` to memberships later means reworking sessions, URLs, caches and audit.
- **Record as ADR:** yes.

### D2. Where the active org lives (plan 3.2)
- **Default:** In the path, as `/o/{slug}/…`. Links stay shareable, and two orgs can be open in two tabs. The server
  resolves the slug and checks membership on every request.
- **Deviate when:** An Enterprise white-label customer has a custom domain (D6). Subdomains are used only for
  white-label or custom domains.
- **Late cost:**
  - Session-only org context breaks multi-tab use and deep links.
  - A subdomain per org brings wildcard TLS, cookie scoping, CORS and CSP complexity from day 1.
- **Record as ADR:** yes.

### D3. Design system (plan 3.3)
- **Default:** Accessible **headless primitives**, your own **DTCG design tokens**, and your own component layer.
  No coupling to a vendor's complete design system.
- **Deviate when:** An internal-only or back-office tool built by a very small team may adopt an enterprise design
  system (Carbon, Fluent 2, Atlassian). Write an ADR that accepts its look and its deprecation cycle.
- **Late cost:** A forced migration when the vendor changes course. Shopify deprecated Polaris React in favour of web
  components, leaving teams with missing components.
- **Record as ADR:** yes.

### D4. Internationalization (plan 3.4)
- **Default:** **i18n-ready from day 1**, even if the product launches in English only:
  - externalized MessageFormat strings;
  - `Intl` formatting;
  - a timezone per user;
  - CSS logical properties.
- **Deviate when:** A target market requires translations or RTL support. Add them at that point, on the trigger.
- **Late cost:** Retrofitting i18n touches every screen and every string.
- **Record as ADR:** no (it is a default). An ADR is needed when RTL is added.

### D5. Accessibility ladder (plan 3.5)
- **Default:**
  - MVP: WCAG 2.2 AA on core flows, axe checks in CI, and a keyboard-only pass.
  - Growth: a full manual audit and an ACR (VPAT 2.5Rev INT).
  - Enterprise: a re-audit every year and on major releases, plus 508 and EN 301 549 editions.
- **Deviate when:** Government or education buyers are early. Then the full AA conformance and the ACR come before
  the first sale.
- **Late cost:** Retrofitting is the most expensive kind of accessibility work, and a missing ACR stalls procurement.
- **Record as ADR:** no. Record it in `nfr-slo.md`.

### D6. White-label ladder (plan 3.6)
- **Default:**
  - From day 1, theming goes through tokens and resolver modifiers.
  - Growth: logo and brand colors per org.
  - Enterprise: custom domain, branded login and branded email templates.
- **Deviate when:** The customer's brand *is* the product (reseller or agency platforms). Then full white-label
  from MVP.
- **Late cost:** Hard-coded colors and copy have to be found and replaced across the whole codebase.
- **Record as ADR:** yes, if going beyond the default ladder.

### D7. Staff and support access (plan 3.7)
- **Default:**
  - A **separate staff console** behind staff SSO, MFA and IP restriction.
  - "View as" requires the customer's consent or a just-in-time (JIT) approval, and is time-boxed.
  - The user sees a banner while it is active.
  - It writes an audit entry the customer can see.
- **Deviate when:** Never toward less control. For maximum privacy, go further and allow no impersonation at all,
  with support working from logs only.
- **Late cost:** Unaudited impersonation is a finding in enterprise security reviews, and the trust it costs is hard
  to win back.
- **Record as ADR:** yes.

### D8. Admin console placement (adopted from research)
- **Default:** The admin console lives in the same app, as a separate **Admin** area gated by permission. Org
  settings and personal settings are cleanly separated. The staff console is a separate application (D7).
- **Deviate when:** Enterprise customers ask for an "enterprise above orgs" view that manages many orgs together.
- **Late cost:** Settings for different scopes get mixed on one page, and you need an IA redesign.
- **Record as ADR:** no.

### D9. UX deliverables in Design mode (plan 3.8)
- **Always produce:**
  - an IA map (personal / org / admin / staff scopes);
  - a per-screen state inventory;
  - a permission-UX matrix;
  - the key flows as Mermaid diagrams.
- **Produce only on request:**
  - Figma screens, through the Figma MCP if connected;
  - a coded prototype, through the `frontend-design` skill.
- **Why:** Visual fidelity locks decisions in early. The specs are what engineering and security review against.

## 4. Rules by tier

### 4.1 Org model and URL contract
- **UX-001** [MVP] Model users and orgs as **many-to-many memberships** carrying a role and a state (`pending`, `active`, `inactive`). Never use `user.org_id`.
  - *Why:* GitHub, Slack, Linear and Vercel all converged on memberships. Retrofitting them later reworks sessions, URLs, caches and audit.
  - *Verify:* The schema has a membership table, and there is no non-null org foreign key on the user. Deactivating a membership revokes that membership's sessions (mechanics in [security.md](security.md) §4).
  - *Prevents:* Single-org lock-in, and "create a second account to join another org".
- **UX-002** [MVP] Make the org the billing and security boundary. Allow at most one workspace level beneath it by default, and keep a nullable parent/enterprise reference so an "enterprise above orgs" layer can be added without migrating the data.
  - *Why:* Large customers eventually want central policy, SSO and billing across several orgs.
  - *Verify:* `org` has a nullable parent/enterprise reference. Billing and security settings attach to the org, not to the workspace.
  - *Prevents:* A redesign when the first multi-subsidiary customer arrives.
- **UX-003** [MVP] [HG-1] Carry the active org in the path (`/o/{slug}/…`). On every request the server resolves the slug to an org ID and checks membership. A "current org" held by the client is a navigation hint, never an authorization input.
  - *Why:* Org context derived from the URL without a membership check is cross-tenant access (IDOR).
  - *Verify:* An e2e test where a member of org A requests `/o/{b-slug}/…` gets a 404, not a 403, so the response doesn't confirm the org exists. Data loaders take the org from server context, not from client state.
  - *Prevents:* Org context that lives only in the session (breaks multi-tab), and tenants taken from the URL unchecked.
- **UX-004** [MVP] Always show the current org (name and avatar). The org switcher lists the user's memberships, and switching navigates to the new slug. A deep link into an org the user isn't a member of shows an "access needed / switch account" screen, not a blank page or a raw error.
  - *Why:* People who belong to several orgs act in the wrong org when the context isn't visible.
  - *Verify:* The switcher exists. The non-member deep-link screen is covered in the state inventory. The client cache is purged on switch, per [frontend.md](frontend.md) §4.
  - *Prevents:* Actions taken in the wrong tenant, and confusing dead ends.
- **UX-005** [MVP] Org slugs can be renamed, and old slugs redirect. Slug uniqueness is deliberately global, so treat the fact that a slug exists as non-secret and never encode confidential information in it.
  - *Why:* Global uniqueness is a known covert channel. It is acceptable only when it is a conscious choice.
  - *Verify:* A slug-history table or redirect table exists. Onboarding copy warns that slugs are visible.
  - *Prevents:* Broken bookmarks after a rename, and customer names leaked through slugs.
- **UX-006** [Enterprise] When a customer has several orgs, provide an enterprise account view: central SSO and policies, consolidated billing, and an audit log across orgs.
  - *Why:* An enterprise layer above orgs (GitHub Enterprise style) is a standard request at that tier.
  - *Verify:* An ADR exists for the enterprise layer. Policies set at enterprise level are inherited by orgs and visibly locked there.
  - *Prevents:* Admins configuring 20 orgs one at a time.

### 4.2 Admin console and settings IA
- **UX-007** [MVP] Split settings into three scopes and never mix them on one page:
  - **Personal:** profile, password/passkeys, MFA, active sessions, notifications, language, timezone.
  - **Org (admin console):** the section set in UX-008.
  - **Staff:** a separate console, see §4.12.
  - *Why:* Mixed scopes cause wrong-scope changes and confuse what an admin is changing for everyone.
  - *Verify:* The IA map shows each setting in exactly one scope.
  - *Prevents:* "Notification settings" pages that are secretly org-wide.
- **UX-008** [MVP] Give the admin console a home for every standard section from day 1. Populate each section at the tier its owning module requires: **General**, **Members & invites**, **Roles**, **SSO**, **Directory (SCIM)**, **Security policies** (session, MFA, IP allowlist), **Audit log**, **Billing & usage**, **API keys & service accounts**, **Integrations**, **Data** (export and delete), **AI settings**.
  - *Why:* Enterprise reviewers look for these places. A predictable IA avoids reshuffling navigation every quarter.
  - *Verify:* The IA map lists all the sections. Sections that aren't built yet show what's coming or how to get it (UX-021), rather than being absent.
  - *Prevents:* Settings scattered across random pages.
- **UX-009** [Growth] Each admin setting shows its last change (who and when), with a link to the filtered audit log. Risky changes need three things:
  - an **impact preview** (e.g. "142 members will be signed out");
  - an explicit confirmation;
  - step-up re-authentication (mechanism in [security.md](security.md) §4).

  Risky changes include enforcing SSO, IP allowlists, MFA requirements, domain capture and role changes for owners.
  - *Why:* These changes can lock out a whole company. Admins must see the blast radius before committing.
  - *Verify:* The risky-change list exists, and each item has a preview plus step-up in its flow spec.
  - *Prevents:* Toggles that log everyone out with one click.
- **UX-010** [MVP] Any policy that could lock admins out must check the acting admin's own access *before* applying, and must keep a break-glass path (UX-024). This covers SSO-required, IP allowlists and MFA enforcement.
  - *Why:* Self-lockout is a common support escalation and an outage for that tenant.
  - *Verify:* There is a test where enabling an IP allowlist that excludes the admin's current IP is blocked with an explanation.
  - *Prevents:* A tenant locked out by its own admin.
- **UX-060** [MVP] An org can never be left without an active Owner. Removing, demoting or deactivating the last Owner is blocked on every path (UI, API, SCIM, IdP group sync), and the UI offers an ownership transfer first.
  - *Why:* An ownerless org can't fix its own SSO, billing or access, so recovery becomes a support ticket with identity proofing.
  - *Verify:* Tests: the last Owner can't be removed via UI, API or a SCIM `active=false`; the SCIM change is held and the remaining admins are alerted.
  - *Prevents:* An IdP clean-up that silently orphans the org.

### 4.3 Members, invites and seats
- **UX-011** [MVP] Invites carry the role chosen at invite time. They expire, can be resent and revoked, and appear as `pending` in the member list. Accepting an invite attaches the user's *existing* account through a new membership.
  - *Why:* The many-to-many model (UX-001) only pays off if invites reuse the account.
  - *Verify:* There is an e2e test where an existing user of org A accepts an invite to org B and ends up with two memberships and one account.
  - *Prevents:* Duplicate accounts per org.
- **UX-012** [Growth] Domain capture. Once a domain is DNS-verified (mechanics in [security.md](security.md) §4), admins choose auto-join, request-to-join or invite-only for users with that email domain. Never capture or auto-join on an unverified domain.
  - *Why:* JIT or auto-join without domain verification lets anyone who controls a matching email address into the org.
  - *Verify:* The capture options are disabled until verification succeeds.
  - *Prevents:* Account takeover through unverified domain claims.
- **UX-013** [MVP] Show seats used and available before inviting. When an invite would exceed the seats paid for, show the cost impact *before* confirming. State the policy for when a removed or deprovisioned member frees a seat. Seat billing logic lives in [tenancy-billing.md](tenancy-billing.md) §4.
  - *Why:* Surprise seat charges are a top cause of billing disputes and lost trust.
  - *Verify:* The invite flow spec shows the seat and cost step.
  - *Prevents:* Silent auto-upgrades.
- **UX-014** [MVP] No dark patterns in seat, billing, cancellation or data flows: no pre-checked paid add-ons, no hidden auto-upgrades, reducing seats/downgrading/cancelling as reachable as buying, and no added friction on data export to keep a customer.
  - *Why:* Enterprise procurement and the EU Data Act's switching duties punish lock-in by friction (CORE-07).
  - *Verify:* Review the checkout and upgrade components for `defaultChecked`. Count the clicks to cancel against the clicks to buy.
  - *Prevents:* Confirmshaming, roach-motel cancellation, export friction.
- **UX-015** [Growth] The member list is an enterprise table (§4.7): filters for role, status, SSO/SCIM-managed and last active; bulk role change and removal with confirmation; CSV export.
  - *Why:* Admins of 500-person tenants manage members in bulk.
  - *Verify:* The table spec lists these filters and bulk actions.
  - *Prevents:* One-at-a-time member administration.
- **UX-016** [Enterprise] Users and groups managed by SCIM show synced fields as read-only, with a "Managed by <IdP>" lock and a pointer to where to change them. Manual edits that would drift from the IdP are disabled.
  - *Why:* Local edits get overwritten on the next sync, and the admin's change silently disappears.
  - *Verify:* The member detail view renders a lock state when the user's source is SCIM.
  - *Prevents:* Drift between the IdP and the app, and confused admins.

### 4.4 Roles and permission UX
- **UX-017** [MVP] Ship 3–5 built-in roles (for example Owner, Admin, Member, Billing, Viewer, adapted to the product). Give each a plain-language description and show the role × permission matrix to admins. The same matrix artifact ([permission-matrix](../templates/permission-matrix.md)) drives the server checks. Custom roles are an Enterprise feature; the engine is in [security.md](security.md) §4.
  - *Why:* A single "Admin" role fails security reviews. A matrix that is data, not code, lets custom roles arrive later without a redesign.
  - *Verify:* The UI's role descriptions and the backend's permission set come from the same source.
  - *Prevents:* `if (role === 'admin')` everywhere, and roles whose meaning nobody can explain.
- **UX-018** [MVP] [HG-2] **Hide** what a user can never reach. **Disable and explain** what they could get through a role ("Ask an Org Admin") or a plan ("Available on Business"). Hiding is never security: every action is still checked on the server.
  - *Why:* Explaining a disabled control teaches users what exists. Hiding a control the user can never use reduces noise. Server checks are the only boundary.
  - *Verify:* Each row of the permission-UX matrix states hide or disable for that control. API tests confirm denial without the UI.
  - *Prevents:* UI-only authorization, and features nobody knows they could get.
- **UX-019** [MVP] Render permission-dependent UI from permissions the server supplies *with* the page (or loaded before first render), so admin controls don't flicker in and out. Disable individual menu items rather than the whole menu trigger.
  - *Why:* Flicker leaks the existence of controls and looks broken. A disabled trigger hides everything the user *can* do.
  - *Verify:* There are no permission-gated components that render, then disappear after a client-side fetch.
  - *Prevents:* Admin-button flicker, dead menus.
- **UX-020** [MVP] Denials explain themselves. A 403 screen or a disabled control says which permission or plan is missing and who can grant it (by listing org admins). Error screens show the request/correlation ID.
  - *Why:* Unexplained denials become support tickets. The correlation ID connects a user report to the trace.
  - *Verify:* The no-permission state is in the state inventory for every gated screen. The error component renders the request ID.
  - *Prevents:* "Something went wrong" dead ends.
- **UX-021** [Growth] Plan-gated features show the right path for the viewer: owners and billing admins see an upgrade path, members see "ask your admin". The gate never interrupts work already in progress. The entitlement check is in [tenancy-billing.md](tenancy-billing.md) §4.
  - *Why:* An upsell aimed at someone who can't buy is noise. An upsell that blocks work is hostile.
  - *Verify:* The plan-gated state in the inventory has role-specific copy.
  - *Prevents:* Paywall modals over half-finished work.

### 4.5 SSO and SCIM onboarding UX
- **UX-022** [MVP] Sign-in is **email-first, with home-realm discovery**:
  - The user enters an email address.
  - If the domain belongs to an org with SSO configured, the user is routed to that org's IdP.
  - Otherwise, the user continues with a passkey or password.
  - Responses must not reveal whether an account exists.

  Build the email-first form at MVP even before SSO exists; it costs nothing and means adding SSO later doesn't need a
  login redesign. IdP routing switches on when SSO ships (Growth in [security.md](security.md) §4). Once SSO ships,
  it is available on every paid plan (no SSO tax, decision 4S.1).
  - *Why:* Enterprise users expect to land on their IdP without choosing "SSO" from a menu.
  - *Verify:* There is a flow spec. The responses for an unknown email and a known email are indistinguishable.
  - *Prevents:* An "SSO" button users can't find, and account enumeration.
- **UX-023** [Growth] Provide a **self-serve SSO setup portal** for customer admins:
  - guided steps per IdP (Okta, Entra ID, Google Workspace, generic SAML and OIDC);
  - the SP metadata URL, ACS URL and Entity ID displayed for copying;
  - IdP metadata accepted as a URL or as XML;
  - **DNS domain verification** (a TXT record) required before enforcement, JIT provisioning or domain capture.
  - *Why:* SSO setup that needs a support ticket delays deals and costs support time on every customer.
  - *Verify:* An admin can go from no SSO to a working SSO test without contacting staff.
  - *Prevents:* Setup by support ticket, and SSO on unverified domains.
- **UX-024** [Growth] **Test before enforcing.** "Require SSO" can't be enabled until the admin has completed a successful test sign-in. Enforcement:
  - shows its impact first (UX-009);
  - notifies members in advance;
  - keeps an audited **break-glass** owner login (passkey or password plus MFA).
  - *Why:* A wrong certificate or attribute mapping would otherwise lock the whole tenant out.
  - *Verify:* The enforce toggle is disabled until the test passes. Using the break-glass login emits an audit event (HG-4).
  - *Prevents:* Tenant-wide lockout during setup.
- **UX-025** [Enterprise] The SCIM setup UX includes a SCIM token shown once (with rotation), the endpoint URL, the last sync time, a sync log with errors in plain language, a group → role mapping UI, and an explanation of what deprovisioning does (sessions and API keys revoked, per [security.md](security.md) §4).
  - *Why:* Admins have to trust what deprovisioning does before they connect SCIM to their HR source.
  - *Verify:* The Directory section shows sync health and the mapping.
  - *Prevents:* SCIM that is a black box.
- **UX-026** [Growth] Show connection health:
  - warnings when a SAML signing certificate is close to expiry, sent to admins ahead of time;
  - the last successful sign-in per connection;
  - IdP errors translated into plain language, with a hint about what to fix on the IdP side.
  - *Why:* An expired IdP certificate is a predictable tenant-wide outage.
  - *Verify:* An expiry warning is in the notification catalog.
  - *Prevents:* Monday-morning "nobody can log in".

### 4.6 Audit-log viewer
- **UX-027** [Growth] Give org admins an **audit-log viewer**: filters for actor type (user, API key, agent, staff), actor, action, target, date range, IP and result; **on-behalf-of** shown for agents and staff; times in the viewer's timezone with UTC available; CSV export and a paginated API; the retention period displayed. The events themselves are an MVP requirement (HG-4). The pipeline is in [security.md](security.md) §4.
  - *Why:* Admins investigate incidents in the UI first. Auditors ask for exports.
  - *Verify:* The viewer reads from the audit store, not from application logs. Filters and export work on a tenant with large volume.
  - *Prevents:* "We log it, but only staff can see it".
- **UX-028** [Enterprise] Provide a UI to configure SIEM streaming: destination type, a test event, delivery status and the last error. Show the retention setting the plan allows.
  - *Why:* Enterprise security teams want audit events in their own SIEM.
  - *Verify:* The test-event button reports a delivered or failed result.
  - *Prevents:* Streaming that fails silently.

### 4.7 Enterprise data tables
- **UX-029** [MVP] Tables of tenant data sort, filter and paginate **on the server** with cursors, are sized for the largest tenant's row counts from `context.md`, and keep row identity stable across pages.
  - *Why:* Tables that load everything work in the demo and fail at your biggest customer.
  - *Verify:* No list endpoint used by a table returns an unbounded set. Load the table against a seeded large tenant.
  - *Prevents:* `?limit=10000` followed by client-side sorting.
- **UX-030** [Growth] Each user's sort, filter, column choices and density persist as **saved views**, which can be shared within the org. The URL reflects the filters, so a view can be linked.
  - *Why:* Power users rebuild the same view every day when nothing persists.
  - *Verify:* Reloading the page and opening a shared link both restore the view.
  - *Prevents:* Tables that forget their settings between visits.
- **UX-031** [Growth] Bulk actions follow one pattern: "select page" versus an explicitly labelled "select all N matching"; a contextual action bar; confirmation for destructive actions; async jobs with progress for long operations; a result summary listing per-item failures; undo wherever reversible.
  - *Why:* An ambiguous "select all" makes users delete the wrong 10,000 rows.
  - *Verify:* The bulk-action spec covers partial failure and undo.
  - *Prevents:* Silent partial failures, and accidental mass changes.
- **UX-032** [MVP] Tables can be operated by keyboard: rows and row actions are focusable, actions work without a mouse, and headers carry sort state for assistive technology.
  - *Why:* Data tables are the most common keyboard-accessibility failure in B2B apps.
  - *Verify:* A keyboard-only pass of the core tables, plus axe checks.
  - *Prevents:* Mouse-only grids.
- **UX-033** [Growth] Data-heavy screens offer a comfortable/compact density toggle and CSV export of the current view, with the filters applied.
  - *Why:* Operations users want density, occasional users want space, and both want their data out.
  - *Verify:* The density preference persists. The export matches the visible filters.
  - *Prevents:* One-size density, and exports that ignore the filters.

### 4.8 Screen states, feedback and destructive actions
- **UX-034** [MVP] Every screen in the [state inventory](../templates/screen-state-inventory.md) is designed for each state that applies: **empty**, **first-run**, **loading**, **partial**, **error** (with the correlation ID and a retry), **no-permission**, **plan-gated**, **read-only** (e.g. while past due), **suspended**.
  - *Why:* Designing only the happy path is a hallmark of generated UI. Enterprise users spend real time in these states.
  - *Verify:* The inventory has a design or spec reference for each screen × state, or a reason it is N/A.
  - *Prevents:* Blank screens, spinners that never end, raw stack traces.
- **UX-035** [MVP] Destructive actions:
  - name the object;
  - state the consequences (what is deleted, what can be recovered, and for how long);
  - require typed confirmation for irreversible org-level deletes (org, workspace, data purge);
  - offer an undo or soft-delete window when the data model allows it.

  Never use `window.confirm` for these.
  - *Why:* Generic "Are you sure?" dialogs are clicked through. Recovery windows prevent support escalations.
  - *Verify:* There is a spec per destructive action. The purge flow links to the export flow (CORE-07).
  - *Prevents:* One-click tenant deletion.
- **UX-036** [MVP] Feedback is not toast-only:
  - errors that need action stay next to the field or object they concern;
  - toasts are only for transient success;
  - status changes and errors are announced to assistive technology (live regions).
  - *Why:* Toasts disappear before users read them, and screen readers miss them.
  - *Verify:* Form errors render inline and are linked to their fields.
  - *Prevents:* Errors that vanish after 4 seconds.
- **UX-037** [Growth] Long-running work (exports, imports, bulk operations, provisioning) appears as a job with a status. Users can leave and come back to it, and they are notified when it completes.
  - *Why:* NN/g's guidance for complex applications: support resuming after interruption.
  - *Verify:* A jobs/activity surface exists, and the job state survives a page reload.
  - *Prevents:* "Don't close this tab" modals.
- **UX-038** [MVP] Past-due and suspended tenants see a **read-only** state with a clear path to resolve it. Data is never hidden as if it had been deleted, and never deleted because a payment failed. The dunning logic is in [tenancy-billing.md](tenancy-billing.md) §4.
  - *Why:* Customers in dunning are still customers. Losing their data ends the relationship.
  - *Verify:* The read-only and suspended states appear in the inventory for every write surface.
  - *Prevents:* Lockouts that look like data loss.

### 4.9 Accessibility
- **UX-039** [MVP] Meet **WCAG 2.2 AA** on the core flows: sign-in, invites, the core workflow, billing and settings. Run automated axe checks on key pages and components in CI (wiring in [frontend.md](frontend.md) §4), and do a keyboard-only pass of the core flows every release.
  - *Why:* WCAG 2.2 is now ISO/IEC 40500:2025, and buyers ask for conformance evidence.
  - *Verify:* The CI job exists. The keyboard-pass checklist is dated for each release.
  - *Prevents:* Clickable `div`s, focus traps, unlabeled inputs.
- **UX-040** [MVP] Apply the criteria new in WCAG 2.2, which matter most in SaaS:
  - **2.4.11** focus not obscured (sticky headers and toasts);
  - **2.5.7** an alternative to dragging (kanban boards, sliders);
  - **2.5.8** target size of at least 24×24 CSS px;
  - **3.3.7** redundant entry;
  - **3.3.8** accessible authentication: allow pasting and password managers, prefer passkeys, no cognitive puzzles.

  Also: no information conveyed by color alone, and a visible focus indicator.
  - *Why:* These criteria are exactly where dense enterprise UIs fail.
  - *Verify:* The checklist items are in the accessibility test plan. Status chips carry text or an icon as well as color.
  - *Prevents:* Drag-only UIs, color-only status, password fields that block paste.
- **UX-041** [Growth] Run a **full manual audit** with a screen reader, keyboard only, and zoom/reflow at 200% and 400%. Publish an **ACR** using the **VPAT 2.5Rev INT** edition. Never write "WCAG compliant" without the ACR behind it.
  - *Why:* Procurement asks for the ACR, not a claim. The INT edition covers 508, EN 301 549 and WCAG together.
  - *Verify:* The ACR file exists, is dated, and scopes the product version.
  - *Prevents:* Unsupported accessibility claims.
- **UX-042** [Enterprise] Re-audit every year and on each major release, and keep the 508 and EN 301 549 editions current for public-sector buyers. Track the ADA Title II obligations that reach you through state and local government contracts. Treat WCAG 3 as something to monitor, not a compliance target.
  - *Why:* An ACR older than the product it describes is rejected.
  - *Verify:* The ACR date is within 12 months and matches the current major version.
  - *Prevents:* Stale ACRs, and chasing a draft standard.

### 4.10 Internationalization
- **UX-043** [MVP] No hard-coded user-facing strings. Messages are externalized using ICU MessageFormat or MessageFormat 2.0 syntax, through a maintained library, so plurals, selection and variables are handled inside the message instead of by concatenating strings.
  - *Why:* Concatenated strings can't be translated correctly. Retrofitting means touching every screen.
  - *Verify:* An i18n lint rule flags literal text in components, and the message catalog exists.
  - *Prevents:* Strings like `"You have " + n + " item(s)"`.
- **UX-044** [MVP] Format dates, numbers, currencies and lists with `Intl` (or the platform equivalent) in the user's locale. Store times in UTC and display them in the **per-user timezone** set in personal settings. Show the timezone on time-critical data such as the audit log, schedules and SLAs.
  - *Why:* Enterprise teams span timezones. An ambiguous timestamp leads to a wrong incident timeline.
  - *Verify:* There are no hard-coded date formats like `MM/DD/YYYY`. A user-timezone setting exists.
  - *Prevents:* Dates in server-local time, and US-only formatting.
- **UX-045** [MVP] Lay out with **CSS logical properties** (`margin-inline-start`, `inset-inline-end`) and design for text expansion. No fixed-width labels, and no truncation of critical text.
  - *Why:* Logical properties make RTL support a configuration change instead of a rewrite, and translated strings often run much longer.
  - *Verify:* A lint rule flags `margin-left`, `padding-right` and `left:` in component styles.
  - *Prevents:* An RTL retrofit that touches every stylesheet.
- **UX-046** [Growth] When a target market triggers it, add translations and RTL support:
  - pseudo-localization in CI;
  - a translation workflow with locale fallbacks;
  - RTL visual-regression snapshots.

  Record the trigger in an ADR.
  - *Why:* Pseudo-localization finds truncation and concatenation bugs before translators do.
  - *Verify:* A pseudo-locale build exists, and an RTL snapshot exists for each key screen.
  - *Prevents:* Launching a locale nobody has looked at.

### 4.11 Design system, tokens and white-label
- **UX-047** [MVP] Build on **headless accessible primitives** (React Aria, Radix or the framework's equivalent) with your own component layer. Don't couple the product UI to a vendor's complete design system (D3).
  - *Why:* You own the look and the accessibility behaviour. Vendor DS deprecations, such as Polaris React moving to web components, become someone else's problem.
  - *Verify:* Product code imports components from the internal component layer only.
  - *Prevents:* A forced re-platform, and the generic "template" look.
- **UX-048** [MVP] Define **design tokens in DTCG format** (color, typography, spacing, radius, elevation, motion) and compile them to CSS variables or platform equivalents. Model light, dark and high-contrast themes as **resolver modifiers**. Components never hard-code hex values.
  - *Why:* Tokens make theming, white-labeling and contrast fixes changes to data, not code.
  - *Verify:* The token source files exist. A search for hex color literals outside token files comes back empty.
  - *Prevents:* Color values scattered across 400 files.
- **UX-049** [MVP] Keep a component inventory with states, usage notes and accessibility notes, and cover the design-system components with visual-regression tests (wiring in [frontend.md](frontend.md) §4).
  - *Why:* An undocumented component gets reimplemented three times.
  - *Verify:* The inventory lists each component's states. Visual snapshots exist for each one.
  - *Prevents:* Near-duplicate buttons, untested component states.
- **UX-050** [Growth] Offer **per-org logos and brand colors** through token overrides. Validate brand colors for contrast: either reject a color that fails AA or derive an accessible variant automatically.
  - *Why:* Customer brand colors routinely fail contrast against white text.
  - *Verify:* There is a contrast check on the brand-color input.
  - *Prevents:* A white-labeled UI that breaks accessibility.
- **UX-051** [Enterprise] Offer a **custom domain**, a **branded login** and **branded email templates**, with automatic TLS issuance and renewal, verified domain ownership, and removal of DNS records and custom-domain bindings at offboarding.
  - *Why:* Custom domains left dangling enable subdomain takeover, an explicit item on Azure's multitenant checklist.
  - *Verify:* The offboarding runbook includes custom-domain cleanup.
  - *Prevents:* Subdomain takeover, and certificates that expire on a customer domain.

### 4.12 Staff console and support access
- **UX-052** [MVP] [HG-4] If any form of "view as" or impersonation exists, it must require the customer's consent (org-level setting or per-ticket grant) or JIT approval by a second staff member; be **time-boxed** and **read-only by default**; show the user a **visible banner** while active; and write a **customer-visible audit entry** (actor = staff, on behalf of the user).
  - *Why:* Unaudited impersonation is a recurring red flag in enterprise security reviews.
  - *Verify:* The consent or JIT check sits in the impersonation flow. The audit event and the banner exist, and the session expires.
  - *Prevents:* Silent "login as user".
- **UX-053** [Growth] The **staff console** is a separate application behind staff SSO, MFA and an IP or device restriction. A customer session can never reach it. Write actions during "view as" need an explicitly elevated, audited grant.
  - *Why:* Mixing staff tooling into the customer app means a customer XSS or authorization bug can reach staff powers.
  - *Verify:* The staff console has a separate origin and separate auth, and the customer app has no route into it.
  - *Prevents:* `/admin/impersonate` buried inside the product.

### 4.13 Onboarding and complex-app patterns
- **UX-054** [Growth] Give admins a **setup checklist**: invite the team, verify the domain, connect SSO/SCIM, set security policies, connect integrations. Use staged disclosure and safe exploration (sample data, sandbox or undo), following NN/g's guidelines for complex applications.
  - *Why:* Getting an org to value depends on its admins finishing setup.
  - *Verify:* Checklist completion is tracked per org.
  - *Prevents:* Empty orgs that churn after the trial.

## 5. If the product has AI features

CORE-09 sets the defaults. These are the UI rules that apply them:
- **UX-055** [MVP] Label AI-generated content and AI-initiated actions in the UI, with an explainability affordance that says what the AI used and why. Carbon for AI is the reference pattern (an AI label plus an explanation popover).
  - *Why:* Enterprise buyers and EU AI Act Art. 50 transparency duties (applicable since 2026-08-02, as of 2026-08) expect users to know when output comes from AI. Confirm applicability with counsel (see `../compliance.md`).
  - *Verify:* Every AI surface in the inventory carries the label component.
  - *Prevents:* AI output that passes for human or system truth.
- **UX-056** [MVP] AI output that would change data goes through **accept / edit / reject**. It is never applied silently. Show the inputs or sources wherever you can.
  - *Why:* Keeping a human in the loop for consequential changes is Azure's SaaS-AI guidance, and it is what makes AI output auditable.
  - *Verify:* Every AI write path has a confirmation step. The accepted change is attributed in audit as AI-assisted.
  - *Prevents:* Hallucinated edits written straight to records.
- **UX-057** [MVP] **Org → AI settings** has a per-feature on/off switch for admins (the kill switch), and shows the data-use statement: no training on customer data unless opted in, and the AI subprocessors.
  - *Why:* "Can we turn it off, and is our data used for training?" are the first AI questions in procurement.
  - *Verify:* Turning a feature off removes it for every member, and the change is audited.
  - *Prevents:* AI that can't be controlled tenant-wide.
- **UX-058** [Growth] Agent actions are visible as agent actions. Activity feeds and the audit log show the agent's identity and on-behalf-of. Destructive tool calls show an approval prompt to a human. The policy lives in [security.md](security.md) §5.
  - *Why:* Without this attribution, admins can't tell a person's change from an agent's.
  - *Verify:* The audit viewer filters by actor type "agent".
  - *Prevents:* Untraceable agent changes.
- **UX-059** [Growth] When AI usage is metered, admins see consumption against the included pool and their caps, and receive alerts before overage. The metering is in [tenancy-billing.md](tenancy-billing.md) §4.
  - *Why:* Surprise AI charges are the main buyer complaint about consumption pricing in 2025–26.
  - *Verify:* The Billing & usage section shows AI credits, the cap and alert thresholds.
  - *Prevents:* Bill shock.

## 6. Slop detector (Audit mode signals)

| Signal (grep pattern / file / config) | Suggests | Rule | Confirm by |
|---|---|---|---|
| Non-null `org_id` / `tenant_id` foreign key on the users table; no membership table | Single-org account model | UX-001 | Read the schema and migrations |
| `localStorage.*(currentOrg\|activeTenant\|orgId)`; org read from session only, with no slug in routes | Client-held or session-only org context | UX-003 | Trace how loaders get the org; check the membership check |
| `isAdmin &&`, `role === 'admin'`, `can(` used only in components | UI-only authorization | UX-018, HG-2 | Find the server-side check for the same action |
| `plan === '`, `tier ==` in UI code | Hard-coded plan gating | UX-021 | Look for an entitlement API; see tenancy-billing.md |
| Literal JSX/template text such as `>[A-Z][a-z]+ [a-z]+` not wrapped in `t(` / `<Trans` / `FormattedMessage` | Hard-coded strings | UX-043 | Sample components; check for a message catalog |
| `toLocaleDateString()` with no locale; `'MM/DD/YYYY'`; `format(…, 'MM/dd` | Locale/timezone-unaware formatting | UX-044 | Check for a user timezone setting |
| `margin-left`, `padding-right`, `text-align: left`, `left:` in component CSS | No logical properties | UX-045 | Count occurrences against the use of logical properties |
| `<div onClick` / `<span onClick` without `role=`/`tabIndex` | Inaccessible controls | UX-039 | Run axe; do a keyboard pass |
| Hex colors `#[0-9a-fA-F]{3,8}` outside token files | No token system | UX-048 | Look for token source files |
| `toast.error(` as the only error handling in forms | Toast-only feedback | UX-036 | Check for inline field errors |
| `window.confirm(` / `confirm(` before deletes | Weak destructive-action confirmation | UX-035 | Read the delete flows |
| List fetches with `limit=1000+`, `all=true`, followed by client `.sort(` / `.filter(` | Client-side tables | UX-029 | Check the endpoint for pagination |
| Routes like `impersonate`, `loginAs`, `sudo`, `switchUser` | Unconsented impersonation | UX-052 | Check for consent/JIT, banner, audit event, expiry |
| "WCAG compliant" / "fully accessible" in docs with no ACR file | Unsupported claim | UX-041 | Look for a dated ACR |
| `defaultChecked` / pre-selected add-ons in checkout or upgrade components | Dark pattern | UX-014 | Read the billing flow |
| No empty, forbidden or error-state components anywhere | Happy-path-only UI | UX-034 | Compare against the state inventory |
| SAML/SSO settings with no "test connection" step before "enforce" | Lockout risk | UX-024 | Read the SSO settings flow |

Treat every hit as a lead. Read the code before reporting it as a finding.

## 7. Artifacts

| Artifact | Tier | Template | Acceptance criteria |
|---|---|---|---|
| IA map (personal / org / admin / staff scopes) | MVP | Mermaid in `docs/architecture/ux/ia.md` | Every setting appears in exactly one scope; every admin section from UX-008 has a home |
| Screen-state inventory | MVP | [screen-state-inventory](../templates/screen-state-inventory.md) | Every screen × state is either specified or marked N/A with a reason |
| Permission-UX matrix | MVP | [permission-matrix](../templates/permission-matrix.md) | Role × action × resource, with hide/disable per control; the same source as the backend checks |
| Key flows (sign-up, invite/accept, org switch, SSO setup and enforcement, upgrade/seat change, export, org deletion) | MVP | Mermaid sequence/flow diagrams in `docs/architecture/ux/flows.md` | Each flow shows its error, no-permission and plan-gated branches |
| Design token set and theme modifiers | MVP | DTCG JSON in the repo | Light and dark (plus high contrast at Growth) resolve; no hex literals in components |
| i18n checklist | MVP | Section in `nfr-slo.md` | UX-043..045 checked; lint rules in CI |
| SSO/SCIM onboarding flow spec | MVP (SCIM: Growth) | `docs/architecture/ux/sso-onboarding.md` | Domain verification, test-before-enforce, break-glass and SCIM lock states all specified |
| Component inventory | Growth | `docs/architecture/ux/components.md` | States, accessibility notes and usage for every component; visual tests linked |
| Accessibility test plan and ACR | Growth | VPAT 2.5Rev INT | Manual audit dated; ACR scoped to a product version |
| UX writing and error-message guide | Growth | `docs/architecture/ux/writing.md` | Covers denials, destructive confirmations, empty states and AI labels |
| Figma screens / coded prototype | On request only | Figma MCP / `frontend-design` skill | Built from the specs above, not instead of them |

## 8. Dated facts

- WCAG 2.2 (W3C Recommendation, Oct 2023) was approved as **ISO/IEC 40500:2025**, announced 2025-10-21 (as of 2025-10). Source: W3C WAI news.
- WCAG 3 is a Working Draft (latest seen 2026-09-10). W3C says completion is years away and that it does not replace WCAG 2. Not a compliance target (as of 2026-09).
- The European Accessibility Act has applied since 2025-06-28. It targets consumer-facing services. B2B products where individuals can sign up without identifying as a business may be in scope (as of 2025-06). Confirm with counsel.
- ADA Title II: an interim final rule (2026-04-20) moved the deadline for large public entities to **2027-04-26**, still at WCAG 2.1 AA. Vendors are affected through contracts (as of 2026-04).
- The update of EN 301 549 to WCAG 2.2 has an unconfirmed status [unverified] (as of 2026-12).
- **VPAT 2.5Rev** (ITI, April 2025) has 508, EU (EN 301 549), WCAG and INT editions. A completed VPAT is an ACR (as of 2025-04).
- **DTCG Design Tokens specification 2025.10** was published stable on 2025-10-28, with Format, Color and Resolver modules. Resolver modifiers handle themes and brands. It is a Community Group report, not a W3C Recommendation (as of 2025-10).
- **MessageFormat 2.0** became stable in CLDR 47 (2025-03-13). The TC39 `Intl.MessageFormat` proposal was reportedly still at an early stage [unverified]; use library implementations (as of 2025-03).
- **Polaris React** was deprecated in favour of Polaris web components (released 2025-10-01), with community reports of missing components (as of 2025-10).
- **Carbon for AI** requires an AI label and an explainability affordance on AI components (as of 2025).
- **EU AI Act Art. 50** transparency obligations apply from 2026-08-02. Systems placed on the market before that date have until 2026-12-02 for machine-readable marking of AI output (as of 2026-08). Confirm applicability with counsel.

## 9. Sources

- https://www.w3.org/WAI/news/2025-10-21/wcag22-iso — WCAG 2.2 as ISO/IEC 40500:2025.
- https://www.w3.org/TR/WCAG22/ — the success criteria cited in UX-040.
- https://www.w3.org/WAI/WCAG3 — WCAG 3 status.
- https://www.itic.org/policy/accessibility/vpat — VPAT 2.5Rev editions.
- https://www.designtokens.org/tr/2025.10/ — DTCG stable spec, including the Resolver module.
- https://www.nngroup.com/articles/complex-application-design/ — guidelines for complex applications (resume, staged disclosure, safe exploration).
- https://smashingmagazine.com/2024/05/hidden-vs-disabled-ux — hide vs disable for permissions.
- https://workos.com/guide/a-guide-to-organization-modeling — the org/membership model.
- https://workos.com/blog/enterprise-readiness-checklist-2026 — enterprise UX expectations (vendor source).
- https://www.enterpriseready.io/ — the enterprise feature categories (SSO, audit, RBAC, team management).
- https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/checklist — dangling DNS and subdomain takeover.
- https://carbondesignsystem.com/guidelines/carbon-for-ai/ — AI label and explainability pattern.
