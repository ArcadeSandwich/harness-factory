# Rules for the visual role

Built by `bin/improve.js build` from improvement records that are proven or rejected (tried, no gain), any-team, active and not replaced. Do not edit by hand: add or change a record instead.
A person approves every change to the instruction file of a working agent.

- Run the real program and test what it draws: passing logic tests do not show that a thing is on the screen. (IMP-003)
- In code that runs every frame, count what is worked out again without any change, remember it, and prove with a fingerprint of the output that the result is the same. (IMP-013)
- Tried, no gain: Fewer draw calls is an idea, not a result: time the frame before and after, and drop the change when the time does not move. (IMP-018)
