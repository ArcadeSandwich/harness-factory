---
id: IMP-003
kind: improvement
title: Test what the real program draws, not only the code behind it
roles: [visual, builder]
problem: All tests passed while the buttons were drawn outside the window.
change: Run the real program, look at it, and add a test that reads the drawn pixels.
why: Tests of the logic cannot see where something ends up on the screen.
before: The existing tests passed with the fault in place
after: The new pixel test catches the fault
measured: The old tests and the new pixel test against the same fault
commit: exported
who: imported
date: 2026-12-19
proof: proven
scope: any-team
replaced_by: none
rule: Run the real program and test what it draws: passing logic tests do not show that a thing is on the screen.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
