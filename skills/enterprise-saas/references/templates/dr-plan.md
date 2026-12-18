# Disaster recovery plan — <product>

- Owner: · Last drill: YYYY-MM-DD · Next drill: YYYY-MM-DD

## Objectives per tier of component
| Component | Tier | RPO | RTO | Backup method | Restore method | Last measured RPO/RTO |
|---|---|---|---|---|---|---|
| Primary Postgres | critical | ≤ 5 min (PITR) | ≤ 1–4 h | managed PITR + daily snapshot to immutable vault (separate account) | PITR to new instance; cutover | |
| Object storage | | | | versioning + replication | | |
| Search / vector index | rebuildable | n/a | | rebuild from source of truth | | |
| Config / secrets | | | | IaC + secret manager backups | | |

## Dependency inventory
| Dependency | Called from | Sync/async | Timeout | Retry policy | Fallback | Fail open / closed | Owner | Hidden regional dependency? |
|---|---|---|---|---|---|---|---|---|
| Identity provider | login, SSO | sync | | retry once then fail | | closed | | |
| Payment / billing provider | checkout, webhooks | async | | backoff + jitter | queue + reconcile | open (degrade) | | |
| LLM provider (if any) | AI features | sync | | | degrade feature | open (feature off) | | |

## Failure model
| Component | Failure type | Service impact | Customer impact | Mitigation (rule ID) or risk-register ID |
|---|---|---|---|---|
| One AZ | loss | | | static stability |
| One cell (if cells) | loss | | | |
| Region | loss | | | |
| Primary DB | failover / corruption | | | |

## Erasure runbook & deletion ledger
- Stores covered (must match the data map): Postgres · object storage · search/vector · caches · analytics/warehouse ·
  logs · backups (age-out ≤ <N> days) · subprocessors (deletion requests sent + confirmed)
- Ledger: every erasure writes `(tenant_id | subject_id, scope, requested_at, completed_at, stores[])`; the ledger is
  re-applied automatically after any restore, before traffic returns.
- Test: a synthetic test tenant is erased monthly and verified absent from every store.

## Scenarios
| Scenario | Detection | Decision owner | Runbook | Expected RTO |
|---|---|---|---|---|
| Bad migration / data corruption | | | PITR to before change; re-apply deletion ledger | |
| Single tenant data loss | | | single-tenant restore (Growth) | |
| AZ loss | | | static stability; no action expected | |
| Region loss | | | <failover if multi-region, else restore in alternate region from cross-region copies> | |
| Ransomware / credential compromise | | | restore from immutable vault in separate account | |
| Key loss / KMS outage | | | | |

## After any restore
- [ ] Re-apply the deletion ledger (no erased data may come back)
- [ ] Reconcile billing/usage ledger with the provider
- [ ] Notify affected tenants per contract
- [ ] Log measured RPO/RTO below

## Drill log
| Date | Scenario | Measured RPO | Measured RTO | Issues found | Actions |
|---|---|---|---|---|---|
