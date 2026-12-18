# Mode: design

Use for greenfield products, new capabilities, "how should we architect X", and choices between options. The output
is decisions plus the artifacts that make them checkable. Code is out of scope unless asked.

## Steps

1. **Context.** Read the existing `docs/architecture/`. Run discovery (`../discovery.md`): the core questions, plus
   the deep-dives of the modules this design touches. Set the current and target tier.
2. **Scope.** State in two or three lines what is being designed and what is explicitly out of scope. Anything out
   of scope that the product will plausibly need later (a mobile app, an integration, a second region) goes in
   `risk-register.md` with an owner and a trigger, like any other deferral. Name the
   modules you will apply. **Artifacts follow scope.** A system design (no module named, or `all`) writes every
   artifact below. A single-module design writes that module's domain artifacts (step 9), `context.md`, ADRs for its
   irreversible decisions, and `risk-register.md`. It adds NFRs, threat-model rows and ORR items only for what the
   design itself changes (a new trust boundary gets threat-model rows), appended to existing files. If those files
   don't exist yet, put the rows in a short section of the module's own artifact instead of creating standalone
   NFR, threat-model or ORR documents for a UI or pricing question.
3. **Irreversible decisions first.** For each module in play, walk its §3 *Decisions* and settle them for this
   context: default, or deviate with the named trigger. Spend rigor where reversal is expensive:
   - tenancy and isolation model;
   - identity and org model;
   - datastore;
   - region and residency;
   - public API style and versioning;
   - stack (`../stack-selection.md`);
   - pricing and value metric.
   Reversible choices get one line each, not an ADR.
4. **Write ADRs** (`../templates/adr-madr.md`) for each irreversible decision. Each one states the deciding factor,
   the rejected options and the revisit trigger.
5. **Model the system.** Write C4 L1 (context) and L2 (containers) in Mermaid. Show the control plane separately from
   the application plane, and show where tenant context enters and how it flows (HG-1). Add a sequence diagram for
   any flow that crosses a trust boundary (login/SSO, webhook in, export).
6. **Make NFRs numeric** in `nfr-slo.md` (`../templates/nfr-slo.md`):
   - availability SLO per tier (from `../modules/resilience-data.md`);
   - p95/p99 latency for the critical journeys;
   - RPO and RTO;
   - the scale points from D5;
   - retention;
   - residency.
7. **Threat model** every new data flow (`../templates/threat-model.md`): STRIDE, plus LINDDUN where personal data is
   involved.
8. **Tenant lifecycle.** If tenancy is in scope, write the state machine and the onboarding/offboarding workflow
   (`../templates/tenancy-decision.md`).
9. **Domain artifacts** from the modules in play:
   - UX: IA map, state inventory, permission matrix;
   - billing: `pricing-entitlements`;
   - resilience: `dr-plan`.
10. **Light ORR.** Run the Architecture-phase subset of `../templates/orr-checklist.md`, i.e. the items marked
    *design*. Record the gaps.
11. **Register** everything deferred in `risk-register.md`.

## Output (in chat)

```
## Design: <scope>   (current tier → target tier, by <date>)
Assumptions: <only if discovery was skipped — each marked ⚠>
### Decisions
| # | Decision | Choice | Why (deciding factor) | ADR |
### Architecture
<Mermaid C4 L2 + any key sequence>
### Required now (<current/target tier>)
- <rule ID> <what to build>   …
### Next tier
- <rule ID> <what comes later> (trigger)
### Risks deferred
| Rule | Risk | Owner | Trigger | Tier due |
### Artifacts written
- docs/architecture/…
```

## Quality bar (check before answering)

- Every hard gate (HG-1..4) is visibly satisfied by the design. Name where.
- Every irreversible decision has an ADR, and none says "it depends" without a choice.
- NFRs are numbers with a measurement method. No adjectives.
- Every escalation beyond the defaults (microservices, Kubernetes, multi-region, Kafka, cells) cites a fired trigger
  (CORE-03).
- AI features, if any, have their module AI subsections applied (CORE-09).
- Facts with dates are tagged and were re-verified, or flagged as unverified (CORE-12).
