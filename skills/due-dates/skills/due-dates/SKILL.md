---
name: due-dates
description: Keeps every deadline, renewal and payment date in your own markdown notes and lists what is overdue, due in 30 days and due in 90 days. Use when the user says "what is due", "what's overdue", "add a deadline", "when does it expire", "renewal date", "remember this date", or when a document shows a new due date.
---

# Due dates

Goal: one honest list of what is due, worked out from the user's own notes at the moment of asking.

## List what is due

1. Find the notes folder. Use the one the user named, or search their notes for the text "obligations" at the start of a code fence. Ask only when neither gives a folder.
2. Run `python scripts/due.py <folder>` from this skill's folder. Use `--sources` when the user asks where a date came from. Never work the dates out yourself: the script counts days, a model guesses.
3. Report overdue items first, then the next 30 days, then the items with no date. Say which file each came from.
4. If the script lists rows it could not read, say so. A skipped row is a missed deadline.

## Add a date

1. Read the date from the document, not from memory. If only the month is known, write the month.
2. Show the user the row before you write it: due, what, interval, flag, source, confidence.
3. After a yes, add it to the block in the note about that subject. Create the block if there is none. The format is in `reference/block-format.md`.
4. Run the script again and check that the row appears.

## Rules

- No account numbers, policy numbers or balances in a row.
- Never invent a day, a source or a confidence.
- "Nothing found" means no block is written yet. It does not mean nothing is due, so say which one it is.
- This skill lists dates. It pays nothing, renews nothing and sends no reminder.
