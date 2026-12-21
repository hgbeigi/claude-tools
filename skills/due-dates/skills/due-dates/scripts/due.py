#!/usr/bin/env python3
"""Print what is due, from the obligations blocks in your markdown notes.

No model, no network, nothing stored. It reads the files and computes the
view when it runs, so the view cannot go stale.

Usage:
    python due.py PATH [PATH ...]            files, or folders searched for .md files
    python due.py notes --today 2026-10-15   pretend today is another date (tests)
    python due.py notes --sources            add the source and confidence to each line

A block is a fenced section opened by ```obligations and closed by ```.
Each row: | due | what | interval | flag | source | confidence |
Due is YYYY-MM-DD, YYYY-MM when only the month is known, or - when unset.
Flag is decision, pay, auto or watch. Confidence (optional) is high, medium
or low. The full format is in ../reference/block-format.md.

Exit 0 when it ran, including when no blocks exist. Exit 2 when it cannot run.
"""

import argparse
import calendar
import re
import sys
from datetime import date
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

BLOCK = re.compile(r"^```obligations[ \t]*\r?\n(.*?)^```", re.S | re.M)
FLAGS = ("decision", "pay", "auto", "watch")
CONFIDENCE = ("high", "medium", "low", "")


def parse_due(raw):
    """Return (date or None, precision), precision being day, month or none."""
    raw = raw.strip()
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw):
        y, m, d = (int(p) for p in raw.split("-"))
        return date(y, m, d), "day"
    if re.fullmatch(r"\d{4}-\d{2}", raw):
        y, m = (int(p) for p in raw.split("-"))
        return date(y, m, calendar.monthrange(y, m)[1]), "month"
    if raw in ("", "-"):
        return None, "none"
    raise ValueError("due date not in YYYY-MM-DD, YYYY-MM or - form")


def read_rows(paths):
    rows, with_blocks, bad = [], 0, []
    for path in paths:
        text = path.read_text(encoding="utf-8-sig", errors="replace")
        blocks = BLOCK.findall(text)
        if blocks:
            with_blocks += 1
        area = path.stem
        for block in blocks:
            for line in block.splitlines():
                line = line.strip()
                if not line.startswith("|"):
                    continue
                cells = [c.strip() for c in line.strip("|").split("|")]
                if cells[0].lower() == "due" or set(cells[0]) <= set("-: "):
                    if cells[0] != "-":
                        continue  # a header or divider row
                if len(cells) < 5:
                    bad.append((area, line, "fewer than five cells"))
                    continue
                try:
                    due, precision = parse_due(cells[0])
                except ValueError as exc:
                    bad.append((area, line, str(exc)))
                    continue
                flag = cells[3].lower()
                if flag not in FLAGS:
                    bad.append((area, line, "flag is not decision, pay, auto or watch"))
                    flag = "watch"
                conf = cells[5].lower() if len(cells) > 5 else ""
                if conf not in CONFIDENCE:
                    bad.append((area, line, "confidence is not high, medium or low"))
                rows.append({"due": due, "precision": precision, "what": cells[1],
                             "interval": cells[2], "flag": flag, "source": cells[4],
                             "confidence": conf, "area": area})
    return rows, with_blocks, bad


def fmt(row, today, sources):
    if row["due"] is None:
        when, days = "no date   ", "     "
    else:
        when = row["due"].isoformat() if row["precision"] == "day" else row["due"].strftime("%Y-%m") + "~  "
        days = "%+4dd" % (row["due"] - today).days
    out = "  %s %s  %-8s %s  [%s]" % (when, days, row["flag"], row["what"], row["area"])
    if sources:
        out += "\n      source: %s%s" % (row["source"], ", confidence " + row["confidence"] if row["confidence"] else "")
    return out


def section(title, rows, today, sources):
    print(title)
    print("\n".join(fmt(r, today, sources) for r in rows) if rows else "  nothing")
    print()


def main():
    ap = argparse.ArgumentParser(description="Print what is due from obligations blocks.")
    ap.add_argument("paths", nargs="+", help="markdown files, or folders to search")
    ap.add_argument("--today", help="YYYY-MM-DD, for tests")
    ap.add_argument("--sources", action="store_true", help="print each row's source and confidence")
    args = ap.parse_args()

    today = date.fromisoformat(args.today) if args.today else date.today()
    paths, missing = [], []
    for name in args.paths:
        p = Path(name).expanduser()
        if p.is_dir():
            paths += sorted(q for q in p.rglob("*.md")
                            if not any(part.startswith(".") for part in q.relative_to(p).parts))
        elif p.is_file():
            paths.append(p)
        else:
            missing.append(name)
    paths = list(dict.fromkeys(p.resolve() for p in paths))
    if missing or not paths:
        print("due.py: cannot run. Missing: %s" % (", ".join(missing) or "no .md files found"))
        return 2
    where = "%d markdown file(s)" % len(paths)

    rows, with_blocks, bad = read_rows(paths)
    print("Obligations, computed %s. Read %s; %d hold a block; %d rows."
          % (today.isoformat(), where, with_blocks, len(rows)))
    print("=" * 72)
    if not rows:
        print("No obligations rows found, so nothing is due that this script can see.")
        print("That means no block is written yet, not that nothing is due.")
    else:
        dated = sorted((r for r in rows if r["due"]), key=lambda r: r["due"])
        gap = lambda r: (r["due"] - today).days
        print()
        section("OVERDUE", [r for r in dated if gap(r) < 0], today, args.sources)
        section("NEXT 30 DAYS", [r for r in dated if 0 <= gap(r) <= 30], today, args.sources)
        section("31 TO 90 DAYS", [r for r in dated if 30 < gap(r) <= 90], today, args.sources)
        section("NO DATE SET (nothing can warn about these)", [r for r in rows if not r["due"]], today, args.sources)
        print("-" * 72)
        print("%d more beyond 90 days. A ~ marks a month-only date: the day is not known,"
              % sum(1 for r in dated if gap(r) > 90))
        print("so it counts as due on the last day of that month.")
    if bad:
        print("%d row(s) could not be read and were skipped or defaulted:" % len(bad))
        for area, raw, why in bad:
            print("  [%s] %s ... (%s)" % (area, raw[:50], why))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:  # say so plainly rather than print a traceback
        print("due.py: failed (%r). Nothing was computed." % (exc,))
        sys.exit(2)
