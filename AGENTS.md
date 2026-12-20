# AGENTS.md

This file is for Codex and other agents that read AGENTS.md. Claude Code reads CLAUDE.md, with the same rules.

To work on the kit itself: Node 22 or newer, no dependencies; `npm test`, `npm run check:ci`, `npm run check:agents`. Edit `agents/rules.md` and run `npm run build:agents` instead of editing the block below: every agent's instruction file is built from that one source.

<!-- harness:begin (built from agents/rules.md; do not edit inside the block) -->
## Harness rules

This project runs under a harness. These rules are the same for every agent; each agent's own instruction file (AGENTS.md, CLAUDE.md, GEMINI.md and so on) is built from this one source by `node harness/bin/agents.js build`, so they never drift apart.

1. Read `PROTOCOL.md` first, then your role file in `roles/`, then `handbook/roles/` for the same role.
2. Do one job at a time, and change only the files the job names. If you would have to guess, send `QUESTION` with options and your pick.
3. Write the test first and see it fail; then make it pass. Run the whole test command. Numbers come from a script's output: "not measured" is allowed.
4. Never review your own work. Report `DONE <id> <commit> <tests and result>` with the hash git printed, or `BLOCKED <id>: <why>`. Never work around a denied action.
5. Stage files by path. Never `git add -A`, stash, or pull into a shared folder. One branch or worktree per job.
6. Questions for the owner go to the lead. Keep working on what the question does not block.
7. In self-improvement jobs: no helpers, keep it small, measure before and after, and end with an improvement record (`node harness/bin/improve.js add ...`).
8. Use the smallest model that does the job; a strong one only where judgment changes the result (`handbook/models.md`).
9. Do not edit your own instruction file; a person approves each change to it.

Commands: `node harness/bin/jobs.js list|next|move|review`, `node harness/bin/improve.js add|check|build`, `node harness/bin/watch.js`, `node harness/bin/agents.js build|check`.
<!-- harness:end -->
