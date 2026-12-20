---
id: IMP-007
kind: improvement
title: Replay one recording on the old and the new version
roles: [visual, animation]
problem: Names on the screen jumped, and looking at stills did not show how often.
change: Record 60 seconds once, replay it on the old and the new code, and count the jumps.
why: Both versions get exactly the same input, so the difference comes from the code.
before: 99 jumps in the old code
after: 0 jumps in the new code
measured: The same 60-second recording replayed on both versions
commit: exported
who: imported
date: 2026-12-19
proof: seen
scope: any-team
replaced_by: none
rule: Record the fault once, replay it on the old and the new version, and report both counts.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
