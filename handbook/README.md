# Handbook

What has made agents work better, and what has not. One record per lesson in `records/`; the rules for each role are in `roles/`. Both are built or checked by `bin/improve.js`.

| Record | Lesson | Roles | Proof | Scope |
|---|---|---|---|---|
| IMP-001 | Read files again only after something changed | optimizer, builder | proven by measurement | any-team |
| IMP-002 | Treat file-change events on Windows as a hint and compare sizes too | optimizer, builder | proven by measurement | any-team |
| IMP-003 | Test what the real program draws, not only the code behind it | visual, builder | proven by measurement | any-team |
| IMP-004 | Write files with the file tools, not through the shell | builder, optimizer, librarian | seen here, not proven | any-team |
| IMP-005 | Break the work on purpose to prove that the tests notice | builder, reviewer, audio | seen here, not proven | any-team |
| IMP-006 | A separate checker compares the final version with the client's own words | leader, reviewer, visual | seen here, not proven | any-team |
| IMP-007 | Replay one recording on the old and the new version | visual, animation | seen here, not proven | any-team |
| IMP-008 | Choose a prompt by testing it on the real model | optimizer, text | seen here, not proven | any-team |
| IMP-009 | Label every claim, and let only a report from use raise its proof | researcher, librarian | seen here, not proven | any-team |
| IMP-010 | Let the client judge a few samples before the whole set is built | leader, audio, visual | idea, not tried | any-team |
| IMP-011 | Research by matching lines, not by reading whole pages | researcher | seen here, not proven | any-team |
| IMP-012 | Build independent files side by side, skip needless work, and prove the output is the same | audio, builder, optimizer | proven by measurement | any-team |
| IMP-013 | Remember answers that don't change between frames instead of working them out again | visual, animation, builder, optimizer | proven by measurement | any-team |
| IMP-014 | Wake the lead only for a message it has not yet seen | builder, optimizer | proven by measurement | any-team |
| IMP-015 | Keep a local AI model loaded longer than the usual gap between calls, and free it on purpose when the GPU is needed | optimizer | proven by measurement | any-team |
| IMP-016 | Play an alert sound towards the side of the screen where its cause is | audio | seen here, not proven | any-team |
| IMP-017 | Go through a short checklist and one side-by-side trial before changing tools | leader, researcher | idea, not tried | any-team |
| IMP-018 | Do not pack textures into one atlas to speed up a small scene; it was measured and gave no gain | builder, optimizer, visual | tried and measured, no gain | any-team |
| IMP-019 | Review a re-review from the diff only, with a fixed checklist | reviewer | seen here, not proven | any-team |
| IMP-020 | Run chats on the PC that has the memory and the screen they need, and archive the idle ones | leader | idea, not tried | any-team |
| IMP-021 | Pass a value that can be negative as name=value, so the argument parser does not read it as an option | shell, builder | seen here, not proven | any-team |
| IMP-022 | Try a self-update in a temporary folder first, and take everything back after any error once the old program has let go | shell, builder | seen here, not proven | any-team |
| IMP-024 | Try three cheaper and smoother ways to animate walking creatures, each with a small first test | animation, builder, optimizer | idea, not tried | any-team |
| IMP-025 | Cut what each chat costs in tokens: wake inside the cache window, keep always-loaded files short, record tokens per job | leader, builder, reviewer, optimizer, researcher, librarian, chronicler, visual, animation, text, shell, audio | idea, not tried | any-team |
| IMP-026 | Measure a changing scene in many short looks spread over time, not one long look | animation | proven by measurement | any-team |
| IMP-027 | On a restart after an update, ask only for what is new and skip the checks of what did not change | shell | proven by measurement | any-team |
| IMP-028 | Before a chat goes idle past the cache lifetime, hand over and start fresh while the cache is warm; do not ping a paused chat | leader, builder, reviewer, optimizer, researcher, librarian, chronicler, visual, animation, text, shell, audio | idea, not tried | any-team |
| IMP-029 | Read all improvement records together now and then: group them, mark repeats and conflicts, and name what would move each idea | librarian, leader | idea, not tried | any-team |
