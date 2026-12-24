# Session backup

A Claude Code skill and script. Claude Code keeps every session as a transcript file on your computer and nowhere else, and it deletes old ones by itself after a set number of days (the `cleanupPeriodDays` setting). Delete a session, lose the laptop, or wait long enough, and that history is gone.

This copies it to a folder you choose, such as a folder your cloud drive already syncs.

My first version copied only the top level of four project folders. A later check found that this was about a fifth of what existed: 415 transcripts and 359 saved tool-output files had never been copied, among them every helper-agent transcript. So this one follows a simpler rule: copy every file under every project.

## What it copies

- Session transcripts, helper-agent (subagent) transcripts, saved tool output and memory notes: everything under `projects` in your home Claude folder.
- With `--setup`, also your settings, skills, agents, commands, rules, scheduled-task prompts and plans.
- Never sign-in files, tokens or keys. Files named like `.credentials.json`, `.env`, `*token*`, `*secret*` or `*.key` are left out.

## What it writes

Only inside the backup folder, in one folder per computer:

- `projects/`, the copies. Only new or changed files are written, so a weekly run is quick.
- `session-index.csv`, one row per session: last change, title, first prompt, working folder, and whether the session is still on the computer. A transcript file is named by a random id, so without this the backup is a pile of unnamed files.
- `backup-log.txt`, one block per run.

It never deletes anything, in the backup or on your computer. A session you delete in Claude Code stays in the backup, and its row says `still_on_computer: no`.

## Run it

```
python backup.py --dest "D:/My Drive/claude-backup" --dry-run
python backup.py --dest "D:/My Drive/claude-backup"
python backup.py --dest "D:/My Drive/claude-backup" --setup
```

The folder must already exist. If it is missing, the script stops instead of creating it, because a missing cloud folder usually means the drive is not running.

Weekly, on Windows (Task Scheduler) or on Mac and Linux (cron):

```
schtasks /Create /SC WEEKLY /D SUN /ST 09:00 /TN "Claude session backup" /TR "python C:\path\to\backup.py --dest \"D:\My Drive\claude-backup\""
0 9 * * 0 python3 /path/to/backup.py --dest "$HOME/Drive/claude-backup"
```

Exit code 0 means done, 1 means nothing could be done, 2 means some files failed.

## Before you use it

- Transcripts hold everything you typed or pasted into Claude Code, and everything Claude read. Put the backup only where you would put those files yourself. Do not point it at a shared folder.
- The script makes no network calls. If the folder is a cloud drive folder, your drive program uploads it, under your own account.
- Files are compared by size, because cloud drives round the file time and a time check would copy everything again on every run. Transcripts only grow, so this is safe for them. Settings files are compared byte by byte.
- Tested on Windows with Python 3.12. It uses only the standard library and should run on Mac and Linux, where I have not tested it.
- It does not restore. To bring a session back, copy its file from the backup to the same place under `projects`.

## Try it

1. Back up my Claude Code sessions to `D:/My Drive/claude-backup`. Count first.
2. I deleted a session last week about the garden plan. Find it in my backup.
3. Set up a weekly backup of my Claude history and memory.

## Install

```
/plugin marketplace add hgbeigi/claude-tools
/plugin install session-backup@hgbeigi-tools
```

Or copy `backup.py` anywhere and run it with Python 3.8 or later.

Privacy: nothing is collected or sent anywhere. See [PRIVACY.md](../../PRIVACY.md).
