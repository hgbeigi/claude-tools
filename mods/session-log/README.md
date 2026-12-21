# Session log

A mod for Claude Code: one line per session in a monthly file on your computer, so you or a later session can answer "what did we do last week, and in which folder" without opening old transcripts.

```text
- 2026-10-25 14:03 · BOX · demo · "Draft the October newsletter" · 3 turn(s) · 2 file(s): a.md, b.md <!-- abc-123 -->
```

## What it does

- The log is `~/.claude/session-log/<year>-<month>.md`, by the month the session started in.
- A line holds the start time, the computer's name, the project folder, the first prompt cut to 90 characters, the number of turns and the files the edit tools wrote.
- The line is rewritten after every turn, so it is right even when a session never ends cleanly.
- Text inside `<private>` tags never reaches the log. If the tag is never closed, the rest of the prompt is dropped.

## Try it

1. Finish one turn in any session, then open this month's file.
2. In a new session, ask: "Read my session log and tell me what I worked on this week."

## What it does not do

- It stays on the computer that wrote it. Two computers have two logs.
- It does not list files that a command wrote.
- It keeps the first prompt as you typed it, apart from `<private>` text. If you paste something sensitive there, it is in the log.
- Two sessions that finish a turn at the same moment can overwrite each other's line. The next turn writes it again.

## Tests

`claude plugin test ./mods/session-log`

## Install

```
/plugin marketplace add hgbeigi/claude-tools
/plugin install session-log@hgbeigi-tools
```

Mods need a recent Claude Code; this one was tested on 2.1.319 on Windows.

Privacy: nothing is collected or sent anywhere. See [PRIVACY.md](../../PRIVACY.md).
