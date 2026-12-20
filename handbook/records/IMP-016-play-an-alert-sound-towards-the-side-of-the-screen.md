---
id: IMP-016
kind: improvement
title: Play an alert sound towards the side of the screen where its cause is
roles: [audio]
problem: An alert sound says that someone needs help, but not where on the screen to look.
change: Play the sound part of the way to the left or right (0.6 at the window edge), to match where its cause stands on the screen.
why: Studies of search on a screen found that a sound that also tells the place helps people find the target, and that a sound on the wrong side can slow them down.
before: not measured
after: not measured
measured: Cost in a silent trial: one or two calls when a sound starts, about 0.6 microseconds each, and at most 0.24 dB change in overall loudness (held by a test). Whether people look the right way sooner is not measured. A person listened to it in the window and kept it.
commit: exported
who: imported
date: 2026-12-19
proof: seen
scope: any-team
replaced_by: none
rule: Play an alert sound part of the way towards the side where its cause is on screen, and test that a cause on the left is louder on the left.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
