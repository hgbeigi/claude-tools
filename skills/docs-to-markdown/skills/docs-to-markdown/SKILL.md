---
name: docs-to-markdown
description: Converts PDF, Word, Excel, HTML and image files to markdown beside the original, so they can be searched and read again without opening the document. Use when the user says "convert these to markdown", "extract the text", "read this scan", "make these PDFs searchable", or before reading a long PDF more than once.
---

# Documents to markdown

1. Run `python scripts/to_md.py <file or folder>` from this skill's folder. A folder is walked, with everything under it. Tell the user how many files that is when it is more than about 50.
2. PDF needs the package `pymupdf` and Excel needs `openpyxl`. If one is missing, ask before you install it.
3. Read the result line for each file: `ok`, `skip` (already converted), `kept` (a note with that name exists and was left alone) or `failed`. Report every failure by name.
4. Open one converted file and compare a page with the original before you rely on the batch.

## Rules

- A page marked OCR was read from a picture. Check every figure on it against the original before you use it. A 3 can come back as an 8.
- A page marked "not read" is missing text, not an empty page. Say so.
- Tables in a PDF come out as lines of text. For a table that matters, look at the page itself.
- Excel files are written twice, once with formulas and once with saved values. The saved values are as old as the last save.
- The original is never changed.
