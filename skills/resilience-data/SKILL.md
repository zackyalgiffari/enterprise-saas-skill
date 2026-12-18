---
name: resilience-data
description: >-
  enterprise-saas module — Resilience & data engineering: SLO/SLA ladder, timeouts/retries, failure modes, backups & DR, multi-region triggers, analytics, data classification, retention, erasure, export. Invoke as /enterprise-saas:resilience-data [design|build|audit|review] [target].
disable-model-invocation: true
argument-hint: "[design|build|audit|review] [target]"
---

# enterprise-saas · resilience-data

Run the **enterprise-saas** skill scoped to the `resilience-data` module.

1. Read the core skill: `${CLAUDE_PLUGIN_ROOT}/skills/enterprise-saas/SKILL.md` — the sibling `enterprise-saas`
   directory next to this skill's directory. It defines routing, maturity tiers, the hard gates, the core
   principles, the lifecycle and the output conventions. All of it applies.
2. Read the module: `${CLAUDE_PLUGIN_ROOT}/skills/enterprise-saas/references/modules/resilience-data.md`.
3. Mode: use the first argument if it is `design`, `build`, `audit` or `review`. Otherwise infer it from the request.
   The remaining arguments describe the target. Then read the matching
   `${CLAUDE_PLUGIN_ROOT}/skills/enterprise-saas/references/modes/<mode>.md`.
4. Follow the core operating loop with this one module in scope. Load another module, or the cross-cutting
   references (discovery, stack-selection, compliance, templates), only when this module or the mode file points
   you there.
