---
id: IMP-010
kind: improvement
title: Let the client judge a few samples before the whole set is built
roles: [leader, audio, visual]
problem: All 27 sounds were built and passed their checks before the client heard one, and the client disliked them all.
change: The client hears 3 samples in 2 styles before the set is built.
why: Checks show that a sound is clean, never that someone likes it.
before: 27 of 27 finished sounds rejected
after: not measured
measured: Counted after the client had listened
commit: exported
who: imported
date: 2026-12-19
proof: idea
scope: any-team
replaced_by: none
rule: Show the client 3 samples in 2 styles before you build a whole set: checks never prove that someone likes it.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
