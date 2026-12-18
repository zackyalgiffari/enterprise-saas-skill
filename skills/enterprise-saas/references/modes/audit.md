# Mode: audit

Use to assess an existing repo or MVP against the skill: "are we enterprise-ready", due diligence, gap analysis
before a big deal. The output is a scored, evidence-backed report and a sequenced roadmap. It is not a lecture.

## Procedure

1. **Context.** Read `docs/architecture/` if it exists. Ask D1 (stage and target) and D2 (buyer) if they're unknown.
   An audit without a target tier can't prioritize.
2. **Inventory the repo** before judging it:
   - languages and frameworks;
   - entry points (HTTP routes, server actions, RPC, jobs, webhook handlers, CLIs);
   - data stores and migrations;
   - auth and billing providers;
   - IaC;
   - CI workflows;
   - observability setup;
   - docs.
   Write a short inventory table. Every later finding refers to it.
3. **Hard gates first.** Check HG-1..4 across the whole repo before the module passes, because a gate failure
   changes everything that follows. **If anything is exploitable now** (cross-tenant read, auth bypass, exposed
   secrets, a CI path to production credentials), say so at the top of the report and add a *Contain now* section:
   the smallest mitigation per item (disable the route, rotate the secret, restrict the workflow), and a check of
   logs or audit data for past exploitation. That is incident triage, not roadmap work.
4. **Module passes, one at a time.** For each module in scope (all seven for a full audit):
   1. Load the module file.
   2. Run its §6 *slop detector* signals (grep patterns, files, config).
   3. **Confirm every hit by reading the code.** A grep match is a lead, not a finding. Discard false positives
      silently.
   4. Check the module's §4 rules for the target tier and below. For each, record **met**, **not met** (with
      evidence), **N/A** (with reason), or **can't verify from repo** (state what evidence is needed, e.g. restore
      logs, IdP config, cloud console settings).
   5. Write that module's findings before loading the next module.
5. **Score each module:** *tier attained* is the highest tier at which every applicable rule of that tier and below
   is met.
   - Any hard-gate violation makes the module **Below MVP**.
   - "Can't verify" items don't fail a tier on their own, but they appear in the report with the evidence request.
     Unverifiable items on HG-3 (restores) count as **not met** until evidence is shown. A backup nobody has restored
     doesn't count.
6. **Overall readiness** is the *lowest* module tier, because buyers judge by the weakest link. Report it next to the
   per-module scores.
7. **Roadmap**, sequenced by risk and effort, not by rule family:
   1. **This week:** the *Contain now* items, plus every Critical or High finding with effort S (a missing
      idempotency key, a stack trace in errors, a wrong webhook check). A cheap fix for something exploitable never
      waits for a structural milestone.
   2. **Hard-gate foundations**, ordered by dependency. For example, tenant context must come before RLS, and RLS
      before cross-tenant tests are meaningful.
   3. Remaining target-tier blockers (High), by dependency.
   4. Medium/Low items, grouped by theme.
   Estimate each item as S/M/L effort. Group items into milestones a team could ship, with dates only when the
   team's capacity is known (otherwise relative weeks).
8. **Write** the report from `../templates/audit-report.md` to
   `docs/architecture/audits/YYYY-MM-DD-<scope>.md`. Create `context.md` if it is missing.
   - Critical and High findings get the full finding format below. Medium and Low go in one table, one line each
     (rule ID, evidence, fix, effort). A report a team won't finish reading fixes nothing.
   - `risk-register.md` gets one row per Critical/High finding not fixed this week, and one row per *theme* for
     Medium/Low (e.g. "API conventions: 9 findings, see audit §X"), not one row per finding.

## Finding format

```
### [SEVERITY] <short title, in plain words> (<RULE-ID>)
- Evidence: path/to/file.ts:42–57 (quote the 1–3 decisive lines)
- Why it matters: <one sentence, concrete exploit or failure>
- Fix: <specific change; name the pattern / snippet>
- Tier: required at <MVP|Growth|Enterprise>   Effort: S|M|L
```

Severity follows the core skill (§8): Critical / High / Medium / Low.

## Honesty rules

- Never report a finding without evidence (`file:line`, config path, or "absent after searching <globs/patterns>").
- Never mark a rule "met" because of a comment, README claim or naming. Verify the behavior.
- When the repo can't show something (backups, IdP settings, on-call, SOC 2 status), list it under **Evidence
  requested**. Don't guess.
- Report what is good in one short section (*Strengths*), with evidence, so the team knows what to keep. Keep it
  short.

## Output (in chat)

- Overall readiness, and the table of per-module tier attained.
- The Critical findings in full. High findings one line each (title, evidence, fix, effort); the report has the rest.
- Counts of Medium and Low findings.
- The top of the roadmap.
- The report path.
