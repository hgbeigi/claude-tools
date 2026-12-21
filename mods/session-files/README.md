# Session files

A mod for Claude Code: a pane that lists every file this session created or changed, so you never have to hunt for a file Claude mentions.

```text
3 file(s) · 1 output(s) · 1 new

▾ Outputs (1)  Hide
[report] plan.md new  Open  Folder  Copy path
c:/repo/demo/OUTPUT

▾ Working files (2)  Hide
[memory] notes.md edited  Open  Folder  Copy path
c:/repo/demo/memory
[code] build.py edited  Open  Folder  Copy path
c:/repo/demo/scripts
```

## What it does

- Open opens the file in its default program. Folder opens the folder it is in. Copy path copies the full path.
- Outputs are the files you read: anything in a folder named `output`, `drafts`, `media`, `exports` or `reports`, anything in Google Drive's `My Drive`, and any PDF, Word, Excel, PowerPoint, web page or picture.
- Working files are the ones kept for Claude and the project: memory, skills, agents, READMEs, code, settings, tables and notes.
- The mark after the name says `new`, `edited`, or `gone` if the file was deleted since.
- Hide folds a group shut, and it stays shut in later sessions until you press Show.

## Try it

1. Ask Claude to write a short plan to `output/plan.md`. The pane opens by itself at the session's first output, if the window is wide enough.
2. Type `/files` to open it at any time.

## What it does not do

- It sees the edit tools only (Write, Edit, NotebookEdit). A file that a command or a script wrote is not listed.
- The list belongs to one session. A new session starts empty.
- On Linux, Folder opens the folder without selecting the file.

## Tests

`claude plugin test ./mods/session-files`

## Install

```
/plugin marketplace add hgbeigi/claude-tools
/plugin install session-files@hgbeigi-tools
```

Mods need a recent Claude Code; this one was tested on 2.1.319 on Windows. The way it opens files on macOS and Linux is covered by a test but has not been tried on those computers.

Privacy: nothing is collected or sent anywhere. See [PRIVACY.md](../../PRIVACY.md).
