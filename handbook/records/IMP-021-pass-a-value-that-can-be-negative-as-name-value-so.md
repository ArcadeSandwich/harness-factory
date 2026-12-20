---
id: IMP-021
kind: improvement
title: Pass a value that can be negative as name=value, so the argument parser does not read it as an option
roles: [shell, builder]
problem: A program that restarts itself at its own screen position failed to restart in place when the window sat on a screen to the left of the main one, because its position is negative.
change: Pass the position as one argument with an equals sign, for example at=-3398,740, instead of two arguments, and test it with a negative position.
why: The argument parser reads a value that starts with a minus sign as an option of its own.
before: not measured
after: not measured
measured: Found by a reviewer reading the code, fixed with a test that uses a negative position. No before and after run of the program.
commit: exported
who: imported
date: 2026-12-19
proof: seen
scope: any-team
replaced_by: none
rule: Pass a value that can be negative as name=value, never as a separate argument, and test it with a negative number.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
