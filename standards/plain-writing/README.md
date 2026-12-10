# Plain writing

A writing standard for Claude: a checklist of the habits that make text read as machine-written (AI writing tells), in five layers, with the plain replacement for each. Claude reads it before it writes or edits an email, a post or a report for you.

It comes in two forms. The skill loads when you ask for a rewrite or a check. The short file `plain-writing.md` stays on in every session when you import it from your `CLAUDE.md`.

## Try it

1. This email sounds like ChatGPT. Make it sound like a person wrote it, and keep my meaning.
2. Check this draft against the plain writing patterns and list every hit by layer.
3. Write a short LinkedIn post about our new opening hours, in plain English.

## Sample data

`examples/before-after.md` holds one made-up email before and after the check, with each change named.

## Keep it on in every session

Copy `plain-writing.md` into your project and add one line to your `CLAUDE.md`:

```
@plain-writing.md
```

## What it does not do

- It does not detect who wrote a text, and it is not a way around detection tools. It is a style check for your own writing.
- It does not replace your voice. If you have samples of your own writing, give them to Claude as well.

## Install

```
/plugin marketplace add hgbeigi/claude-tools
/plugin install plain-writing@hgbeigi-tools
```

## Credit

The list grew from one person's corrections to model-written drafts. Several pattern names overlap with Wikipedia's public guide "Wikipedia:Signs of AI writing", which is credited in `reference/patterns.md` and is worth reading in full. The wording and examples here are our own.

Privacy: nothing is collected or sent anywhere. See [PRIVACY.md](../../PRIVACY.md).
