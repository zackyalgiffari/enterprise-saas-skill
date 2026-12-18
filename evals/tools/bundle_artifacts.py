#!/usr/bin/env python3
"""Bundle each run's nested artifacts into outputs/zz-all-artifacts.md.

skill-creator's eval viewer shows only top-level files in outputs/, but most of a design or audit lives in subfolders
(docs/architecture/..., repo/...). This concatenates every new or changed text file into one file the viewer shows.
Files identical to the eval fixture are skipped. Run it after grading, so graders read the original files.

Usage:  python evals/tools/bundle_artifacts.py <workspace>/iteration-N
"""
import filecmp, sys
from pathlib import Path

FIXTURE = Path(__file__).resolve().parents[1] / "fixtures/flawed-mvp"
TEXT = {".md", ".ts", ".tsx", ".sql", ".yaml", ".yml", ".js", ".diff", ".json", ".txt"}
SKIP = {"package-lock.json", "zz-all-artifacts.md"}

for run in sorted(Path(sys.argv[1]).glob("eval-*/*/run-*")):
    out = run / "outputs"
    parts = []
    for f in sorted(out.rglob("*")):
        if not f.is_file() or f.parent == out or f.suffix not in TEXT or f.name in SKIP or "node_modules" in f.parts:
            continue
        rel = f.relative_to(out)
        if rel.parts[0] == "repo":
            orig = FIXTURE.joinpath(*rel.parts[1:])
            if orig.exists() and filecmp.cmp(orig, f, shallow=False):
                continue
        lang = {".md": "", ".diff": "diff"}.get(f.suffix, f.suffix.lstrip("."))
        body = f.read_text(errors="replace")
        parts.append(f"\n\n---\n\n# FILE: `{rel}`\n\n" + (body if f.suffix == ".md" else f"```{lang}\n{body}\n```"))
    (out / "zz-all-artifacts.md").write_text(f"# All artifacts for {run.relative_to(run.parents[2])} ({len(parts)} files)\n" + "".join(parts))
    print(run.relative_to(run.parents[2]), len(parts), "files")
