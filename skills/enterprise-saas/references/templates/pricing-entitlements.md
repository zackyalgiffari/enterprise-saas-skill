# Pricing & entitlements — <product>

> Prices live in the billing provider; **features and limits live in our entitlement module as data**. Code asks
> `entitled(tenant, feature)` / `limit(tenant, meter)` — never `plan == 'pro'`.
> Finance/tax notes: confirm with your accountant / tax advisor before relying on this.

## Value metric
| Candidate metric | Scales with customer value? | Predictable for buyer? | Measurable & auditable? | Verdict |
|---|---|---|---|---|

Chosen model: <e.g. platform fee + seats + included credit pool + overage; Enterprise annual commit>

## Plans × features × limits
| Feature / limit | Free/Trial | Team | Business | Enterprise | Type (bool / numeric / meter) |
|---|---|---|---|---|---|
| SSO (SAML/OIDC) | | ✓ | ✓ | ✓ | bool (every paid tier) |
| SCIM | | | | ✓ | bool |
| Audit log retention (days) | | 30 | 90 | 365+ / configurable | numeric |
| Audit log SIEM streaming | | | | ✓ | bool |
| Custom roles | | | | ✓ | bool |
| IP allowlist | | | | ✓ | bool |
| CMEK / BYOK | | | | ✓ (bridge/silo) | bool |
| Seats included | | | | | numeric |
| Credits included / month | | | | | meter |
| API rate limit (req/min) | | | | | numeric |
| SLA | none | none | 99.9% | 99.95% | contract |

## Per-tenant overrides
| Tenant | Override | Reason / contract | Expires |
|---|---|---|---|

## Meters (usage ledger)
| Meter | Event source | Unit | Dedupe key | Aggregation | Late-event window | Spend cap / alert defaults |
|---|---|---|---|---|---|---|

## Lifecycle hooks
| Billing event (webhook) | Entitlement effect | Tenant state effect |
|---|---|---|
| subscription created / upgraded | sync plan + add-ons | active |
| invoice payment failed | none | past_due → grace → read-only |
| subscription cancelled | downgrade at period end | pending_deletion after retrieval window |

## Revenue recognition notes (confirm with your accountant)
| Element | Treatment sketch |
|---|---|
| Subscription fee | ratable over the service period |
| Prepaid credits | contract liability until consumed; breakage only if estimable |
| Overage | recognized as consumed |
| Outcome-based fees | variable consideration, constrained |
