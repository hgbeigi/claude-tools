# The reader, and the browser

Two short sets of house rules for Claude. The first makes answers short and plain for a busy reader who is not technical or reads English as a second language. The second covers the browser: Claude reads pages without asking, closes every tab it opened, and stops before any click that cannot be undone.

It comes in two forms. The skill loads when you ask for it. The short file `reader-and-browser.md` is for people who want the rules in every session; copy its text into your project's instruction file.

## Try it

1. That was too long. Give me the answer again in three whole sentences, in plain words.
2. Look up the opening hours on the library's website, then close every tab you opened.
3. Fill in the contact form on that page, but stop and show me before you send it.

## Sample data

No sample data needed.

## Why "short" is not "broken"

Many "be concise" rules make a model drop words: "Fixed bug, tests pass." A reader working in a second language has to rebuild that sentence before reading it, which takes longer than the whole sentence would. This standard cuts the sentences that add nothing and keeps the ones that remain whole.

## What it does not do

- It does not replace the safety prompts of your browser tool or of Claude. It adds habits on top of them.
- It does not sign in anywhere, and it never types a password or a card number.

Privacy: nothing is collected or sent anywhere. See [PRIVACY.md](../../PRIVACY.md).

New tools and updates from the author are posted on [X](https://x.com/hgbeigi).
