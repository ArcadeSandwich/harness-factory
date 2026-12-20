---
id: IMP-026
kind: improvement
title: Measure a changing scene in many short looks spread over time, not one long look
roles: [animation]
problem: One look of 120 frames in a row took 14.9 seconds and its result depended on the moment it was taken.
change: Make the graphics-card search stop at the first match, turn three read-backs into one, and add a quick mode that takes ten short bursts spread over 20 seconds.
why: A scene that changes gives a different answer depending on when a long look starts, so many short looks spread over time average that out, and the time saved comes from doing less work per frame.
before: 120 frames of 3 pictures took 12 s; a whole check took 14.9 s with a mean error of 12% and a worst error of 29%
after: the same 120 frames took 4 s with identical numbers; a whole check took 14.0 s with a mean error of 5% and a worst error of 13%
measured: Old and new tool run in the same turn with other jobs running beside them. The errors are over every start in two series of 2,400 frames, against one long run.
commit: exported
who: imported
date: 2026-12-20
proof: proven
scope: any-team
replaced_by: none
rule: Measure a changing scene in many short looks spread over time, not one long look, and check the precision against one long run.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
