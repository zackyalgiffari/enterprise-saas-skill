# Mode: review

Use for a PR, a design doc or RFC, a vendor or library choice, or a question like "is this approach right?". The
review should be useful to a human reviewer and teach the reasoning, not just list rule IDs.

## Steps

1. **Understand the change.** Work out what it does, which surfaces it touches (API, data, auth, UI, infra, billing),
   and which modules apply. For a PR, read the diff *and* the surrounding code the diff relies on. Reviewing hunks in
   isolation misses missing checks.
2. **Hard gates first** (HG-1..4). Any violation is a blocking comment, whatever else is good.
3. **Module rules** for the touched surfaces, at the current and target tier.
4. **Design soundness.** Check that the change matches the ADRs, and that new complexity cites a trigger (CORE-03).
   Check that config changes are treated as deployments (CORE-06), and that exit, export and erasure still work
   (CORE-07).
5. **Classify** every comment:
   - **Blocking:** a hard gate, Critical or High, or a contract break without versioning.
   - **Should fix:** a rule at or below the target tier.
   - **Consider / next tier:** above the target tier, or a better alternative.
   - **Question:** the intent is unclear. Ask rather than assume.

## Comment format

```
[Blocking|Should fix|Consider|Question] <the issue, in plain words> (<RULE-ID>) — <file:line or doc section>
Why: <one sentence naming the failure, incident or standard behind the rule>
Suggest: <concrete change, small code snippet or wording>
Verify: <how the author proves the fix: a test, a config check, a query>
```

The *Why* line is the teaching part. Tie it to something real, e.g. "Session `SET` under PgBouncer transaction
pooling leaks tenant context to the next request", or "The Nov 2025 Cloudflare outage came from an unvalidated
generated config file".

## For design docs, RFCs and vendor choices

- Check the doc decides. Flag every "TBD" or "it depends" that gates an irreversible decision.
- Check that the NFRs are numeric, that a threat model exists for new data flows, and that a rollback or exit path
  exists.
- For vendors, check CORE-04: do you own the model (IDs, catalog, ledger, audit) behind a thin interface? What is the
  exit path? Check data residency, the subprocessor impact, whether the vendor trains on your data, and its pricing at
  10× scale. Re-verify volatile vendor facts before stating them (CORE-12).

## Output

Lead with a one-paragraph verdict: approve, approve with changes, or request changes, and why. Then the comments,
grouped by severity. For a PR, post or emit the comments exactly as they should appear. Don't pad with praise.
Mention a strength only when it's a non-obvious choice worth keeping.
