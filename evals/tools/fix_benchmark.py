#!/usr/bin/env python3
"""Post-process skill-creator's aggregate_benchmark output for one iteration directory.

Why this exists:
- aggregate_benchmark only reads timing.json when grading.json has no timing block; graders often copy timing into
  grading.json, and the script then reports output *characters* as tokens. Tokens and time are re-read here from each
  run's timing.json (written from the executor's completion notification).
- Its summary delta compares the first two configurations alphabetically. Here the main delta is always
  with_skill - without_skill, and every other configuration is compared against with_skill in its own table.

Usage:  python evals/tools/fix_benchmark.py <workspace>/iteration-N [--model claude-opus-5-5]
Needs:  skill-creator at ~/.agents/skills/skill-creator (override with SKILL_CREATOR_DIR).
"""
import argparse, json, os, sys
from pathlib import Path

SC = Path(os.environ.get("SKILL_CREATOR_DIR", Path.home() / ".agents/skills/skill-creator"))
sys.path.insert(0, str(SC))
from scripts.aggregate_benchmark import load_run_results, aggregate_results, generate_markdown  # noqa: E402

PRIMARY, BASELINE = "with_skill", "without_skill"


def delta(a: dict, b: dict) -> dict:
    m = lambda s, k: s.get(k, {}).get("mean", 0)
    return {"pass_rate": f"{m(a,'pass_rate') - m(b,'pass_rate'):+.2f}",
            "time_seconds": f"{m(a,'time_seconds') - m(b,'time_seconds'):+.1f}",
            "tokens": f"{m(a,'tokens') - m(b,'tokens'):+.0f}"}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("iteration_dir", type=Path)
    ap.add_argument("--model", default="claude-opus-5-5")
    args = ap.parse_args()
    it = args.iteration_dir.resolve()
    b = json.loads((it / "benchmark.json").read_text())

    results = load_run_results(it)
    eval_dirs = {json.loads((d / "eval_metadata.json").read_text())["eval_id"]: d for d in it.glob("eval-*")}
    per_eval = {}
    for cfg, runs in results.items():
        for r in runs:
            t = json.loads((eval_dirs[r["eval_id"]] / cfg / f"run-{r['run_number']}" / "timing.json").read_text())
            r["tokens"], r["time_seconds"] = t["total_tokens"], t["total_duration_seconds"]
            per_eval.setdefault(r["eval_id"], {})[cfg] = f"{r['passed']}/{r['total']}"
    for r in b["runs"]:
        match = next(x for x in results[r["configuration"]] if x["eval_id"] == r["eval_id"])
        r["result"]["tokens"], r["result"]["time_seconds"] = match["tokens"], match["time_seconds"]

    raw = aggregate_results(results)
    order = [c for c in (PRIMARY, BASELINE) if c in raw] + sorted(c for c in raw if c not in (PRIMARY, BASELINE, "delta"))
    summary = {c: raw[c] for c in order}
    summary["delta"] = delta(summary[PRIMARY], summary[BASELINE])
    for c in order[2:]:
        summary[f"delta_vs_{c}"] = delta(summary[PRIMARY], summary[c])
    b["run_summary"] = summary
    b["metadata"].update(executor_model=args.model, analyzer_model=args.model,
                         skill_path="skills/enterprise-saas", runs_per_configuration=1)
    (it / "benchmark.json").write_text(json.dumps(b, indent=2))

    md = generate_markdown({**b, "run_summary": {k: v for k, v in summary.items() if not k.startswith("delta_vs_")}})
    if len(order) > 2:
        md += "\n\n## All configurations\n\n| Configuration | Pass rate | Time | Tokens | Pass-rate delta of with_skill |\n|---|---|---|---|---|\n"
        for c in order:
            s = summary[c]
            d = "—" if c == PRIMARY else (summary["delta"] if c == BASELINE else summary[f"delta_vs_{c}"])["pass_rate"]
            md += (f"| {c} | {s['pass_rate']['mean']*100:.0f}% | {s['time_seconds']['mean']:.0f}s | "
                   f"{s['tokens']['mean']:.0f} | {d} |\n")
    md += "\n\n## Per eval (assertions passed)\n\n| Eval | " + " | ".join(order) + " |\n|---|" + "---|" * len(order) + "\n"
    for eid in sorted(per_eval):
        md += f"| {eval_dirs[eid].name} | " + " | ".join(per_eval[eid].get(c, "—") for c in order) + " |\n"
    (it / "benchmark.md").write_text(md)
    print(md)


if __name__ == "__main__":
    main()
