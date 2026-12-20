---
id: IMP-022
kind: improvement
title: Try a self-update in a temporary folder first, and take everything back after any error once the old program has let go
roles: [shell, builder]
problem: A program that replaces its own files and restarts can be left half updated, or gone, when the new version cannot start or a file is locked.
change: Download and verify the new version, start it once in a temporary folder, only then switch the real folder. Keep the old program running until the new one has drawn its first picture, and from the moment the old one lets go, any error at all puts the lock, the place and the folder back.
why: The failures that matter happen after the old program has let go, and the errors nobody expected are the ones that leave a user without a program.
before: not measured
after: not measured
measured: Not compared with another way of updating. Tested by an author's full-flow tests with the real window code, and used once live: the window updated in 18 seconds and was never missing.
commit: exported
who: imported
date: 2026-12-19
proof: seen
scope: any-team
replaced_by: none
rule: Before a program updates itself, try the new version in a temporary folder, and after the old one lets go, take everything back on any error, not only the expected ones.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
