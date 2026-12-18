# Discovery interview

Discovery is how the skill avoids generic answers. Run it before design work, and before an audit when tier or
context is unknown. It is **adaptive**: always cover the seven core questions, then add deep-dive questions only for
the modules in play. Each module file's §2 lists its own deep-dive questions.

## How to ask

1. **Read first.** Check `docs/architecture/context.md`, the ADRs and the README. Ask only what is still unknown.
   Infer what you can from the repo (stack, cloud, auth provider, billing provider) and ask the user to confirm it
   rather than asking it cold.
2. **Ask in small rounds.** Ask at most 4 questions per round. Use a structured question tool if one is available
   (e.g. AskUserQuestion); otherwise use a numbered list.
3. **Offer answers.** Every question offers 2–4 concrete options with a recommended one first, written as "(Recommended)
   because …".
4. **Respect a skip.** If the user says "skip", "just assume" or "go", stop asking. Use the defaults below. Write them
   into `context.md` under *Assumptions (unconfirmed)*. In the output, mark each conclusion that rests on an
   assumption with `⚠ assumes <D#>`.
5. **Persist the answers** to `docs/architecture/context.md` (template: `templates/context.md`), so the next run
   doesn't repeat them.

## Core questions (always)

| # | Ask | Why it changes the answer | Default if skipped |
|---|---|---|---|
| **D1 Stage & target** | What is live today, and what is the next customer milestone and date? (e.g. "design partners now; first enterprise contract in ~2 quarters") | Sets the current and target tier, which decide which rules are "required now" | Current **MVP**, target **Growth** within 12 months |
| **D2 Buyer & deal shape** | Who buys: self-serve teams, mid-market, or enterprise IT/security? Typical ACV range? Product-led or sales-led? | Decides SSO/SCIM timing, contract shapes, the trial model and how deep procurement goes | Sales-assisted mid-market, ACV $10k–$50k, self-serve trial |
| **D3 Regions & residency** | Where are customers and users? Any data-residency or sovereignty demands (EU-only, country-specific, government)? | Region and cell model, the EU pack, stamps vs failover | US + EU customers; no residency commitment yet; **EU pack ON** |
| **D4 Data sensitivity** | What data do tenants put in? Business PII, health (PHI), cards, children's data, government, financial records, secrets/credentials? | Switches on compliance packs (`compliance.md`), sets classification and the key-management tier | Business PII only (names, emails, work content); no PHI/PCI |
| **D5 Scale points** | Tenants at 12 and 36 months? Users per tenant (median / largest)? Data per tenant? Peak request rate? Share of load from the largest tenant? | Tenancy placement, noisy-neighbor controls, the analytics path, load-test shape | 100 → 1,000 tenants; median 20 users, max 2,000; ≤10 GB/tenant; peak 50 RPS; largest tenant ≤20% of load |
| **D6 Team & constraints** | Engineers and their strongest languages? Ops/on-call experience? Existing stack, cloud and vendors? Budget constraints? | Stack selection (team skills weigh most), managed vs self-run, which "buy" choices fit | 3–8 engineers, no dedicated ops; nothing fixed yet |
| **D7 Timeline, AI & commitments** | Launch or deal dates? Anything already promised to a customer (SLA, SSO, SOC 2 report, data location)? Does the product have AI/LLM features or expose an API to agents? | Promises are constraints. AI turns on CORE-09 and each module's AI section | No promises made; **AI features likely**, so AI sections are ON |

### Which answers switch on which packs and tiers

- **D4 = PHI** turns on the HIPAA sector pack, a BAA with every subprocessor, and per-tenant keys from Growth.
  **D4 = cards** turns on PCI DSS: push scope to a hosted payment page or tokenization.
  **D4 = government** turns on FedRAMP/StateRAMP-type packs and FIPS-validated crypto.
  Details for all three are in `compliance.md`.
- **D3 includes EU** turns on the EU pack: Data Act switching and export, GDPR transfers, AI Act transparency if
  there are AI features, EAA if consumers can sign up.
- **D2 = enterprise IT buyer** or **D1 target = Enterprise** makes every `[Enterprise]` rule on the identity,
  audit and SLA paths part of "required now".
- **D5 largest tenant > ~30% of load, or D3 demands residency** triggers the tenancy placement deep-dive
  (`modules/tenancy-billing.md`).

## Deep-dive selection

| Request touches | Ask that module's §2 deep-dive |
|---|---|
| Org model, admin console, member/role UX, onboarding, a11y, i18n, white-label | `modules/uiux.md` |
| Web/mobile client, rendering, framework, client security, performance | `modules/frontend.md` |
| SSO, SCIM, roles/permissions, API keys, audit, encryption, supply chain, compliance timing | `modules/security.md` |
| API, services, data model, async, integrations, webhooks | `modules/backend.md` |
| Tenancy, isolation, onboarding/offboarding, pricing, plans, metering, invoicing | `modules/tenancy-billing.md` |
| SLAs, DR, outages, analytics, retention, deletion, export | `modules/resilience-data.md` |
| Infra, CI/CD, environments, monitoring, on-call, launch readiness, cloud cost | `modules/devops-sre-orr.md` |

## When skipping is not safe

Even after a skip, ask **one** blocking question in these two cases, because the answer would flip the design:

- **D4 is unknown and the domain suggests regulated data** (health, payments, children, public sector).
- **The request is a public-facing commitment**, such as SLA wording or a security-questionnaire answer, and the
  facts it depends on are missing.
