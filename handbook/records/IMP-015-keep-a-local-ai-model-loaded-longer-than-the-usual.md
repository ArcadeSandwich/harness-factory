---
id: IMP-015
kind: improvement
title: Keep a local AI model loaded longer than the usual gap between calls, and free it on purpose when the GPU is needed
roles: [optimizer]
problem: A local model that unloaded 60 s after each call was reloaded before most calls, because calls came every 1-7 minutes; each reload took 9-14 s of GPU and disk time
change: Hold the model 10 minutes after a call (keep_alive), and explicitly free it (keep_alive 0) as soon as a game starts, another model is needed, or nobody is watching
why: Reloading the weights costs 20-50 times more than a call on a loaded model; holding them idle costs only memory, which the explicit free gives back when it matters
before: 14 reloads in 2 hours (the first 120 minutes of the log), which were 153 of 248 busy seconds; every call after a gap over 60 s was a reload (12 of 12)
after: live, after the merge, 168 calls in 57 minutes with 2 reloads, which were 38 of 107 busy seconds (replay estimate was 3 reloads)
measured: the local AI server's own log of call durations, before: 2 hours of normal team work; after: 57 minutes live after the change was merged; gaps and durations computed by script; the machine was busy with other chats; the two periods differ in length, so the share of busy time is the fair comparison (62% of busy time before, 36% after)
commit: exported
who: imported
date: 2026-12-19
proof: proven
scope: any-team
replaced_by: none
rule: Before shortening a local model's keep-alive to save memory, read its call gaps: set keep-alive above the usual gap and free the model explicitly when the memory is needed.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
