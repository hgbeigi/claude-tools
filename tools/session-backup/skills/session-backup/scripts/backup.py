#!/usr/bin/env python3
"""Copy Claude Code transcripts and memory to a folder you choose.

    python backup.py --dest "D:/My Drive/claude-backup"
    python backup.py --dest <folder> --setup      also your settings, skills and agents
    python backup.py --dest <folder> --dry-run    count only, write nothing

It copies every file under the projects folder of your home Claude folder:
session transcripts, helper-agent transcripts, saved tool output and memory
notes. Only new or changed files are written. Nothing is ever deleted from the
backup, so a session you delete in Claude Code stays in the backup.

It also writes session-index.csv, one row per session with its title and first
prompt, because a transcript file is named by a random id and nothing else.

Standard library only. It makes no network calls.
Exit codes: 0 done, 1 nothing could be done, 2 done but some files failed.
"""
import argparse
import csv
import datetime
import filecmp
import json
import os
import shutil
import socket
import sys

# Sign-in files, tokens and keys stay on the computer. Signing in makes them again.
SECRET_EXACT = {".credentials.json", ".env", "id_rsa", "id_ed25519"}
SECRET_PARTS = ("token", "secret", "password", "credential", "apikey", "api_key", "api-key")
SECRET_ENDS = (".pem", ".key", ".p12", ".pfx", ".keystore")

# With --setup: the hand-made parts of the home Claude folder.
SETUP_ITEMS = ("settings.json", "CLAUDE.md", "keybindings.json", "skills", "agents",
               "commands", "rules", "scheduled-tasks", "plans")


def is_secret(name):
    low = name.lower()
    return (low in SECRET_EXACT or low.startswith(".env.") or low.endswith(SECRET_ENDS)
            or any(p in low for p in SECRET_PARTS))


def lp(path):
    """Windows refuses paths over 260 characters unless they carry this prefix."""
    path = os.path.abspath(path)
    if os.name == "nt" and not path.startswith("\\\\?\\"):
        if path.startswith("\\\\"):
            return "\\\\?\\UNC\\" + path[2:]
        return "\\\\?\\" + path
    return path


def inside(child, parent):
    """True when child is parent or a folder under it. Two drives share no path."""
    child, parent = os.path.normcase(child), os.path.normcase(parent)
    try:
        return os.path.commonpath([child, parent]) == parent
    except ValueError:
        return False


def walk_files(root):
    for folder, dirs, files in os.walk(lp(root)):
        dirs.sort()
        for name in sorted(files):
            yield os.path.join(folder, name)


class Count:
    def __init__(self):
        self.copied = self.current = self.failed = self.secret = self.bytes = 0

    def add(self, other):
        for k in ("copied", "current", "failed", "secret", "bytes"):
            setattr(self, k, getattr(self, k) + getattr(other, k))

    def line(self):
        text = "%d copied, %d current, %d failed" % (self.copied, self.current, self.failed)
        if self.secret:
            text += ", %d secret files left out" % self.secret
        return text


def same(src, dst, by_content):
    """Transcripts only grow, so an equal size means an equal file. Cloud folders
    round the file time, so a time check would copy everything again on every run.
    Small hand-edited files are compared byte by byte instead."""
    try:
        if os.path.getsize(src) != os.path.getsize(dst):
            return False
        return filecmp.cmp(src, dst, shallow=False) if by_content else True
    except OSError:
        return False


def sync(src_root, dst_root, by_content=False, dry=False):
    count = Count()
    src_root = lp(src_root)
    if os.path.isfile(src_root):
        pairs = [(src_root, os.path.join(lp(dst_root), os.path.basename(src_root)))]
    else:
        pairs = ((f, os.path.join(lp(dst_root), os.path.relpath(f, src_root)))
                 for f in walk_files(src_root))
    for src, dst in pairs:
        if is_secret(os.path.basename(src)):
            count.secret += 1
            continue
        if os.path.exists(dst) and same(src, dst, by_content):
            count.current += 1
            continue
        try:
            size = os.path.getsize(src)
            if not dry:
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                shutil.copy2(src, dst)
            count.copied += 1
            count.bytes += size
        except OSError:
            count.failed += 1
    return count


def describe(path):
    """Title, first prompt and working folder of one transcript."""
    title = prompt = cwd = ""
    try:
        with open(lp(path), encoding="utf-8", errors="replace") as fh:
            for i, raw in enumerate(fh):
                if i > 400 or (prompt and cwd and i > 60):
                    break
                try:
                    row = json.loads(raw)
                except ValueError:
                    continue
                if not isinstance(row, dict):
                    continue
                if not cwd and isinstance(row.get("cwd"), str):
                    cwd = row["cwd"]
                if isinstance(row.get("customTitle"), str):
                    title = row["customTitle"]
                if prompt or row.get("type") != "user" or row.get("isMeta") or row.get("isSidechain"):
                    continue
                msg = row.get("message")
                body = msg.get("content") if isinstance(msg, dict) else None
                if isinstance(body, list):
                    body = " ".join(b.get("text", "") for b in body
                                    if isinstance(b, dict) and b.get("type") == "text")
                if isinstance(body, str) and body.strip() and not body.lstrip().startswith("<"):
                    prompt = " ".join(body.split())[:100]
    except OSError:
        pass
    return title, prompt, cwd


def write_index(dest_projects, src_projects, out_path):
    """One row per session in the backup. Built from the backup itself, so a
    session deleted from the computer keeps its row and its label."""
    rows = []
    root = lp(dest_projects)
    if not os.path.isdir(root):
        return 0
    for project in sorted(os.listdir(root)):
        folder = os.path.join(root, project)
        if not os.path.isdir(folder):
            continue
        for name in sorted(os.listdir(folder)):
            if not name.endswith(".jsonl"):
                continue
            path = os.path.join(folder, name)
            title, prompt, cwd = describe(path)
            when = datetime.datetime.fromtimestamp(os.path.getmtime(path))
            rows.append({
                "last_changed": when.strftime("%Y-%m-%d %H:%M"),
                "title": title,
                "first_prompt": prompt,
                "working_folder": cwd,
                "project_folder": project,
                "session_id": name[:-6],
                "size_kb": os.path.getsize(path) // 1024,
                "still_on_computer": "yes" if os.path.exists(
                    os.path.join(lp(src_projects), project, name)) else "no",
            })
    rows.sort(key=lambda r: r["last_changed"], reverse=True)
    with open(lp(out_path), "w", newline="", encoding="utf-8-sig") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(rows[0].keys()) if rows else ["session_id"])
        writer.writeheader()
        writer.writerows(rows)
    return len(rows)


def main(argv=None):
    ap = argparse.ArgumentParser(description="Copy Claude Code transcripts and memory to a folder you choose.")
    ap.add_argument("--dest", required=True, help="backup folder; it must already exist")
    ap.add_argument("--claude-dir", default=os.path.join(os.path.expanduser("~"), ".claude"),
                    help="home Claude folder (default: .claude in your home folder)")
    ap.add_argument("--setup", action="store_true", help="also copy settings, skills, agents and commands")
    ap.add_argument("--name", default=None, help="folder name for this computer (default: its host name)")
    ap.add_argument("--dry-run", action="store_true", help="count what would be copied, write nothing")
    args = ap.parse_args(argv)

    dest = os.path.abspath(os.path.expanduser(args.dest))
    claude = os.path.abspath(os.path.expanduser(args.claude_dir))
    projects = os.path.join(claude, "projects")

    # A missing folder usually means the cloud drive is not running. Creating it
    # would write the backup to a place that is never synced, so stop instead.
    if not os.path.isdir(dest):
        print("Backup folder not found: %s" % dest)
        print("Create it first. If it is a cloud drive, check that the drive is running.")
        return 1
    if not os.path.isdir(projects):
        print("No Claude Code sessions found at %s" % projects)
        return 1
    if inside(dest, claude):
        print("The backup folder is inside the Claude folder. Choose a folder outside it.")
        return 1

    host = args.name or socket.gethostname() or "computer"
    host = "".join(c if c.isalnum() or c in "-_." else "_" for c in host)
    base = os.path.join(dest, host)  # one folder per computer, so two computers never overwrite each other
    dry = args.dry_run
    stamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    lines = ["=== Backup run: %s on %s%s ===" % (stamp, host, " (dry run)" if dry else "")]
    total = Count()

    for project in sorted(os.listdir(projects)):
        src = os.path.join(projects, project)
        if not os.path.isdir(src):
            continue
        c = sync(src, os.path.join(base, "projects", project), dry=dry)
        total.add(c)
        if c.copied or c.failed:
            lines.append("  %s: %s" % (project, c.line()))

    if args.setup:
        for item in SETUP_ITEMS:
            src = os.path.join(claude, item)
            if not os.path.exists(src):
                continue
            dst = os.path.join(base, "setup", item) if os.path.isdir(src) else os.path.join(base, "setup")
            c = sync(src, dst, by_content=True, dry=dry)
            total.add(c)
            lines.append("  setup/%s: %s" % (item, c.line()))

    lines.append("  TOTAL: %s (%.1f MB)" % (total.line(), total.bytes / 1048576.0))
    if not dry:
        n = write_index(os.path.join(base, "projects"), projects, os.path.join(base, "session-index.csv"))
        lines.append("  session-index.csv: %d sessions" % n)
        try:
            with open(lp(os.path.join(base, "backup-log.txt")), "a", encoding="utf-8") as fh:
                fh.write("\n".join(lines) + "\n\n")
        except OSError:
            lines.append("  could not write backup-log.txt")
    print("\n".join(lines))
    print("Backup folder: %s" % base)
    return 2 if total.failed else 0


if __name__ == "__main__":
    sys.exit(main())
