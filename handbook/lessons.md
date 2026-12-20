# Harness lessons

What the improvement records in `handbook/records` teach when they are read together. Generic by design: no machine, person or project names.

## Summary
- Written from 28 improvement records: 9 proven (measured with and without the change), 11 seen (it helped, no fair comparison), 7 ideas, 1 rejected (measured, no gain). Run `node harness/bin/improve.js list` for the records themselves; this page only reads them side by side.
- The one rule behind most records: **a change is an idea until the same work has been timed before and after.** Records that sounded sensible, and one that was measured and dropped, show why.
- Most gains came from **doing less**, not from doing the same work faster: skip what cannot change the result, remember what did not change, ask only for what is new, wake only for what is new.

## Details
### Speed: skip work that cannot change the result
- Read files again only after a change, with a slow full read as a safety net (IMP-001). Treat file-change events as a hint and also compare sizes on a timer (IMP-002).
- Build independent files side by side, skip needless work, and prove the output is byte-identical to before (IMP-012). Remember answers that do not change between frames and prove it with a fingerprint of the output (IMP-013).
- On a restart after an update, ask only for what is new and skip the checks of what did not change (IMP-027). Keep a local model loaded longer than the usual gap between calls (IMP-015).
- Not every cut pays: packing textures into one atlas saved under 0.01 ms a frame on a small scene and was dropped (IMP-018).

### Tokens: spend them where they change the answer
- Research by matching lines, not whole pages (IMP-011). Wake a lead only for a message it has not seen (IMP-014). Review a re-review from the diff only (IMP-019).
- Ideas, not yet tried: wake inside the cache window and keep always-loaded files short (IMP-025); hand over and start fresh before an idle gap longer than the cache lifetime (IMP-028).

### Testing and checking: make the check able to fail
- Test what the real program draws, not only the code behind it (IMP-003). Break the work on purpose to prove the tests notice (IMP-005). Replay one recording on the old and the new version (IMP-007). Choose a prompt by testing it on the real model (IMP-008).
- A separate checker compares the final version with the client's own words (IMP-006). Label every claim and let only a report from use raise its proof (IMP-009). Try a self-update in a temporary folder first (IMP-022). Test a value that can be negative with a negative value (IMP-021).
- Measure a changing scene in many short looks spread over time, and check the precision against one long run (IMP-026).

### Animation and looks
- Remember per-frame answers (IMP-013); replay recordings (IMP-007); many short looks (IMP-026); play a sound towards the side of its cause (IMP-016). Idea: count the ground-height queries before caching them (IMP-024).

### Coordination
- Wake a lead only for a message it has not seen (IMP-014). Ideas: let the client judge a few samples before the whole set (IMP-010); check the free memory of a computer before adding a chat to it (IMP-020); go through a checklist and one side-by-side trial before changing tools (IMP-017).
- Read all the records together now and then, as this page does, to find the rules that repeat and the ones that seem to disagree (IMP-029, an idea).

### Rules that repeat
- **Time before and after on the same work** (IMP-007, 012, 013, 014, 015, 018, 026, 027). **Prove the result is unchanged** when the point is speed (IMP-012, 013). **Do not repeat work whose answer cannot have changed** (IMP-001, 002, 012, 013, 014, 027).
- **Someone who did not build it checks it** (IMP-003, 005, 006, 019).
- **Keep the expensive thing warm, but only when the next use is soon** (IMP-015 keeps a model loaded past the usual gap; IMP-028 says do not ping a chat whose next job is far off).

### Rules that look like they pull against each other
- IMP-006 checks the final version line by line against the client's words; IMP-019 reviews a re-review from the diff only. Both hold: the full comparison is for the final version, the diff is for a later pass on the same work.
- IMP-015 keeps something loaded; IMP-028 lets a chat go cold. The difference is the gap: keep it warm when calls come inside the cache time, hand over when the gap is known to be longer.
- IMP-018 (fewer draw calls gave nothing) beside IMP-013 (remembering answers gave a large gain): the lesson is the same, measure first; which cut pays depends on where the time goes.

### Ideas, and the one measurement that would move each to seen
The table has six of the seven ideas; the seventh, IMP-029, is this page.

| Record | Single measurement |
|---|---|
| IMP-010 samples first | One set where the client judges 3 samples first; count the rebuilds saved against the last set built whole. |
| IMP-017 checklist and side-by-side | Run the side-by-side trial once on one small scene and record whether it changed the decision. |
| IMP-020 chat placement | Read the free memory again after the chats moved, on the same kind of work as the earlier reading. |
| IMP-024 animation ideas | Count the ground-height queries per frame and their time in the existing speed test; this decides whether the cache is worth trying. |
| IMP-025 token cost | The tokens written in the first request of a chat started with slimmed always-loaded files, against the same chat started with the full files and the same start prompt. |
| IMP-028 keep-warm | The weighted cost (0.1 times reads plus 2 times writes) of the first turn after each idle gap over 10 finished jobs with a handover, against the miss rate before. |

Seen means the change helped, so each measurement must show a gain, not only a number.

## Limits
- Written by one chat from the records, not by people who used them. The proof labels are the records' own. Nobody has shown yet that these rules give another team the same results: measure your own work, and write your own records.
