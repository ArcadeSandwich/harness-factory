---
id: IMP-025
kind: improvement
title: Cut what each chat costs in tokens: wake inside the cache window, keep always-loaded files short, record tokens per job
roles: [leader, builder, reviewer, optimizer, researcher, librarian, chronicler, visual, animation, text, shell, audio]
problem: Chats send their whole conversation again every turn, a chat woken after its cache has expired pays to load it all again, and the harness records no tokens per job.
change: Try three things, none tried yet. Wake a chat inside the cache window and compact it when it finishes, before it goes idle. Shorten the files every chat loads at the start and move the rest to files read only when needed. Add a usage figure to each job from the chat's transcript, and choose the model and effort by job kind when a chat starts, never in the middle of a conversation.
why: Reading from the cache costs a tenth of the normal input price and writing to it up to twice, so a miss after a long gap is the expensive case. A smaller model gets routine work right at lower cost, and a higher effort can use several times the tokens.
before: not measured
after: not measured
measured: Not measured. The prices and the cache rules come from the vendor's own pages, and the savings are worked out from them, not run.
commit: exported
who: imported
date: 2026-12-20
proof: idea
scope: any-team
replaced_by: none
rule: Set model and effort at the start of a chat, compact while the cache is warm, and keep always-loaded files short.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
