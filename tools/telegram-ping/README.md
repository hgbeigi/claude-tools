# Telegram ping

A Claude Code skill and script. A scheduled Claude Code run finishes with nobody at the computer, and its result waits in a session you may not open for days. This sends one short message to your phone through a Telegram bot that you own.

I use it at the end of every scheduled task I run: a morning check, a nightly report, a weekly build. Each one ends with one line on my phone, also when it stops early.

## What it does

- Sends text, or a file's text, to one chat: yours. Text over 4,000 characters goes in parts, cut at blank lines.
- Prints `sent (message id N)` only when Telegram confirms delivery. Otherwise it prints a plain reason and exits 1.
- When Telegram does not answer, it says the message may have been delivered and should not be sent again. A timeout is not proof of failure, and a retry can put the same message on your phone twice.
- Never prints the token, in any error.

## Set it up, once

1. In Telegram, open the official account BotFather, send `/newbot` and answer its two questions. It gives you a token.
2. Save the token as the only line of a file named `token` in a folder named `.telegram-ping` in your home folder. Or set the environment variable `TELEGRAM_BOT_TOKEN`. The token is a password: do not paste it into a chat with Claude, and do not commit it.
3. Open your new bot in Telegram and send it any message.
4. Run `python ping.py --setup`. It reads your chat id from that message and saves it beside the token.

## Run it

```
python ping.py "Nightly check finished. 3 items need you."
python ping.py --file report.txt
python ping.py --check
python ping.py --dry-run "text"
```

In a scheduled task's prompt, make it the last step, for example: "Last step, also when you stopped early: run `python /path/to/ping.py "<one short line on what happened>"`."

## Before you use it

- This tool sends your message to Telegram's Bot API at `api.telegram.org`, and to no other address. Telegram can read bot messages, so leave out passwords and account numbers.
- Anyone who has the token can send messages as your bot. If it leaks, ask BotFather for a new one with `/revoke`.
- It sends only. It does not read your replies, and it does not listen for commands.
- `TELEGRAM_API_BASE` points it at a different Bot API server. The tests use this to run against a made-up server on the same computer. Leave it unset otherwise.
- Tested on Windows with Python 3.12, against a local test server and not against Telegram in this repository's tests. Standard library only.

## Try it

1. Ping me on Telegram when this finishes.
2. Add a phone message to the end of my nightly scheduled task.
3. Check that my Telegram ping is set up, and send a test.

## Install

```
/plugin marketplace add hgbeigi/claude-tools
/plugin install telegram-ping@hgbeigi-tools
```

Or copy `ping.py` anywhere and run it with Python 3.8 or later.

Privacy: the author receives nothing. Your message goes to Telegram. See [PRIVACY.md](../../PRIVACY.md).
