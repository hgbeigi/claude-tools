# The obligations block

A block lives in any markdown note, next to the subject it belongs to. The script finds it by the fence name.

````
```obligations
| due | what | interval | flag | source | confidence |
|---|---|---|---|---|---|
| 2027-03-14 | Home insurance renews | annual | decision | insurance/policy-2026.pdf, page 1 | high |
| 2027-02 | Car registration expires, inspection first | annual | pay | registration receipt 2026-02 | medium |
| - | Will has no review date | once | decision | no document found | low |
```
````

| Column | Rule |
|---|---|
| due | `YYYY-MM-DD` when the day is known. `YYYY-MM` when only the month is known: it counts as the last day of that month and prints with a `~`. `-` when no date is set. Never invent a day to fill the column. |
| what | One line: the thing, and the action if there is one. No account numbers, policy numbers or balances. |
| interval | `once`, `monthly`, `quarterly`, `semiannual` or `annual`. For the reader; the script does not roll dates forward. |
| flag | `decision` (you have to choose), `pay` (you pay by hand), `auto` (it pays itself, check that it did), `watch` (something arrives or ends). |
| source | Where the date was read. A date from a chat or from memory is not a source until it is checked against one. |
| confidence | Optional. `high`: read off the document. `medium`: worked out from a pattern, such as last year's charge. `low`: a guess, or an old document. |

A `|` inside a cell breaks the row, so leave it out.

## Keeping it honest

1. When a date passes, move a repeating row to its next date. Delete a `once` row when it is done.
2. Keep the rows with no date. A list sorted by date never warns about them, and they are often the decisions that matter most.
3. Open the source before a row goes in.
