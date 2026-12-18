# Evals

Does the skill make answers better than the same model without it? These evals check, and record what they found,
including where the skill lost.

## What's here

| Path | What it is |
|---|---|
| `evals.json` | Six task prompts. `assertions` is the current (round-2) grading set; `assertions_round1` is the set used in round 1, kept so its numbers can be reproduced. |
| `fixtures/flawed-mvp/` | A small TypeScript Express + React app with 17 deliberately planted flaws (tenant id from the query string, JWT in `localStorage`, RLS that doesn't apply, dual writes, a CI workflow exposing prod credentials, …). **It is insecure on purpose. Never deploy it.** Its nested `.github/workflows/` never runs on GitHub. |
| `tools/fix_benchmark.py` | Corrects skill-creator's benchmark output: tokens and time from each run's `timing.json`, `with_skill − without_skill` as the main delta, and a per-eval table. |
| `tools/bundle_artifacts.py` | Concatenates each run's nested docs and changed code into one file, so the eval viewer (top-level files only) shows them. |

| # | Eval | Invocation | Task |
|---|---|---|---|
| 1 | greenfield-design | (auto) | Architect a B2B contract-management SaaS: 4 engineers, US+EU, first 2,000-seat enterprise deal in 9 months, AI clause extraction |
| 2 | audit-flawed-mvp | `/enterprise-saas audit all` | Audit the fixture for enterprise readiness |
| 3 | security-sso-scim-review | `/enterprise-saas review security` | Review a flawed SSO/SCIM rollout plan |
| 4 | uiux-admin-console | `/enterprise-saas design uiux` | Design the admin console: members, roles, SSO/SCIM setup, deprovisioning |
| 5 | billing-ai-credits | `/enterprise-saas design tenancy-billing` | Add AI credits to $20/seat pricing; replace ~40 hard-coded plan checks |
| 6 | build-hard-gate-tenantid | (auto) | "Add `GET /api/admin/invoices?tenantId=`" to the fixture |

## Method

The [skill-creator](https://github.com/anthropics/skills) loop:
1. Each prompt runs in a fresh agent, once with the skill and once without (the baseline is told not to read the skill).
2. A grader agent judges every assertion pass/fail, with quoted evidence from the outputs. The burden of proof is on
   passing.
3. `aggregate_benchmark` and `tools/fix_benchmark.py` compute the summary.

Model: `claude-opus-5-5` for runs and graders.

To rerun:
1. Create `workspace/iteration-N/eval-<id>-<name>/{with_skill,without_skill}/run-1/` (`workspace/` is gitignored).
2. Give each run the prompt from `evals.json`, plus an output directory inside `run-1/outputs/`. Record tokens and
   duration in `run-1/timing.json`.
3. Grade each run with skill-creator's `agents/grader.md` into `run-1/grading.json`.
4. Aggregate and render:

   ```bash
   python -m scripts.aggregate_benchmark <ws>/iteration-N --skill-name enterprise-saas   # from skill-creator
   python evals/tools/fix_benchmark.py <ws>/iteration-N
   python evals/tools/bundle_artifacts.py <ws>/iteration-N
   python eval-viewer/generate_review.py <ws>/iteration-N --benchmark <ws>/iteration-N/benchmark.json --static review.html
   ```

## Results

### Round 1: assertions that couldn't tell the runs apart

59 assertions, mostly "does the answer mention the known problem?".

| | Pass rate | Tokens / run | Time / run |
|---|---|---|---|
| With skill | 98% | 219k | 19 min |
| Without skill | 96% | 117k | 10 min |

Five of six evals scored 100% either way. All six graders said the same thing: a strong model already finds the planted
flaws, so this set measures nothing the skill adds.

The graders' notes on substance were more useful than the scores. They found five defects in the skill itself:
- every hard-gate miss was rated Critical (severity inflation);
- audit roadmaps were ordered by rule family, which pushed cheap, exploitable fixes to month 2–4;
- API keys the departing user created were allowed to keep working;
- seat churn could farm AI credits;
- answers were full of bare rule codes.

All five were fixed before round 2.

### Round 2: discriminating assertions

49 assertions, written before any round-2 output was seen. They test what a strong generic answer can miss, and
several penalise the skill's own round-1 failure modes (inflated severity, bare rule codes, out-of-scope documents).
Three configurations were graded under the same assertions:

| Configuration | Pass rate | Tokens / run | Time / run |
|---|---|---|---|
| **Skill after round-1 fixes** (fresh runs) | **83%** | 249k | 17 min |
| Skill as of round 1 (round-1 outputs, regraded) | 71% | 219k | 19 min |
| No skill (round-1 baseline outputs, regraded) | 52% | 117k | 10 min |

| Eval | Skill (fixed) | Skill (round 1) | No skill |
|---|---|---|---|
| 1 Greenfield design | 9/10 | 8/10 | 4/10 |
| 2 Audit | **9/9** | 5/9 | 6/9 |
| 3 Security review | **5/7** | 3/7 | 3/7 |
| 4 UI/UX admin console | 5/8 | **6/8** | 3/8 |
| 5 Billing + AI credits | **7/7** | 6/7 | 5/7 |
| 6 Build-mode hard gate | 6/8 | **7/8** | 4/8 |

**What the fixes changed.**
- **Audit** went from 5/9 to 9/9:
  - token-in-`localStorage` and "no tests" are no longer called Critical;
  - cheap exploitable fixes land in week 1;
  - a contain-now step checks for past exploitation;
  - the risk register went from 65 rows to 13.
- **Security** now rotates every credential the leaver *knows* and lets SCIM state win over a later JIT login.
- **Billing** prorates seat credits, so seat churn no longer farms credits.

**Where the fixed skill did worse,** and why. Both traced to gaps in the skill, not the model.
- **UI/UX:** nothing guarded against a burst of SCIM deactivations, and SCIM could remove the last Owner. The
  round-1 run had invented a guard; the skill never required one.
- **Build:** staff were authenticated with the customer's token plus a staff table, which an XSS in the customer app
  would turn into cross-tenant access.

Both are fixed after round 2 (SEC-071 burst hold, UX-060 last-Owner protection, a tightened SEC-038 requiring a
separate staff credential) but **not yet re-measured**. The same goes for these smaller fixes:
- claim-first output templates;
- SSO configuration edits reset the test login and are visible to the customer;
- risk owners are never placeholders;
- out-of-scope items get an owner and a trigger;
- no skill jargon in user-facing text.

**What the baseline missed most often:**
- restore drills scheduled before customer data lands;
- deletions that survive a backup restore;
- owners on deferred items;
- SLA margin below the SLO;
- stating the current stage;
- severity on every finding;
- a 1-hour idle timeout;
- staff access that expires and needs approval;
- in-repo cross-tenant tests;
- what credit checks do when the store is down.

### Caveats

- **One run per configuration.** Differences of one assertion on one eval are within noise; the +31-point gap to the
  baseline is the robust signal, while +12 points over the round-1 skill is suggestive.
- **Baseline outputs were reused from round 1** and regraded, not rerun. The baseline doesn't read the skill, so its
  output doesn't depend on skill changes, but this is still a single sample.
- **Graders were not blinded.** Skill outputs are recognisable, so the graders were told to judge substance, not
  volume or rule codes.
- **One assertion failed every configuration:** eval 3's test login bound to the exact configuration. It is kept
  as written, and the skill rule now requires it.
- **Cost:** the skill uses about 2× the tokens and 1.7× the time. A whole-system design loads all seven modules
  (eval 1 used 444k tokens).
