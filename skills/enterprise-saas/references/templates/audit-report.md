# Enterprise-readiness audit — <product / scope>

- Date: YYYY-MM-DD · Auditor: enterprise-saas skill (+ reviewers) · Commit: <sha>
- Current tier: … · Target tier: … by … · Active compliance packs: …

## 1. Summary
**Overall readiness: <tier attained or "Below MVP">** (lowest module score — buyers judge the weakest link)

| Module | Tier attained | Critical | High | Medium | Low | Can't verify |
|---|---|---|---|---|---|---|
| Hard gates (HG-1..4) | pass / FAIL | | | | | |
| uiux | | | | | | |
| frontend | | | | | | |
| security | | | | | | |
| backend | | | | | | |
| tenancy-billing | | | | | | |
| resilience-data | | | | | | |
| devops-sre-orr | | | | | | |

Top 3 risks in one sentence each:
1. …

## 2. Inventory
| Concern | Found | Where |
|---|---|---|
| Languages / frameworks | | |
| Entry points (routes, actions, jobs, webhooks) | | |
| Datastores / migrations | | |
| Auth / IdP | | |
| Billing | | |
| IaC / CI | | |
| Observability | | |

## 3. Findings
(Critical and High in full, here in the report; Medium/Low one line each in the table below)

### [CRITICAL] <title, in plain words> (HG-1, TEN-0xx)
- Evidence: `path/file.ts:42–57` — "<decisive line>"
- Why it matters: …
- Fix: …
- Tier: required at MVP · Effort: S|M|L

| Severity | Title | Rule | Evidence | Fix | Effort |
|---|---|---|---|---|---|

## 4. Evidence requested (could not verify from the repo)
| Rule | What we need | Why |
|---|---|---|
| HG-3 | Restore-test logs with measured RPO/RTO (last 3 months) | backups without restores don't count |

## 5. Strengths (keep these)
- … (evidence)

## 6. Roadmap
| Milestone | Items (rule IDs) | Effort | Unlocks |
|---|---|---|---|
| M0 — Hard gates | | | ability to sell at all |
| M1 — Target-tier blockers | | | <target tier> deals |
| M2 — Remaining | | | |

## 7. Registered deferrals
Rows added to `risk-register.md`: R-…, R-…
