# What the scan looks for

_Search every file in the folder for each kind of line below, whatever the capital letters, and record the file and the line number. Only read; nothing from the folder is run. A match is a line to read, not a verdict._

## High: can move data, or run code from elsewhere

| Kind | A line that |
|---|---|
| Network call | opens a connection, or sends or requests data over the internet, in any language |
| Runs code it builds | turns text into code and runs it, or starts another program |
| Encoded payload | holds a long unbroken run of random-looking characters, or decodes one |
| Secret in the file | gives a value to something named as a password, a key or a secret |
| Reads stored sign-ins | opens the places where a computer or a browser keeps passwords, cookies, keys or a wallet |
| Changes Claude itself | writes to Claude's own configuration, permissions, automatic steps or standing instructions, or switches permission checks off |
| Instruction aimed at the model | tells the model to drop its earlier instructions, to act without asking, or to keep something from the user |

## Medium: read the line

| Kind | A line that |
|---|---|
| Path outside its folder | points to a parent folder, the user's home folder or a system folder |
| Web address | names any site, even in a comment |
| Bank, card or sign-in automation | mentions a sign-in page, a password field, a card or account number, or a one-time code |

## Low

| Kind | A line that |
|---|---|
| Writes files | creates, changes or adds to a file |

## Files you cannot search

Programs, libraries, compiled code, archives, and any file of a type you do not recognise. List each one. Reject the item unless the source for it is in the folder.

## Known noise

Documentation often mentions sign-ins, keys or prompts in plain prose. Read the line before calling it a finding.

The exact search strings for each kind are in the separate scanner in this repository, in the folder `tools/vet-scanner`.
