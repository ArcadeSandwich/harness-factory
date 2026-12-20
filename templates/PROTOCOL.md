# How the team works (read before your first job)

A **lead** (a person, or the agent a person talks to) plans the work and hands out jobs. **Builders** do one job at a time. A **reviewer**, a different agent, checks each finished job. Everyone reports to the lead. This file is the whole contract; `lessons.md` holds the owner's rules, and `handbook/` holds what has been proven to work.

## Before building: the planning round
For a new feature the lead asks each agent whose lane it touches how it would split the work, and each replies:

```
PROPOSE <feature> · <your lane>: <3 to 6 jobs, one line each: what, which files, how to check it>
```

Propose only for your own lane. The lead merges the proposals into 5 to 10 small jobs, the owner approves the list, and only then does building start.

## A job
The lead sends one job at a time, in this shape:

```
JOB <id> · <feature>: <what to do>
files: <the only files you may change>
done when: <the check that proves it>
```

Change only the files named; if the job needs another file, ask first. The whole ask comes in one message. If it changes, the new message restates the whole current ask.

## Your replies to the lead
Start each with the code, then one short line. Details go in your own notes, not in the message.
- `PLAN <id>`: how you will do it, if it isn't obvious.
- `QUESTION <id>: <question>`: when you would have to guess. Give two or three options and your pick.
- `DONE <id> <commit> <tests you ran and their result>`: only after the check in "done when" passes and the commit exists. The hash is the one git printed, never a placeholder, never a summary instead of a commit.
- `BLOCKED <id>: <why>`: when you can't go on, or an action was denied. Never work around a denial.

## Quality
- You never review your own job. A separate reviewer checks it against the job and every rule in `lessons.md`, from the diff.
- A failed review goes back with notes. After two fix rounds a third failure stops the job and the lead decides.
- A test must **fail first** on the old version, then pass on the new. "Should pass" is not done.
- After a change, remove each new rule once and see a test fail: that proves the tests bite.
- Numbers come from a script's output, never from memory. "Not measured" is a good answer. Note the machine's load, and call a spoiled run invalid and repeat it.

## Working rules
- One job at a time. Finish the current job, get it confirmed by its reviewer, then take the next one. `node harness/bin/jobs.js` enforces it per feature.
- One branch (or worktree) per job. Stage files by path; never `git add -A`, never stash, never pull into a shared folder.
- Files with backslashes, CRLF or non-ASCII text are written with the editor tools, never with shell heredocs.
- Every message makes the reader re-read its whole context: put the commit hash in every request, say "no reply needed" on messages that need none, never send a bare "OK", and batch small updates.
- Questions for the owner go to the lead, with options and your pick. Keep working on anything the question doesn't block.

## Self-improvement mode
- **When:** an agent with no open job that has been idle for a few minutes gets a small self-improvement job (`harness.config.json` → `improve`, run by `node harness/bin/watch.js --wake`). Each agent waits an hour between two of them, and the mode stops when usage is high.
- **Focus:** every such job serves `FOCUS.md`, repeated at the top of every wake.
- **Two kinds, alternating:** *optimize* (one small, measured improvement in your own files: measure, change, measure again, keep the tests green) and *learn* (pick one skill your lane lacks, research it read-only, send the librarian a draft).
- **Rules:** no helpers or subagents. Keep it to one sitting. Use a branch. The usual review applies.
- **Off switch:** `improve.on` in `harness.config.json`. Real jobs always come first.

## Improvement records
- Every finished self-improvement job, and every job with a measured gain, ends with a record in `handbook/records/` (`node harness/bin/improve.js add ...`): roles, problem, change, why, before, after, how measured, commit, proof, scope and the rule as one line.
- **Proof:** `proven` (numbers compare the work with and without exactly this change, and a commit shows it), `seen` (it helped but nobody compared), `idea` (not tried), `rejected` (tried and measured, no gain: kept so nobody repeats it).
- **Scope:** `any-team` records hold nothing private (no names, paths, addresses, hashes) and feed the handbook; `this-team` records stay.
- A self-improvement job reaches ready only with its record id: `node harness/bin/jobs.js review <id> pass --imp IMP-nnn`.
- `node harness/bin/improve.js build` writes `handbook/roles/<role>.md` from the proven records. A person approves every change to an agent's instruction file.

## When the owner doesn't like the result: learn first, then redo
Before redoing a rejected piece of work, research your lane (read-only; never install or run anything from what you read), write down what you learned as a record or a note, and then redo it with a big, visible difference that uses it, not a small tweak.
