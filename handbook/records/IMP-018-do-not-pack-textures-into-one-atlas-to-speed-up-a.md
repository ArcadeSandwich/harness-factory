---
id: IMP-018
kind: improvement
title: Do not pack textures into one atlas to speed up a small scene; it was measured and gave no gain
roles: [builder, optimizer, visual]
problem: A scene that switches between many textures each frame looks like it should draw faster if all textures are packed into one image.
change: Packing the textures into one atlas cut texture changes from about 24 to 1 a frame. It was tried on a branch and not merged, because the frame time did not move.
why: Texture changes were the suspected cost, so the trial cut them and measured the frame time before and after.
before: 0.34 ms a frame, with about 24 texture changes a frame
after: 0.34 ms a frame, with 1 texture change a frame
measured: Saved less than 0.01 ms a frame on a small scene, on the same work before and after. The gain is below what is worth the extra code. Tested only on a scene of this size.
commit: exported
who: imported
date: 2026-12-19
proof: rejected
scope: any-team
replaced_by: none
rule: Fewer draw calls is an idea, not a result: time the frame before and after, and drop the change when the time does not move.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
