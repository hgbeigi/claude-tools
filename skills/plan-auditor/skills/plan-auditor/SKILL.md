---
name: plan-auditor
description: Has every figure and rule in a plan checked by a separate helper that cannot see how the plan was made. Use when the user says "audit the numbers", "check the math", "verify the plan", "are these figures right", or before anyone acts on a plan with money, dates or limits in it.
---

# Audit a plan

Goal: find the wrong number before somebody acts on it.

1. Name the plan file. If the plan exists only in this conversation, write it to a file first, with the source of each number beside it.
2. Send the `plan-auditor` helper. Give it the plan's path, the paths of the source files, and today's date. Do not tell it which numbers you doubt or what you expect: a helper that is given the answer tends to confirm it.
3. When it reports, check that the number of verdicts equals the number of claims. Ask it again for any claim with no verdict.
4. Open the source of each WRONG yourself before you change the plan. The auditor can be wrong too.
5. Show the user the corrections, and lead with any that changes the recommendation. Change the plan only when they ask for that.
6. Tell the user: how many claims, how many were wrong, what changed, and what nobody could verify.

An audit is worth its cost when a decision rests on the numbers. For a quick sum, just run the sum.
