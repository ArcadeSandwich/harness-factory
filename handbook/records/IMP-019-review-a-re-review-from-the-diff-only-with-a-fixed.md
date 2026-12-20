---
id: IMP-019
kind: improvement
title: Review a re-review from the diff only, with a fixed checklist
roles: [reviewer]
problem: A reviewer re-reads whole files and works out the context again each time, so every review costs about the same, even when only a small fix was made.
change: Use a written checklist. Start from the list of changed files and the named tests, read only the changed parts and what calls them, run the real thing for risky code, and give the verdict first. A re-review looks only at what changed since the last pass and checks it against the earlier findings.
why: A fix is small, and the earlier review already settled the rest.
before: First review of a job: about 10 tool calls and about 3.6 minutes to the verdict, plus a 2.5-minute test run. It read 1135 changed lines in 9 files.
after: Re-review of the fixes to the same job: 2 tool calls and about 2 minutes, almost all of it a 112-second test run. It read 207 changed lines in 2 files.
measured: Tool calls and wall-clock time, counted by hand by the reviewer. Not controlled: the two reviews differ in size. Not measured: tokens, and bugs missed (none known).
commit: exported
who: imported
date: 2026-12-19
proof: seen
scope: any-team
replaced_by: none
rule: For a re-review, read only the diff since the last pass and check each earlier finding against it; start every review from the list of changed files and the named tests.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
