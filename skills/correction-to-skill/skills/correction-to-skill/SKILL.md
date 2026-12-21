---
name: correction-to-skill
description: Turns a correction from the user into a proposed dated rule for the project file that caused the mistake, shows the exact text and the file, and saves it only after the user says yes. Use when the user says "that's wrong", "not what I asked", "I told you before", "why didn't you", "remember this", "from now on", or "learn from this".
---

# Correction to skill

Goal: a correction changes the rule that caused the mistake, so the next session cannot repeat it, and the user can see where it went.

## Constraints

- Nothing is saved without a yes. Show the exact new text and the file it goes in, and wait. If the user says no or does not answer, change nothing and leave the proposal in the chat.
- Only files inside the current project are changed. Never touch Claude's own configuration or permissions.
- One home per rule. Find the file that owns it; do not scatter copies.
- A rule goes into the file that runs, not into a memory note. Memory is for facts about one computer.
- A correction that would reverse an earlier recorded decision is not filed. Quote the decision to the user and ask.
- A shared file that other projects use is not edited from inside one project. Write the change up for its own repository and say so.

## Steps

1. Write the correction as one line: what was wrong, what is right, and the source (the user's words, a document, a check).
2. Find the owner with `reference/filing-table.md`. Search the target first. If the rule is already there and was broken anyway, the fix is a sharper rule or a check, not a second copy.
3. Draft the change. If the procedure itself caused the mistake, reword the step. Add a dated line for Known problems: the date, what happened, the rule now.
4. Show the user the file, the old text and the new text, and ask whether to save it. Wait for the answer.
5. After a yes, make that one change and no other. Read it back from the file and tell the user in one line where it went (path and section).
6. Commit only when the user asks for it, and then that file alone.

## Done means

The user approved the exact wording, the change sits in the owner file and was read back, and the user was told the path. Or the user said no, and nothing changed.

## Known problems

- A correction left in the chat is lost when the session ends. Propose the rule before the session closes.
- A rule written as advice ("try to...") gets broken. Write what to do, and add a check where one is possible.
