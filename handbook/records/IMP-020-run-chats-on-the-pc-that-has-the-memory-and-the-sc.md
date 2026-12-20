---
id: IMP-020
kind: improvement
title: Run chats on the PC that has the memory and the screen they need, and archive the idle ones
roles: [leader]
problem: Several chats on a PC that is also used for games left it with 0.6 GB of free memory.
change: Chats that need the screen run on the other PC under their own lead. Each lead keeps only the chats a job needs open and archives the rest, and the lane list follows where chats run.
why: Idle chats cost memory and give nothing, and a PC used for games has none to spare.
before: not measured
after: not measured
measured: Only the starting figure, 0.6 GB free on the main machine with the chats on it. The free memory after the move was not measured.
commit: exported
who: imported
date: 2026-12-19
proof: idea
scope: any-team
replaced_by: none
rule: Before adding a chat to a PC that is also used for something else, check its free memory, and archive idle chats instead of keeping them open.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
