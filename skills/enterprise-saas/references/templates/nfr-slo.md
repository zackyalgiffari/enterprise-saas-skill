# Non-functional requirements & SLOs — <product>

> Every NFR is a number with a measurement method. No adjectives. Last reviewed: YYYY-MM-DD

## Scale points (from D5)
| Metric | Now | 12 months | 36 months |
|---|---|---|---|
| Tenants | | | |
| Users per tenant (median / max) | | | |
| Data per tenant (median / max) | | | |
| Peak requests/s (global / largest tenant) | | | |

## Critical user journeys & SLOs
| Journey | SLI (good events / valid events) | SLO target | Window | Measured where |
|---|---|---|---|---|
| Sign in (incl. SSO) | successful logins < 2 s / valid login attempts | 99.9% | 30d rolling | BFF + synthetic |
| <core workflow> | | | | |
| API (public) | non-5xx responses with p95 < X ms / valid requests | | | gateway |

## Latency budgets
| Endpoint / page | p95 | p99 |
|---|---|---|

## Availability, recovery & SLA
| Item | Value | Tier |
|---|---|---|
| Internal SLO (monthly) | 99.9% | MVP |
| Contractual SLA (always looser than SLO) | none / 99.9% / 99.95% | MVP / Growth / Enterprise |
| RPO | e.g. ≤ 5 min (PITR) | |
| RTO | e.g. ≤ 4 h (MVP) → ≤ 1 h | |

## Error-budget policy
- Budget = 1 − SLO over the window. When > 50% consumed mid-window: <action>. When exhausted: feature freeze for the
  affected service except reliability work, until back within budget; exceptions need <role> sign-off.
- Alerting: multiwindow burn-rate (see devops-sre-orr module).

## Other NFRs
| NFR | Target | Verification |
|---|---|---|
| Data retention (per class) | | |
| Residency | | |
| Max time to deprovision a user via SCIM | | |
| Export completion time for largest tenant | | |
| Cross-tenant isolation | 0 leaks; tests on every endpoint | CI |
