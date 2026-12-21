# Documents to markdown

Turns a folder of PDF, Word, Excel, HTML and image files into markdown, each one saved beside the original. Claude can then search and read them without opening the documents again. Every page says how it was read, from the text layer or from a picture, so you know which figures to check.

## Try it

1. Convert everything in `~/Documents/insurance` to markdown.
2. Read this scan and give me the total, then check it against the page.

Without Claude:

```
python skills/docs-to-markdown/scripts/to_md.py ~/Documents/insurance
```

## What it needs

Python 3.8 or later. `pymupdf` for PDF and `openpyxl` for Excel. Word, HTML and the rest use the standard library.

Scanned pages and images are read with the text recognition built into Windows 10 and 11, in the languages of your Windows profile. On macOS and Linux those pages are marked "not read"; everything else works from the same code, but I have only run it on Windows.

## Limits

Tables in a PDF come out as lines of text. Text recognition misreads characters, so check figures against the page. Pictures inside Word files are not read. Word headers, footers and comments are left out.

## Install

```
/plugin marketplace add hgbeigi/claude-tools
/plugin install docs-to-markdown@hgbeigi-tools
```

Privacy: nothing is collected or sent anywhere. See [PRIVACY.md](../../PRIVACY.md).
