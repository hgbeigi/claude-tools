# Privacy

Last updated: 27 December 2026.

These plugins run inside Claude Code on your own computer. The author runs no server and collects nothing.

- **What they read:** files on your computer that you point them to, such as bank and card CSV exports you downloaded (subscription-audit), your own notes (check-the-record-first, due-dates), documents you want converted (docs-to-markdown), a plan you want checked (plan-auditor), or another skill's files (vet-outside-skill). commit-privacy-guard reads the files staged for a commit. ask-after-searching reads the end of the current session's transcript. skill-trigger-test reads your session transcripts only when you ask for that measure, and prints only counts. session-backup reads every file under `projects` in your home Claude folder, and your settings and skills if you ask for them, in order to copy them. telegram-ping reads the bot token and chat id you saved, and the text you give it.
- **What they write:** files on your computer, such as `subscriptions.csv`, dated notes, or rules in your own instruction files. Three hooks (ask-after-searching, brief-check, skill-usage-log) keep a small log in `claude-tools-logs` in your home Claude folder. It holds times, session ids, decisions, lengths, hashes, and skill and agent names, never the text of a question, a prompt or a file. session-backup writes full copies of your transcripts, a log and an index with each session's title and first prompt, only into the backup folder you name. If that folder is in a cloud drive, your drive program uploads it under your own account.
- **What they send:** nothing to the author. One script makes network calls: telegram-ping sends the message you give it, with your own bot token, to Telegram's Bot API at `api.telegram.org`, and Telegram handles it under its own terms. No other script makes a network call. They use only Python's standard library, except docs-to-markdown, which also uses `pymupdf` and `openpyxl`. plan-auditor and sourced-research ask Claude to search the web and open public pages, so a search engine or a site sees that request as it would from any browser. In a git project, session-close pushes its commit to your own remote.
- **What Claude sees:** what you and the skill show it in your session, under your own agreement with Anthropic. The skills tell Claude not to paste transaction lines, amounts or account numbers into web searches or other tools.
- **Retention:** the author keeps nothing. You delete the output files whenever you want. session-backup never deletes from the backup folder, so that folder grows until you clear it.
- **Children:** not intended for anyone under 18.

Questions: open an issue at https://github.com/hgbeigi/claude-tools/issues.
