# Tab check

A mod for Claude Code: when a turn ends and Claude has left browser tabs open, it says so once.

```text
Tab check: this session opened 2 browser tabs it has not closed. Close them, or name the tab you leave open and why.
```

## What it does

- It counts the tabs Claude opened and closed, in the built-in browser pane and in Claude in Chrome, helper agents included.
- The warning shows in the conversation, and Claude reads it on its next turn. It never blocks and never closes a tab itself.
- It warns once per session. It stays quiet in a scheduled run, and when Claude's answer already says which tab is open and why.
- Each check adds one line to `~/.claude/tab-check/tab-check.jsonl` on your computer: the time, the session, and how many tabs were opened, closed and left. No addresses, no page titles. The file trims itself at about 1 MB.

It pairs with [reader-and-browser](../../standards/reader-and-browser), which holds the written rule. This is the check that the rule was followed.

## Try it

Ask Claude to open a page in the browser, read one fact from it and answer. If the tab is still open at the end of the turn, the warning appears.

## What it does not do

- When it is not sure, it does not warn, so it can miss a tab.
- It matches the words in Claude's answer and does not understand them. "I left the tab open" with no reason still silences it.
- It reads the names and results of browser tool calls. If a later version of Claude Code renames those tools, it goes quiet until it is updated.

## Tests

`claude plugin test ./mods/tab-check`

## Install

```
/plugin marketplace add hgbeigi/claude-tools
/plugin install tab-check@hgbeigi-tools
```

Mods need a recent Claude Code; this one was tested on 2.1.319 on Windows.

Privacy: nothing is collected or sent anywhere. See [PRIVACY.md](../../PRIVACY.md).
