# Session close

Ends a Claude Code session so the next one picks up from files, not the old conversation: dated notes, every promise with a status, and a paste-ready handoff prompt.

## What it changes

- It writes a dated entry and the handoff prompt into the project's notes file, and creates that file if there is none.
- It updates the project's row in your project list, if you keep one.
- In a git project, it commits the files this session changed, by name, and pushes that commit if the project has a remote.
- It deletes nothing.

If you do not want the commit or the push, say so when you ask it to close.

## Try it

1. Wrap up the session and write a handoff for tomorrow.
2. We're done. Save where we are and commit only what this session changed.
3. Write a prompt for a new session to continue this work.

## Sample data

No sample data needed: it works on the session you are in.

Privacy: the author collects nothing. The only thing that leaves your computer is the commit pushed to your own remote. See [PRIVACY.md](../../PRIVACY.md).

New tools and updates from the author are posted on [X](https://x.com/hgbeigi).
