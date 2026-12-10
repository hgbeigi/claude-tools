# The reader, and the browser

Two short sets of house rules for Claude. The first makes answers short and plain for a busy reader who is not technical or reads English as a second language. The second covers the browser: Claude reads pages without asking, closes every tab it opened, and stops before any click that cannot be undone.

It comes in two forms. The skill loads when you ask for it. The short file `reader-and-browser.md` stays on in every session when you import it from your `CLAUDE.md`.

## Try it

1. That was too long. Give me the answer again in three whole sentences, in plain words.
2. Look up the opening hours on the library's website, then close every tab you opened.
3. Fill in the contact form on that page, but stop and show me before you send it.

## Sample data

No sample data needed.

## Keep it on in every session

Copy `reader-and-browser.md` into your project and add one line to your `CLAUDE.md`:

```
@reader-and-browser.md
```

## Why "short" is not "broken"

Many "be concise" rules make a model drop words: "Fixed bug, tests pass." A reader working in a second language has to rebuild that sentence before reading it, which takes longer than the whole sentence would. This standard cuts the sentences that add nothing and keeps the ones that remain whole.

## What it does not do

- It does not replace the safety prompts of your browser tool or of Claude. It adds habits on top of them.
- It does not sign in anywhere, and it never types a password or a card number.

## Install

```
/plugin marketplace add hgbeigi/claude-tools
/plugin install reader-and-browser@hgbeigi-tools
```

Privacy: nothing is collected or sent anywhere. See [PRIVACY.md](../../PRIVACY.md).
