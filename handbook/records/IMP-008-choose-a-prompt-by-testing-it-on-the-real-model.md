---
id: IMP-008
kind: improvement
title: Choose a prompt by testing it on the real model
roles: [optimizer, text]
problem: A prompt for a small language model often needed a second try.
change: Run the candidate prompts through a repeatable test with the real model, and keep the best one.
why: How a model reacts to new wording is hard to predict.
before: 10 second tries with the old prompt
after: 2 second tries with the chosen prompt
measured: The same talk test for both prompts. How many lines it has was not stated.
commit: exported
who: imported
date: 2026-12-19
proof: seen
scope: any-team
replaced_by: none
rule: Test a changed prompt on the real model with a fixed set of cases before you use it.
status: active
origin: practice
---
## Evidence
<!-- Where to check it: commits, files, test names. Names and hashes are fine here. -->

## Limits
<!-- What was not measured or checked, and what else could explain the result. -->

## Change log
