# Architecture context — <product>

> Maintained by the enterprise-saas skill. Re-read on every run; update instead of re-asking.
> Last updated: YYYY-MM-DD

## Tier
- Current tier: MVP | Growth | Enterprise
- Target tier: … by YYYY-MM (milestone: …)

## Discovery answers
| # | Question | Answer | Source (user / inferred from repo / assumption) |
|---|---|---|---|
| D1 | Stage & target | | |
| D2 | Buyer & deal shape | | |
| D3 | Regions & residency | | |
| D4 | Data sensitivity | | |
| D5 | Scale points | tenants 12m/36m: · users/tenant median/max: · data/tenant: · peak RPS: · largest tenant share: | |
| D6 | Team & constraints | | |
| D7 | Timeline, AI & commitments | | |

## Assumptions (unconfirmed)
- ⚠ D?: … (used because discovery was skipped on YYYY-MM-DD)

## Active compliance packs
- [x] SOC 2 + GDPR baseline  [ ] ISO 27001/27701  [ ] EU pack  [ ] HIPAA  [ ] PCI DSS  [ ] US public sector

## Stack (see ADRs)
| Concern | Choice | ADR |
|---|---|---|
| Backend language/runtime | | |
| Frontend rendering pattern | | |
| Cloud / compute | | |
| Datastore | PostgreSQL (default) | |
| Identity provider | | |
| Billing provider / MoR | | |

## Definition of a tenant
<what one tenant is — company? workspace? — and what is the billing & security boundary>
