---
id: IMP-002
kind: improvement
title: Treat file-change events on Windows as a hint and compare sizes too
roles: [optimizer, builder]
problem: Windows reported lines added through a file that stayed open only once, so a watcher missed new lines.
change: On every tick the watcher also compares the size and time of the files it read last.
why: The size read by path shows the new lines at once, even when no event comes.
before: 1 event for 10 added lines while the file stayed open
after: The size showed the added lines at once, and a test for a file that stays open passes
measured: 10 additions through one open file, on Windows with Node 24. The load of the PC was not noted.
commit: exported
who: imported
date: 2026-12-19
proof: proven
scope: any-team
replaced_by: none
rule: On Windows, treat file-change events as a hint only: also compare each file's size and time on a timer.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
