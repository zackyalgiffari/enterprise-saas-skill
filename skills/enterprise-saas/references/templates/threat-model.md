# Threat model — <feature / data flow>

- Date: YYYY-MM-DD · Author: · Reviewers:
- Scope: <the data flow / trust boundary being added or changed>
- Data classes involved: <Public / Internal / Confidential / Restricted; PII? PHI? secrets?>

## Data-flow diagram
```mermaid
flowchart LR
  user[User browser] -->|HTTPS, session cookie| bff[BFF]
  bff -->|tenant ctx + check()| api[API]
  api -->|SET LOCAL tenant| db[(Postgres + RLS)]
```
Trust boundaries crossed: <list>

## STRIDE (≈30 min; one row per relevant threat)
| # | Element / flow | STRIDE | Threat | Existing mitigation | Gap → action (rule ID) | Severity |
|---|---|---|---|---|---|---|
| 1 | | Spoofing | | | | |
| 2 | | Tampering | | | | |
| 3 | | Repudiation | | (audit event? HG-4) | | |
| 4 | | Information disclosure | cross-tenant read | (HG-1) | | |
| 5 | | Denial of service | noisy tenant | | | |
| 6 | | Elevation of privilege | | (HG-2) | | |

## LINDDUN (only if personal data is involved)
| Threat | Linking · Identifying · Non-repudiation · Detecting · Data disclosure · Unawareness · Non-compliance | Mitigation |
|---|---|---|

## If AI/agents are involved
- Prompt injection → tool misuse? Data exfiltration through tool output? Token passthrough? Cross-tenant retrieval?

## Decisions & follow-ups
- [ ] <action> — owner — due
