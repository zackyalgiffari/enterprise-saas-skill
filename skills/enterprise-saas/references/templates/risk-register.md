# Deferred-risk register

> Everything below the target tier that we consciously did not do (CORE-11). Hard gates (HG-1..4) never appear
> here — they are not deferrable. Review monthly and at each tier change.

| ID | Rule | What is deferred | Risk if it bites | Owner | Trigger to act | Tier due | Added | Status |
|---|---|---|---|---|---|---|---|---|
| R-001 | e.g. SEC-0xx | SCIM provisioning | manual deprovisioning delay at large customers | Backend lead | first customer > 500 seats asks | Enterprise | YYYY-MM-DD | open |

Owner is a named person or, when names are unknown, a role ("Backend lead", "Founder/CTO"). Never leave it blank,
`@owner` or "TBD": an unowned risk is not deferred, it is forgotten.
