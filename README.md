# enterprise-saas

An agent skill that acts as the **end-to-end architect and fullstack engineer for production-ready,
enterprise-grade B2B SaaS**. Use it to design, build, audit or review a commercial SaaS, from scratch or when scaling
an MVP to enterprise standards.

It covers the whole lifecycle:
- UI/UX and enterprise product design
- frontend architecture
- security and IAM
- backend architecture
- multi-tenancy and monetization
- resilience and data engineering
- DevOps, SRE and production readiness (ORR)

You can call it as a whole or one module at a time.

## What makes it different

- **Maturity tiers.** Every rule is tagged `[MVP]`, `[Growth]` or `[Enterprise]`. The skill works out where you are
  and where you're going, and separates "required now" from "next tier". "Scale my MVP to enterprise" becomes a
  sequenced roadmap.
- **Four hard gates that are never deferred**, at any tier:
  - tenant isolation;
  - server-side deny-by-default authorization;
  - backups proven by restore;
  - audit events from day 1.

  In build mode the skill refuses to write code that violates one, and implements the compliant version instead.
- **Decides instead of hedging.** Defaults are set at the pattern level: Postgres, a modular monolith with a control
  plane, REST + OpenAPI, an outbox, a BFF session, OpenTelemetry and OpenTofu, each with explicit "deviate when"
  triggers. Language, framework and cloud are chosen per project through a selection matrix.
- **Interviews you first, skippably.** Seven core discovery questions, plus deep-dives for the modules in play. Answers
  persist in `docs/architecture/context.md`. Say "skip" and it proceeds on written, flagged assumptions.
- **Evidence over claims.** Audit findings need `file:line`. Volatile facts (versions, draft status, legal dates,
  prices) carry `as of` dates and are re-verified before being stated. It never says "SOC 2 compliant".
- **Writes real artifacts** into your repo: ADRs (MADR), NFR/SLO doc, threat model, risk register, ORR checklist and
  audit reports.

## Usage

```
/enterprise-saas                          # describe what you need; mode and modules are inferred
/enterprise-saas design                   # greenfield or new capability
/enterprise-saas audit all                # full enterprise-readiness audit of the current repo
/enterprise-saas review security          # review a PR/design against one module
/enterprise-saas build tenancy-billing    # implement with the module's standards enforced
```

With the plugin installed you also get one command per module:

```
/enterprise-saas:uiux   /enterprise-saas:frontend   /enterprise-saas:security   /enterprise-saas:backend
/enterprise-saas:tenancy-billing   /enterprise-saas:resilience-data   /enterprise-saas:devops-sre-orr
```

Each takes an optional mode and target, for example `/enterprise-saas:security audit src/auth`.

| Mode | Does |
|---|---|
| `design` | Discovery → decisions → ADRs, C4 diagrams, numeric NFRs, threat model, light ORR, risk register |
| `build` | Implements with a definition-of-done per change; blocks hard-gate violations; warns and registers tier gaps |
| `audit` | Inventory → hard gates → module passes → tier attained per module → evidence-backed findings → roadmap |
| `review` | PR/design/vendor review with blocking vs should-fix comments, each explaining *why* |

## Status: v0.1.0

449 rules across 7 modules. Tested with with-skill vs. no-skill evals on six tasks (design, audit, security review,
UI/UX, billing, build). On the round-2 assertions it scored **83% vs. 52%** for the same model without the skill, at
about 2× the tokens. It also lost points: two regressions were traced to gaps in the skill and fixed, but not yet
re-measured. Full method, per-eval results and caveats: [`evals/README.md`](evals/README.md).

## Install

### Claude Code: as a plugin (recommended, gives `/enterprise-saas:<module>`)

Add this repo as a plugin marketplace, then install the plugin from it:

```
/plugin marketplace add zackyalgiffari/enterprise-saas-skill
/plugin install enterprise-saas@enterprise-saas-marketplace
```

To try it for one session without installing anything, clone the repo and load it directly:

```bash
git clone https://github.com/zackyalgiffari/enterprise-saas-skill.git
claude --plugin-dir ./enterprise-saas-skill
```

Or make a local clone load in every session. A folder in `~/.claude/skills/` that contains `.claude-plugin/plugin.json`
loads as a plugin:

```bash
ln -s "$PWD/enterprise-saas-skill" ~/.claude/skills/enterprise-saas
```

Use one of these, not several, and don't also install the core skill folder on its own: it would appear twice.

### Claude Code: core skill only

```bash
ln -s "$PWD/enterprise-saas-skill/skills/enterprise-saas" ~/.claude/skills/enterprise-saas
```

Call it as `/enterprise-saas <mode> <module>`.

### Claude.ai, the API, and other agents

`skills/enterprise-saas/` is a self-contained skill in the open Agent Skills format: `SKILL.md` plus `references/`.
Zip that folder and upload it to Claude.ai, or copy it to wherever your agent loads skills from. The module wrappers
are Claude Code plugin conveniences; the core works without them.

## Layout

```
.claude-plugin/            plugin.json, marketplace.json
skills/enterprise-saas/    PORTABLE CORE
  SKILL.md                 router, tiers, hard gates, 12 core principles, 7-phase lifecycle, conventions
  references/
    discovery.md           the interview + default assumptions
    stack-selection.md     language / rendering / cloud / compute matrices + cloud equivalents
    compliance.md          SOC 2, GDPR, ISO 27001/27701, EU pack, sector packs, questionnaires
    modes/                 design, build, audit, review
    modules/               uiux, frontend, security, backend, tenancy-billing, resilience-data, devops-sre-orr
    templates/             ADR, context, NFR/SLO, threat model, risk register, ORR checklist, audit report, …
skills/<module>/SKILL.md   thin slash-command wrappers (plugin only)
evals/                     eval prompts, assertions, flawed-MVP fixture, helper scripts, results
docs/module-template.md    the structure every module file follows
DECISIONS.md               why every default is what it is (decision log + research digest + sources)
LICENSE                    MIT
```

## Maintaining it

- Facts go stale. Each module's §8 lists its dated facts. Review them quarterly, and update `DECISIONS.md` first, then
  the module.
- Keep `SKILL.md` under 500 lines. Keep the core frontmatter to the portable Agent Skills keys (`name`, `description`,
  `license`), with `description` ≤ 1,024 characters, so the core still uploads to Claude.ai and other agents.
- New rules follow `docs/module-template.md`: an ID, a tier tag, and Why / Verify / Prevents.
- Run the evals in `evals/` after substantive changes (method in `evals/README.md`).

## Disclaimer

The skill gives engineering guidance. Its compliance, legal, tax and accounting content is a starting point that it
tags for confirmation by qualified professionals. It is not advice.
