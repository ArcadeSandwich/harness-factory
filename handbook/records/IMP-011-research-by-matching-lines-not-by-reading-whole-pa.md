---
id: IMP-011
kind: improvement
title: Research by matching lines, not by reading whole pages
roles: [researcher]
problem: Reading the first part of every web page filled the context with text that did not answer the question.
change: Decide first which facts would settle the question. Then a small script returns only the size of the page and the matching lines with their numbers; read 10 to 15 lines around a hit if needed, and keep one line per source.
why: Only the lines that matter are read, and facts far down a long page are found too.
before: 47.3 KB for the first 5,000 characters of each of 10 pages (calculated), and 37.1 KB for 8 other pages (measured in the browser)
after: 18.7 KB for the same 10 pages, about 60% less, and 33.5 KB for the same 8 pages, about 10% less
measured: The text that came back in two research questions. The old way was never really run; its sizes were calculated or measured outside the chat.
commit: exported
who: imported
date: 2026-12-19
proof: seen
scope: any-team
replaced_by: none
rule: Decide which facts would settle the question, then pull only the matching lines from each page, with their line numbers.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
