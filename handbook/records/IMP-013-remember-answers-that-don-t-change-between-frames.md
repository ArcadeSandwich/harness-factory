---
id: IMP-013
kind: improvement
title: Remember answers that don't change between frames instead of working them out again
roles: [visual, animation, builder, optimizer]
problem: A window laid out its text from scratch 60 times a second, measured the same names 77 times a frame, and checked twice whether each name had room.
change: The width of each text and size is remembered (at most 4,000, and never a 0, which only means that the font is not loaded yet). The second check for room runs only when the first finds none, and far-away boxes are dropped before any arithmetic.
why: The answers don't change between frames, so working them out again buys nothing.
before: 0.70 to 0.72 ms a frame at the large size and 0.73 to 0.75 ms at the small one; 77 width measurements a frame at the large size
after: 0.39 ms a frame at the large size and 0.43 ms at the small one; 0 width measurements a frame on average
measured: A 60-second recording (3,600 frames) replayed old, new, old, new on a quiet PC without a window; middle frame, best of 3 passes in each run. A stand-in gave the text widths, so the real cost of measuring text is in neither figure.
commit: exported
who: imported
date: 2026-12-19
proof: proven
scope: any-team
replaced_by: none
rule: In code that runs every frame, count what is worked out again without any change, remember it, and prove with a fingerprint of the output that the result is the same.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
