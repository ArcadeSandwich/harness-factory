---
id: IMP-005
kind: improvement
title: Break the work on purpose to prove that the tests notice
roles: [builder, reviewer, audio]
problem: A test that passes does not show that it would notice a fault.
change: Remove each new rule once, or damage a copy of each file, and confirm that a test fails.
why: It shows which tests really guard something.
before: not measured
after: A test failed for each of 18 removed rules, and the sound checks caught all 13 damaged copies
measured: Each rule removed once, and each damaged copy run through the checks
commit: exported
who: imported
date: 2026-12-19
proof: seen
scope: any-team
replaced_by: none
rule: Before you report done, remove each new rule once and confirm that a test fails.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
