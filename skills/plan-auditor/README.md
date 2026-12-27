# Plan auditor

A plan can read well and still rest on a wrong number. This plugin sends a separate helper that recomputes every figure with a script, checks every rule against the official page, and gives one of three verdicts per claim: CONFIRMED, WRONG or NOT VERIFIABLE. It cannot soften a mistake into "roughly right", and it never edits your plan.

I made it after a payment in one of my own plans came out too low. The sum was right. It counted a person the rule leaves out, so reading the plan again would never have caught it.

## Try it

1. Audit the numbers in `examples/sample-plan.md`.
2. Check the math in my refinance plan before I sign.
3. Are the dates and limits in this plan right?

## Sample

`examples/sample-plan.md` is made up and has planted mistakes: the old car's total, the lease's fuel line, the gap between the two totals, and the end date. The recommendation does not survive the audit.

## Limits

It opens public pages to check rules, so it needs web access for that part. A figure behind a sign-in comes back as NOT VERIFIABLE. It costs a full helper run, so use it when a decision rests on the numbers. It is not financial, tax or legal advice.

Privacy: the plugin itself collects nothing. The rule checks open public web pages.

New tools and updates from the author are posted on [X](https://x.com/hgbeigi).
