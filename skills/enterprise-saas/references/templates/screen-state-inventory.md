# Screen state inventory — <area>

> Every screen designs every state. Mark n/a with a reason.

| Screen | Empty | First-run | Loading | Partial | Error (w/ correlation ID) | No permission | Plan-gated | Read-only | Suspended / past-due | Offline/slow | Notes (a11y, i18n) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Members list | | | | | | | | | | | |
| Audit log | | | | | | | | | | | |
| <screen> | | | | | | | | | | | |

Conventions: loading uses skeletons not spinners for > 300 ms; errors say what happened, what to do, and show a
copyable correlation ID; no-permission names who can grant access; destructive actions confirm with the object name
and offer undo where possible.
