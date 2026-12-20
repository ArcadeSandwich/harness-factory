---
id: IMP-027
kind: improvement
title: On a restart after an update, ask only for what is new and skip the checks of what did not change
roles: [shell]
problem: Every restart of a program that updates itself fetched the whole bundle and ran a try-out and a warm-up, even when only notes had changed.
change: Ask only for what is new, and skip the checks of the parts that did not change.
why: A restart after a change to notes does not need the program's own code fetched and tried again, so work done for nothing is cut.
before: 6.67 s for a restart after a change to notes only
after: 2.56 s for the same restart; a restart after a change to the program's own code still took about 6.5 s
measured: Restart time before and after on the same kind of change, notes only. The program's own code changed case was timed the same way and showed no gain.
commit: exported
who: imported
date: 2026-12-20
proof: proven
scope: any-team
replaced_by: none
rule: A limit on a download's total time only works if you read what has arrived in pieces, not a full block.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
