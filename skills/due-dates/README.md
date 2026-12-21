# Due dates

Your deadlines stay in your own markdown notes, and one command lists what is overdue, due in 30 days and due in 90 days. Nothing goes stale, because the list is worked out each time you ask. It also shows the items that have no date yet, which a normal calendar never warns you about.

## Try it

1. What is due? My notes are in `~/notes`.
2. Add this deadline: the home insurance renews on 14 March 2027. The policy is in `insurance/policy-2026.pdf`.
3. Which of my open decisions have no date?

Without Claude:

```
python skills/due-dates/scripts/due.py examples --today 2027-01-10
```

`examples/household.md` is made up. That command should list 2 overdue items, none in the next 30 days, 2 in 31 to 90 days, and 1 with no date.

## Limits

It lists dates. It sends no reminder, pays nothing and does not touch your calendar. Repeating items are not moved forward by themselves: you or Claude change the row when the date passes.

Python 3.8 or later, standard library only.

## Install

```
/plugin marketplace add hgbeigi/claude-tools
/plugin install due-dates@hgbeigi-tools
```

Privacy: nothing is collected or sent anywhere. See [PRIVACY.md](../../PRIVACY.md).
