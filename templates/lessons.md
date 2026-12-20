# Lessons

Rules from the owner, newest first. Each rule quotes the owner and says how a reviewer proves it. Every review checks a job against every rule here (`PROTOCOL.md`).

## Format
```
### <number>. <the rule, one line>
Check: <how a reviewer proves it: a test, a picture, a number>
"<the owner's exact words>"
```

## From the owner
(Nothing yet. Add each rule when the owner gives it.)

## From reviews (no quote)
Findings that hold for any team. Add the ones your reviewers find.
- R1. **A test must fail on the old version first.**
- R2. **Report the worst case, not only the average.** One slow step matters more than a good mean.
- R3. **After two branches are merged, run the checks again on the result.**
- R4. **Passing checks don't mean the owner likes it.** Show one or two samples before building a whole set.
- R5. **Measure before changing, with the same measure after.** Note the machine's load; repeat a spoiled run.
- R6. **Write the owner's words as a numbered list and report each line met or not met**, checked by someone other than the builder.

## Replaced, so don't check against these
| Old | Replaced by |
|---|---|
