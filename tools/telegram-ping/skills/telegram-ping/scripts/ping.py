#!/usr/bin/env python3
"""Send one message to your own Telegram bot chat, from a scheduled or unattended run.

    python ping.py "Nightly check finished. 3 items need you."
    python ping.py --file report.txt      send a file's text; long text goes in parts
    python ping.py --setup                find your chat id and save it (once)
    python ping.py --check                say whether the token and chat id are in place
    python ping.py --dry-run "text"       show what would be sent, send nothing

The token is read from the environment variable TELEGRAM_BOT_TOKEN, or from the
file "token" in the folder .telegram-ping in your home folder. The chat id is
read from TELEGRAM_CHAT_ID, or from the file "chat-id" in the same folder.

It prints "sent (message id N)" and exits 0 when Telegram confirms delivery.
Otherwise it prints a plain reason and exits 1. It never prints the token.
The only network address it contacts is Telegram's Bot API.
Standard library only.
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

LIMIT = 4000  # Telegram takes 4096 characters in one message
HOME = os.path.join(os.path.expanduser("~"), ".telegram-ping")


def folder():
    return os.environ.get("TELEGRAM_PING_DIR") or HOME


def read_value(env, name):
    value = os.environ.get(env, "").strip()
    if value:
        return value
    try:
        with open(os.path.join(folder(), name), encoding="utf-8-sig") as fh:
            return "".join(fh.read().split())
    except OSError:
        return ""


def api_base():
    # Telegram lets you run your own Bot API server; the tests use a local one.
    return os.environ.get("TELEGRAM_API_BASE", "https://api.telegram.org").rstrip("/")


def call(token, method, fields, timeout):
    """Returns (reply, problem). The address holds the token, so no error text
    from the network layer is ever printed, only a reason written here."""
    url = "%s/bot%s/%s" % (api_base(), token, method)
    data = urllib.parse.urlencode(fields).encode("utf-8")
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=data), timeout=timeout) as resp:
            raw = resp.read()
    except urllib.error.HTTPError as err:
        raw = err.read()  # Telegram explains a refusal in the body
    except Exception as err:  # timeout, no network, name not found
        return None, "no answer from Telegram (%s)" % type(err).__name__
    try:
        reply = json.loads(raw.decode("utf-8", "replace"))
    except ValueError:
        return None, "Telegram's answer could not be read"
    if not isinstance(reply, dict):
        return None, "Telegram's answer could not be read"
    return reply, ""


def split(text, limit=LIMIT):
    """Parts under the limit, cut at blank lines where possible, then at line ends."""
    parts, current = [], ""
    for block in text.split("\n\n"):
        while len(block) > limit:
            cut = block.rfind("\n", 0, limit)
            cut = cut if cut > 0 else limit
            if current:
                parts.append(current)
                current = ""
            parts.append(block[:cut])
            block = block[cut:].lstrip("\n")
        if current and len(current) + len(block) + 2 > limit:
            parts.append(current)
            current = ""
        current = current + "\n\n" + block if current else block
    if current.strip():
        parts.append(current)
    return [p for p in parts if p.strip()]


def setup(token, timeout):
    reply, problem = call(token, "getUpdates", {}, timeout)
    if problem:
        print(problem)
        return 1
    if not reply.get("ok"):
        print("Telegram refused: %s" % reply.get("description", "unknown"))
        return 1
    chats = []
    for update in reply.get("result", []):
        chat = (update.get("message") or {}).get("chat") or {}
        if chat.get("type") == "private" and chat.get("id") is not None:
            chats.append(chat["id"])
    if not chats:
        print("No chat yet. Open your bot in Telegram, send it one message, then run --setup again.")
        return 1
    os.makedirs(folder(), exist_ok=True)
    path = os.path.join(folder(), "chat-id")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("%s\n" % chats[-1])
    print("chat id saved to %s" % path)
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description="Send one message to your own Telegram bot chat.")
    ap.add_argument("message", nargs="?", help="the text to send")
    ap.add_argument("--file", help="send this file's text instead")
    ap.add_argument("--setup", action="store_true", help="find your chat id and save it")
    ap.add_argument("--check", action="store_true", help="say whether the token and chat id are in place")
    ap.add_argument("--dry-run", action="store_true", help="show what would be sent, send nothing")
    ap.add_argument("--timeout", type=int, default=30, help="seconds to wait for Telegram (default 30)")
    args = ap.parse_args(argv)

    token = read_value("TELEGRAM_BOT_TOKEN", "token")
    chat = read_value("TELEGRAM_CHAT_ID", "chat-id")

    if args.check:
        print("token: %s" % ("found" if token else "missing"))
        print("chat id: %s" % ("found" if chat else "missing"))
        return 0 if token and chat else 1

    if args.file:
        try:
            with open(args.file, encoding="utf-8-sig", errors="replace") as fh:
                text = fh.read()
        except OSError:
            print("no message file at %s" % args.file)
            return 1
    else:
        text = args.message or ""
    text = text.strip()

    if not args.setup:
        if not text:
            print("nothing to send")
            return 1
        parts = split(text)
        if args.dry_run:
            print("would send %d part(s), %d characters; token %s, chat id %s"
                  % (len(parts), len(text), "found" if token else "missing", "found" if chat else "missing"))
            return 0

    if not token:
        print("no token: put it in TELEGRAM_BOT_TOKEN or in the file %s" % os.path.join(folder(), "token"))
        return 1
    if args.setup:
        return setup(token, args.timeout)
    if not chat:
        print("no chat id: run --setup first")
        return 1

    ids = []
    for part in parts:
        reply, problem = call(token, "sendMessage",
                              {"chat_id": chat, "text": part, "disable_web_page_preview": "true"},
                              args.timeout)
        where = " after %d of %d parts" % (len(ids), len(parts)) if len(parts) > 1 else ""
        if problem:
            # A timeout is not proof of failure, so a retry could send it twice.
            print("%s%s; it may have been delivered, do not send it again" % (problem, where))
            return 1
        if not reply.get("ok"):
            print("Telegram refused%s: %s" % (where, reply.get("description", "unknown")))
            return 1
        ids.append(str((reply.get("result") or {}).get("message_id", "?")))
    if len(ids) == 1:
        print("sent (message id %s)" % ids[0])
    else:
        print("sent (message ids %s, %d parts)" % (" ".join(ids), len(ids)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
