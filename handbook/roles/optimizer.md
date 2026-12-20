# Rules for the optimizer role

Built by `bin/improve.js build` from improvement records that are proven or rejected (tried, no gain), any-team, active and not replaced. Do not edit by hand: add or change a record instead.
A person approves every change to the instruction file of a working agent.

- Read files again only after a change, and keep a slow full read as a safety net. (IMP-001)
- On Windows, treat file-change events as a hint only: also compare each file's size and time on a timer. (IMP-002)
- Build independent files side by side, skip work that can't change the result, and prove the output is byte-identical to before. (IMP-012)
- In code that runs every frame, count what is worked out again without any change, remember it, and prove with a fingerprint of the output that the result is the same. (IMP-013)
- Wake the lead only for a message newer than the lead's own last activity, so a flapping state never re-wakes it for an old one. (IMP-014)
- Before shortening a local model's keep-alive to save memory, read its call gaps: set keep-alive above the usual gap and free the model explicitly when the memory is needed. (IMP-015)
- Tried, no gain: Fewer draw calls is an idea, not a result: time the frame before and after, and drop the change when the time does not move. (IMP-018)
