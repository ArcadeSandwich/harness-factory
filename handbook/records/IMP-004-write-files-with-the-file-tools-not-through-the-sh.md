---
id: IMP-004
kind: improvement
title: Write files with the file tools, not through the shell
roles: [builder, optimizer, librarian]
problem: Text written through shell heredocs lost its backslashes, which broke patches and test strings.
change: Write and change files with the Write and Edit tools.
why: The shell changes backslashes on the way; the file tools do not.
before: 3 broken patches in one chat, 3 extra rounds in a second and more than 5 broken edits in a third
after: not measured
measured: Counted by the chats themselves
commit: exported
who: imported
date: 2026-12-19
proof: seen
scope: any-team
replaced_by: none
rule: Write files that hold backslashes with the Write or Edit tool, never through a shell heredoc.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
