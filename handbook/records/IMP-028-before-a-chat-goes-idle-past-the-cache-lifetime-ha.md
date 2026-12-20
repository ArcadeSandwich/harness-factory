---
id: IMP-028
kind: improvement
title: Before a chat goes idle past the cache lifetime, hand over and start fresh while the cache is warm; do not ping a paused chat
roles: [leader, builder, reviewer, optimizer, researcher, librarian, chronicler, visual, animation, text, shell, audio]
problem: Chats woken after more than an hour idle miss the one-hour cache: 16 of 18 such wakes in 24 hours, each writing about 258k tokens again.
change: A keep-warm policy, not tried. Do nothing when the next job is within 50 minutes. Send one ping at about 55 minutes only when a job is known within one to two hours and the context is over 50k tokens. Otherwise write a handover and start fresh, or compact, when the job is done while the cache is still warm. Never ping a chat during a usage stop-line pause.
why: A miss re-writes the whole context at up to twice the input price, while a warm read costs a tenth, so for a big context a handover or one ping is about ten times cheaper than a miss. Pinging a chat that was paused to save usage spends the usage the pause protects.
before: not measured; the starting picture is 89% of wakes after more than an hour missed the cache
after: not measured
measured: Not measured. The starting figures come from the harness's wake report over 24 hours, the cost sums are worked out from the vendor's price ratios, and the misses come to roughly 6% of all cache-token cost, so the gain is a few percent at most.
commit: exported
who: imported
date: 2026-12-20
proof: idea
scope: any-team
replaced_by: none
rule: Before a chat goes idle past the cache lifetime, hand over and start fresh while the cache is warm; do not ping a paused chat.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
