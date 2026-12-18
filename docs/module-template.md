# Module file template

Every file in `skills/enterprise-saas/references/modules/` follows this structure, so that Audit mode, the
consistency checks and future contributors can rely on it. The core `SKILL.md` (hard gates `HG-1..4`, principles
`CORE-01..12`, tiers, severity scale) is assumed to be already loaded when a module is read.

## Conventions

- **Rule line format.** The first line of a rule is exactly as shown below, so the rule can be found with grep. The
  tier tag is mandatory. A rule that enforces a hard gate also carries the gate tag:
  ```
  - **SEC-012** [Growth] Imperative one-line rule.
    - *Why:* the reason, naming the incident, standard or failure behind it.
    - *Verify:* how to check it in code, config, tests or logs. Be concrete.
    - *Prevents:* the anti-pattern or slop it rules out.
  - **SEC-001** [MVP] [HG-2] …
  ```
- **Numbering** is contiguous per prefix and grouped by topic. Never reuse an ID.
- **Tiers.** `[MVP]` is required everywhere. `[Growth]` is required at Growth and Enterprise. `[Enterprise]` is
  required only at Enterprise.
- **Links.** Use paths relative to the module file: sibling modules as `security.md`, templates as
  `../templates/<name>.md`, the core as `../../SKILL.md`. Refer to another module by file and section, not by a
  rule ID you haven't seen.
- **Volatile facts.** Versions, draft/RFC status, legal dates, vendor prices and limits are written inline with
  `(as of YYYY-MM)` and repeated in §8. Anything research could not verify says so.
- **Stack-agnostic.** The language, framework and cloud are chosen per project. Give examples for common stacks
  without implying one is the standard. Name cloud equivalents (AWS / GCP / Azure) when you mention a managed service.
- **No filler.** If a section doesn't apply, write one line saying so.

## Skeleton

```markdown
# <Module title> — module `<module>` (rule prefix `XXX`)

> Load when: <triggers>. Assumes ../../SKILL.md is loaded (HG-1..4, CORE-01..12, tiers).

## Contents
1. Scope · 2. Discovery deep-dive · 3. Decisions · 4. Rules by tier · 5. If the product has AI features ·
6. Slop detector · 7. Artifacts · 8. Dated facts · 9. Sources

## 1. Scope
Covers … / Does not cover … (→ sibling module).

## 2. Discovery deep-dive
| # | Question | Why it matters | Default if unanswered |

## 3. Decisions
### <n>. <Decision>
- **Default:** …
- **Deviate when:** concrete, observable triggers
- **Late cost:** what changing it later costs
- **Record as ADR:** yes/no

## 4. Rules by tier
### 4.1 <Topic>
- **XXX-001** [MVP] …
  - *Why:* … *Verify:* … *Prevents:* …

## 5. If the product has AI features
Rules in the same format (or "n/a").

## 6. Slop detector (Audit mode signals)
| Signal (grep pattern / file / config) | Suggests | Rule | Confirm by |
Audit mode treats a hit as a lead only, and confirms it by reading the code before reporting.

## 7. Artifacts
| Artifact | Tier | Template | Acceptance criteria |

## 8. Dated facts
- <fact> (as of YYYY-MM) — <source>  [unverified] where applicable

## 9. Sources
- <url> — why it matters
```
