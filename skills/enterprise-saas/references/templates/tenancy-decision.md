# Tenancy decision record — <product>

> Pair with an ADR. One table per tier. Placement is a control-plane attribute: moving a tenant is an operation.

## Definition
- A tenant is: <company / workspace / …> · Billing boundary: … · Security boundary: …
- User ↔ org: many-to-many memberships (role + state on membership)

## Placement per tier
| Layer | Pool (default) | Bridge (Enterprise) | Silo (regulated / very large) |
|---|---|---|---|
| Compute | shared | shared | dedicated stamp/cell |
| Database | shared DB, `tenant_id` + RLS | dedicated DB or schema | dedicated cluster |
| Object storage | shared bucket, tenant prefix | dedicated prefix + per-tenant key | dedicated bucket/account |
| Search / vector | shared index, tenant filter in index | dedicated index | dedicated cluster |
| Keys | platform keys (tenant key-id reserved) | per-tenant DEK | CMEK/BYOK |
| Region | tenant attribute (home region) | chosen region | pinned region / sovereign |
| Cell | cell 0 (mapping exists) | assigned cell | own cell |
| Rate limits / quotas | per tier | per contract | per contract |

## Tenant context contract (HG-1)
| Layer | How tenant context arrives | How it's enforced | Test |
|---|---|---|---|
| Edge / BFF | session → org slug, membership check | | |
| API | request context from verified credential | `check()` | |
| DB | `SET LOCAL app.tenant_id` in txn | scoped repo + FORCE RLS | cross-tenant test |
| Cache | key prefix `t:{tenant}:` | | |
| Queue / jobs | tenant id in message; worker re-establishes ctx | | |
| Object storage | `tenants/{tenant}/…` | | |
| Search / vector | namespace / filter | | |
| Logs / traces | `tenant.id` attribute | | |

## Lifecycle state machine
```mermaid
stateDiagram-v2
  [*] --> provisioning
  provisioning --> active
  active --> past_due: payment failed
  past_due --> active: paid
  past_due --> suspended: grace expired (read-only)
  active --> suspended: admin / abuse
  suspended --> active
  active --> pending_deletion: cancel / offboard
  suspended --> pending_deletion
  pending_deletion --> deleted: retrieval window over → erase all stores → certificate
  deleted --> [*]
```

## Moves
- Pool → bridge/silo procedure: … (rehearsed on YYYY-MM-DD)
