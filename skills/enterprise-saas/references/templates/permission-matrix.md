# Permission matrix — <product>

> Source of truth for both backend `check()` and frontend permission UX. Stored as data, not code.
> Built-in roles: 3–5. Custom roles: Enterprise tier. Deny by default.

## Resources × actions × roles
| Resource | Action | Owner | Admin | Member | Viewer | Billing admin | Notes (plan-gated? step-up?) |
|---|---|---|---|---|---|---|---|
| org | update_settings | ✓ | ✓ | | | | |
| member | invite | ✓ | ✓ | | | | seat check via entitlements |
| member | change_role | ✓ | ✓* | | | | *cannot grant Owner |
| sso_connection | configure | ✓ | ✓ | | | | step-up re-auth |
| api_key | create | ✓ | ✓ | | | | |
| audit_log | read / export | ✓ | ✓ | | | | |
| billing | manage | ✓ | | | | ✓ | |
| data | export_all | ✓ | | | | | audit event |
| <domain resource> | read / write / delete | | | | | | |

## Principal types
| Principal | Gets roles via | Notes |
|---|---|---|
| user (via membership) | membership.role | |
| service account | assigned role | org-owned, not user-owned |
| api key | scopes ⊆ owner's permissions | |
| agent (AI / MCP) | scopes + on-behalf-of user | org kill switch; destructive tools need approval |
| staff | staff console, consented/JIT, time-boxed | audited, customer-visible |

## UX treatment
| Situation | Treatment |
|---|---|
| User can never get this (no role could) | hide |
| A different role could | disable + explain ("Ask an Admin") |
| A higher plan could | show plan-gated state + upgrade path |
| Read-only / suspended tenant | disable writes + banner |
