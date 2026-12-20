---
id: IMP-024
kind: improvement
title: Try three cheaper and smoother ways to animate walking creatures, each with a small first test
roles: [animation, builder, optimizer]
problem: Walking creatures cost about 0.12 ms each per frame (23 of them 2.7 ms), and their starts, stops and pose changes can still look jerky.
change: Try three things one at a time. First count and cache the ground-height query, then solve legs and body at a fixed slow rate and draw an interpolation, then use an exact spring with dead blending at starts and stops.
why: The ground never changes yet is asked again and again, a fixed slow solve with smooth drawing halves the work of walking creatures at most, and a spring gives the same result at any frame rate without overshoot.
before: not measured
after: not measured
measured: Not measured. The gains are upper bounds worked out from the code and from published articles, not runs.
commit: exported
who: imported
date: 2026-12-20
proof: idea
scope: any-team
replaced_by: none
rule: Count how often the ground is asked for a height before caching it, and change the look only after a before and after on screenshots.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
