---
name: session-backup
description: Copies Claude Code session transcripts, helper-agent transcripts, saved tool output and memory notes to a folder the user chooses, and writes an index of every session. Use when someone says "back up my sessions", "back up my Claude history", "I lost a session", "save my transcripts", "back up my memory", "where are my old chats", or asks for a weekly backup of Claude Code.
---

# Session backup

Claude Code keeps every session as a file on this computer only, and it deletes old ones after a set number of days. This skill copies them to a folder the user owns, such as a cloud drive folder.

## Steps

1. Ask where the backup goes, once. A folder that a cloud drive already syncs is the usual answer. The folder must exist; the script does not create it, because a missing folder usually means the drive is not running.
2. Say what will be copied before the first run: everything the user ever typed or pasted into Claude Code, and everything Claude read back. If the destination is shared with other people, say that they will be able to read it, and wait for a yes.
3. Count first:
   `python "${CLAUDE_PLUGIN_ROOT}/skills/session-backup/scripts/backup.py" --dest "<folder>" --dry-run`
   Report the number of files and the size.
4. Run it without `--dry-run`. Add `--setup` only if the user also wants their settings, skills, agents and commands copied.
5. Report the TOTAL line as printed, and any project with failed files by name. Exit code 2 means some files failed; do not call the backup complete.
6. Tell the user where `session-index.csv` is. It has one row per session: last change, title, first prompt and working folder.
7. If the user wants it weekly, give them the one command to schedule (see the README), and let them add it. Do not create the scheduled job yourself unless they ask.

## Rules

- Never delete or move anything in the backup folder, and never in the Claude folder. The script only adds and overwrites with newer copies.
- The script leaves out sign-in files, tokens and keys. Do not copy them by hand either.
- Do not read transcripts aloud or paste them into the chat. To find an old session, search `session-index.csv` first and open only the one the user picks.
- A backup on the same disk protects against a deleted session, not against a lost computer. Say so if the destination is local.
