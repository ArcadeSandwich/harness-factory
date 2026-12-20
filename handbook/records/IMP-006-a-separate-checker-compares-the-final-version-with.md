---
id: IMP-006
kind: improvement
title: A separate checker compares the final version with the client's own words
roles: [leader, reviewer, visual]
problem: The chat that builds something misses cases it did not think of.
change: The client's words become a numbered list with nothing added, and a separate checker goes through it line by line.
why: Someone who did not build it looks at what was asked, not at what was built.
before: not measured
after: The checker found untested cases, and those exposed a real fault
measured: not measured
commit: exported
who: imported
date: 2026-12-19
proof: seen
scope: any-team
replaced_by: none
rule: Let someone who did not build it check the final version, line by line, against the client's own words.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
