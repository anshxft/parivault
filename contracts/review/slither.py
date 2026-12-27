"""Runs Slither and compares its findings with the ones we have read and explained in `reviewed.json`.

    pip install slither-analyzer==0.11.6
    python review/slither.py            fails on a finding that nobody has explained, and on an explanation without a finding
"""
import json
import re
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
OURS = "dependencies|test|script|node_modules"


def findings():
    with tempfile.TemporaryDirectory() as folder:
        report = Path(folder) / "slither.json"
        run = subprocess.run(["slither", ".", "--filter-paths", OURS, "--json", str(report)], cwd=HERE.parent, capture_output=True, text=True, encoding="utf8")
        # Slither ends with an error code when it finds anything, so only a missing report means that it did not run.
        if not report.exists():
            sys.exit(f"Slither did not run:\n{run.stderr[-3000:]}")
        result = json.loads(report.read_text(encoding="utf8"))
    if not result["success"]:
        sys.exit(f"Slither failed: {result['error']}")
    return Counter(f"{found['check']}: {title(found['description'])}" for found in result["results"].get("detectors", []))


def title(description):
    """The first line without line numbers, which move whenever a comment changes."""
    return re.sub(r" \(src/[^)]*\)", "", description.strip().splitlines()[0]).strip().rstrip(":")


def main():
    reviewed = json.loads((HERE / "reviewed.json").read_text(encoding="utf8"))
    known = Counter(name for group in reviewed["groups"] for name in group["findings"])
    found = findings()
    for name in (found - known).elements():
        print(f"NEW      {name}")
    for name in (known - found).elements():
        print(f"GONE     {name}")
    print(f"{found.total()} findings, {(found & known).total()} of them read and explained.")
    sys.exit(0 if found == known else 1)


if __name__ == "__main__":
    main()
