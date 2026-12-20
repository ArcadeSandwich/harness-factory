---
id: IMP-014
kind: improvement
title: Wake the lead only for a message it has not yet seen
roles: [builder, optimizer]
problem: The lead chat was woken again for the same old message every time the chat that sent it flipped between asleep and waiting. The lead lost about a dozen extra turns in one day.
change: A waiting chat wakes the lead only when its last message is newer than the lead's own last activity. Unknown times wake the lead as before, and the first check of a watch only sets the starting point.
why: A wake should bring something new. A change of state over an old message brings nothing new.
before: 19 wakes in a scripted hour with 8 real messages, so 11 repeats
after: 8 wakes in the same hour, one for each real message
measured: The same scripted hour replayed through the old and the new code, with 8 chats that each send one message and flip to asleep for 30 seconds every 4 minutes. It is not a recording, so the saving in real use is not measured.
commit: exported
who: imported
date: 2026-12-19
proof: proven
scope: any-team
replaced_by: none
rule: Wake the lead only for a message newer than the lead's own last activity, so a flapping state never re-wakes it for an old one.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
