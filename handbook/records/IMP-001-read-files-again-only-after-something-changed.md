---
id: IMP-001
kind: improvement
title: Read files again only after something changed
roles: [optimizer, builder]
problem: A watcher read every conversation file again on every 3-second tick, also when nothing had changed.
change: A change report or a new size or time starts a full read. Without one, a full read comes at least every 30 seconds as a safety net.
why: Most ticks change nothing, so most reads were wasted.
before: 222 ms of processor time a minute for the watcher in a busy run, 78 ms in a quiet run
after: 98 ms in the busy run, 16 ms in the quiet run
measured: Old and new version side by side on the same live data for 3 minutes. The load of the PC was not noted.
commit: exported
who: imported
date: 2026-12-19
proof: proven
scope: any-team
replaced_by: none
rule: Read files again only after a change, and keep a slow full read as a safety net.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
