# Claude Code tools from real household work

Free Claude Code skills and plugins for household paperwork and for working well with Claude: a subscription audit for bank and card CSV exports, a safety check for other people's skills, a review step before work is called done, and more. Each one installs as a Claude Code plugin, and each skill is a plain `SKILL.md` folder you can read first.

I manage civil engineering projects and build apps and tools with AI, for work and for my own projects. These are the skills, hooks, mods and small tools I made for my own use of Claude Code. I used each one for real before I cleaned it up for anyone to use, and more come out as they are ready.

New tools and updates from the author are posted on [X](https://x.com/hgbeigi).

## Skills

| Skill | What it does |
|---|---|
| [subscription-audit](skills/subscription-audit) | Read-only, local, no login. Reads the bank and card CSV exports you download, finds every recurring charge, and gives you one list with a "still used" column. Every row is counted, so you know nothing was skipped. It never signs in to a bank and never cancels anything. |
| [vet-outside-skill](skills/vet-outside-skill) | Before you install someone else's skill, plugin or MCP server: a scan that never runs the code, a checklist for the full read, and a written verdict. |
| [correction-to-skill](skills/correction-to-skill) | When you correct Claude, it drafts a dated rule for the file that caused the mistake, shows you the text, and saves it once you say yes. |
| [review-gate](skills/review-gate) | Before you call work done: a second reader that cannot edit checks it against five fixed conditions. Includes the reviewer agent. |
| [delegation-kit](skills/delegation-kit) | How to brief a helper agent so it finishes without coming back to ask, and the report it hands back. |
| [session-close](skills/session-close) | Ends a session with notes, a handoff, and a commit and push in a git project, so the next session picks up without reading the old one. |
| [check-the-record-first](skills/check-the-record-first) | Claude searches your own files before it tells you a fact or asks you a question. |
| [known-limits](skills/known-limits) | One list of what your tools cannot do and the route that works, read before anyone says "impossible". |
| [due-dates](skills/due-dates) | Lists what is overdue, due in 30 days and due in 90 days from the dates in your own markdown notes, and shows the items that have no date yet. |
| [plan-auditor](skills/plan-auditor) | A separate helper recomputes every figure in a plan, checks every rule against the official page, and returns CONFIRMED, WRONG or NOT VERIFIABLE for each claim. It edits nothing. |
| [sourced-research](skills/sourced-research) | Turns a question into a dated report: the answer first, a source beside every claim, and a date to check it again. |
| [docs-to-markdown](skills/docs-to-markdown) | Converts PDF, Word, Excel, HTML and image files to markdown beside the original, and says how each page was read. |

## Hooks

A Claude Code hook runs by itself at a set moment, so it holds where a written rule only asks. Each one below is a plugin. They read local files only and send nothing anywhere.

| Hook | What it does |
|---|---|
| [commit-privacy-guard](hooks/commit-privacy-guard) | Refuses a git commit that holds bank statements, spreadsheets, card or account numbers, a transaction ledger, or your private names. |
| [ask-after-searching](hooks/ask-after-searching) | When Claude asks you something without searching first, the question goes back once with a note to search your files. |
| [brief-check](hooks/brief-check) | Warns when a brief for a helper agent (a subagent) misses its goal, its sources or what "done" means. |
| [skill-usage-log](hooks/skill-usage-log) | Logs which Claude skills and agents actually run, and lists the ones that never did. |
| [unpushed-reminder](hooks/unpushed-reminder) | Reminds you of git commits that exist only on this computer, at most once an hour. |
| [weekday-date-check](hooks/weekday-date-check) | Flags a weekday that does not match its date in a draft, such as Monday 18 November when the 18th is a Wednesday. |

## Mods

A mod changes the Claude Code app itself. These add a pane, a log and a check. They read and write on your computer only.

| Mod | What it does |
|---|---|
| [session-files](mods/session-files) | A pane for the Claude Code app that lists every file this session created or changed, outputs apart from working files, with buttons to open it, open its folder or copy its full path. |
| [session-log](mods/session-log) | Writes one line per Claude Code session to a monthly log on your computer: when, where, the first prompt and the files changed. |
| [tab-check](mods/tab-check) | Warns once, at the end of a turn, when Claude opened browser tabs it has not closed. It never blocks. |

## Tools

| Tool | What it does |
|---|---|
| [skill-trigger-test](tools/skill-trigger-test) | Tests whether a Claude skill's description would make it load, against saved requests or the words you really type. |
| [session-backup](tools/session-backup) | Backs up your Claude Code session history to a folder you choose: every transcript, helper-agent transcript, saved tool output and memory note, with an index of sessions by title and first prompt. It never deletes from the backup. |
| [telegram-ping](tools/telegram-ping) | Sends a message to your phone from a scheduled or unattended Claude Code run, through your own Telegram bot, and says plainly whether it was delivered. |

## Standards

A standard is a set of written rules for how Claude writes and works. Each one is a Claude skill plus a short file you can import from your `CLAUDE.md`, so it stays on in every session. Text only, no scripts.

| Standard | What it does |
|---|---|
| [plain-writing](standards/plain-writing) | Stops text from sounding like AI: a checklist of the words, sentence shapes and formatting habits that make writing read as machine-written, with the plain replacement for each. For emails, posts and reports. |
| [reader-and-browser](standards/reader-and-browser) | Short answers in whole, plain sentences for a busy reader who is not technical or reads English as a second language. In the browser, Claude closes every tab it opened and stops before any click that cannot be undone. |

## Coming next

More mods (`mods/`) and standalone tools (`tools/`), added as each one is cleaned up and tested.

## Install

In Claude Code:

```
/plugin marketplace add hgbeigi/claude-tools
/plugin install subscription-audit@hgbeigi-tools
```

Or copy one skill folder (for example `skills/subscription-audit/skills/subscription-audit`) into your own `.claude/skills/`.

The scripts need Python 3.8 or later and its standard library. Only docs-to-markdown needs more: `pymupdf` for PDF and `openpyxl` for Excel.

## What these skills do not do

- They send nothing to the author. Session Close pushes a commit to your own remote, the research and plan tools read web pages through Claude, and telegram-ping sends the message you give it to Telegram. The rest work on files on your computer.
- They never log in to a bank or fill in a form.
- They are not financial, legal or security advice. Check what they find against your own statements.

Read any skill before you install it, these included. That is what `vet-outside-skill` is for.

## Privacy

Nothing is collected or sent anywhere. See [PRIVACY.md](PRIVACY.md).

## Licence

MIT. See [LICENSE](LICENSE).
