---
id: IMP-012
kind: improvement
title: Build independent files side by side, skip needless work, and prove the output is the same
roles: [audio, builder, optimizer]
problem: Changing one sound meant a rebuild of all 33 files, made one at a time, which took 27.6 seconds.
change: The script makes up to 8 files side by side, runs its filters in pairs, and works out the peak limiter only near a peak.
why: Timing each step first showed where the time went: 9.1 s in outside calls that waited for each other, and 8.0 s in a limiter that checked every sample.
before: Rebuild 27.6 s with 28.1 s of processor time; check run 1.38 s
after: Rebuild 6.3 s with 17.0 s of processor time; check run 1.11 s
measured: Fresh processes on a PC with 24 threads. Rebuild time is the middle of 3 runs, repeated with 2; processor time from 2 runs; check run is the middle of 5. The load from other programs was not noted.
commit: exported
who: imported
date: 2026-12-19
proof: proven
scope: any-team
replaced_by: none
rule: Build independent files side by side, skip work that can't change the result, and prove the output is byte-identical to before.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
