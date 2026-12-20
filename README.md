# harness-kit

Tools for setting up a **harness** around a team of AI coding agents, on any project, with Claude Code, Codex, Gemini CLI, Cursor, GitHub Copilot, Windsurf or Aider.

## What is a harness?

A harness is the set of rules and small tools that make several agents work like a team instead of like several people typing at once:

- a **protocol**: one job at a time, a written brief, a reply format, a separate reviewer, tests that fail first;
- a **job list** with a review gate, so a job is not "done" until someone else has passed it;
- **improvement records**: every lesson ("this made us faster", "this was a waste") written down with its evidence, and a **handbook** of per-role rules built only from the lessons that were proven;
- **one source of rules** that is written out as each agent's own instruction file, so every agent gets the same rules and they never drift apart;
- an optional **watcher** that shows who is working, waiting or stuck from the agents' own logs, and can hand idle agents a small self-improvement job.

## Requirements

- **Node.js 22 or newer** (check with `node --version`). Nothing else: there is no `npm install` and nothing talks to the network.
- **git**, if you want the privacy check to look only at tracked files (it works without).
- Windows, macOS or Linux. The agents themselves (Claude Code, Codex, ...) are installed as their own makers describe.

## Quick start (5 minutes)

1. Get the kit and set up your project (any folder, new or existing):

   ```bash
   git clone https://github.com/ArcadeSandwich/harness-factory harness-kit
   # or, without git: download the ZIP from that page (Code > Download ZIP) and unpack it as harness-kit
   node harness-kit/bin/init.js path/to/your/project --agents claude,codex
   cd path/to/your/project
   ```

   `--agents` takes any of `claude, codex, gemini, cursor, copilot, windsurf, aider` (or `all`). Leave it out and init asks. `init` never overwrites: it stops and lists what is in the way (`--force` keeps a copy of each old file first; `--dry-run` shows the plan). `node harness-kit/bin/init.js --undo path/to/your/project` takes out exactly what it made and leaves anything you changed since.

2. Open `FOCUS.md` and write in one line what "better" means for your team right now.

3. Give out the first job, and check what you have:

   ```bash
   node harness/bin/jobs.js add first-feature builder "Add the thing" --files src/thing.js --done "npm test passes"
   node harness/bin/jobs.js list
   node harness/bin/agents.js check
   ```

### With Claude Code
Open the project in Claude Code. It reads `CLAUDE.md` (written for you by `init --agents claude`) and, through it, the harness rules. Start each agent's session with its name from `harness.config.json` (for example `builder`): the watcher finds an agent by its session title.

### With Codex
Start Codex in the project. It reads `AGENTS.md` from the project root (written by `init --agents codex`), which holds the rules; Codex reads at most 32 KiB of such files, and the block is far smaller. Codex has no session titles: give each agent in `harness.config.json` a `"match"` (a part of its working folder's name or of its session id) so the watcher can find its log. The Codex watcher adapter is **experimental** (see "Limits").

### With the others
Gemini CLI reads `GEMINI.md`; Cursor reads `.cursor/rules/harness.mdc`; GitHub Copilot reads `.github/copilot-instructions.md`; Windsurf reads `.windsurfrules` (and `AGENTS.md`); Aider reads `CONVENTIONS.md`, which `.aider.conf.yml` loads with `read: CONVENTIONS.md`. `node harness/bin/agents.js list` prints this table. These file names are from each agent's documentation as of 2026-12-19; check the current documentation if one stops working.

## What `init` puts in your project

| File or folder | What it is |
|---|---|
| `PROTOCOL.md` | The contract: jobs, briefs, replies, review, failing-first tests, self-improvement, records. |
| `FOCUS.md` | What "better" means right now, in the owner's words. |
| `lessons.md` | The owner's rules, with how a reviewer checks each. Starts empty. |
| `jobs.json`, `TRACKER.md` | The job list, and the readable list written from it. |
| `roles/*.md` | One short role file each for leader, builder, reviewer, optimizer, researcher, librarian, each with its model tier. |
| `agents/rules.md` | **The one source** of the rules every agent reads. |
| `AGENTS.md`, `CLAUDE.md`, ... | Each chosen agent's own instruction file: a marked block built from `agents/rules.md`. Your own text in the file is never touched. |
| `handbook/` | `records/` (what has been proven or rejected), `roles/` (the rules built from them), `models.md` (which model tier for which role), `lessons.md` (what the records teach when read together), `README.md` (the index). |
| `harness/` | The tools, copied in, so the project is self-contained. |
| `harness.config.json` | Your agents' names, the instruction files you use, model names per tier, the watcher and the self-improvement settings. |
| `.harness/` | What `init` made, with hashes, so `--undo` can remove exactly that. |

This repository: `bin/` the tools, `lib/` their code (`lib/watch/` the adapters), `templates/` what init writes, `agents/rules.md` the source of the rules, `handbook/` the starting handbook, `test/` the tests.

## The tools

Run them from your project with `node harness/bin/<tool>.js`, or from this repository with `node bin/<tool>.js --root <project>`.

**`jobs`**: the job tracker.
```
node harness/bin/jobs.js add <feature> <role> "<job>" --files a.js,b.js --done "<the check that proves it>"
node harness/bin/jobs.js move <id> building|review|shipped
node harness/bin/jobs.js review <id> pass|fail "<notes>"
node harness/bin/jobs.js next <feature>     node harness/bin/jobs.js list [feature]
```
One job at a time per feature. A job becomes ready only through a passed review (`move <id> ready --force` skips that review and the one-job rule; it is for the lead, and it still needs `--imp` for a self-improvement job). After two fix rounds a third failed review halts the job for the lead. Jobs of the feature `self-improve` become ready only with the id of their improvement record: `review <id> pass --imp IMP-012`.

**`agents`**: the agents' instruction files, from the one source.
```
node harness/bin/agents.js build [--agents claude,codex,...]   # writes each agent's file from agents/rules.md
node harness/bin/agents.js check                               # fails if any file differs from agents/rules.md
node harness/bin/agents.js list
```
Edit `agents/rules.md`, run `build`, and every agent's file is up to date. Run `check` in CI or before a commit: it fails when a file the kit made differs from the source, or when an agent you use has no file.

**`improve`**: records and the handbook.
```
node harness/bin/improve.js add --title "..." --roles builder --problem "..." --change "..." --why "..." \
  --before "..." --after "..." --measured "..." --proof proven --scope any-team --rule "..." --who builder --commit <hash>
node harness/bin/improve.js check            # every record valid, ids unique
node harness/bin/improve.js build            # handbook/roles/<role>.md and handbook/README.md
node harness/bin/improve.js import <folder>  # records exported by another team (never overwrites)
```

**`watch`**: who is working, waiting or stuck (optional).
```
node harness/bin/watch.js                      # a table
node harness/bin/watch.js --json
node harness/bin/watch.js --serve --port 3040  # http://127.0.0.1:3040/state.json, this computer only
node harness/bin/watch.js --wake               # waits, and ends (so wakes the lead) only when something needs it
```
`--wake` waits, checking every few seconds, and ends with a `FOCUS:` line from `FOCUS.md`, then the reasons: an agent stuck, waiting for the lead or waiting for the owner, a feature ready or halted. With `"improve": { "on": true }` in `harness.config.json` it also gives agents that have been idle for a few minutes (and have no open job, and had none in the last hour) a small job and ends with `IMPROVE <job> <agent> optimize|learn`. Usage figures are optional: set `usage.required: true` if the mode should stop when they are unknown.

**`init`**: sets a project up (above). **`check`**: the privacy check (below).

## How the handbook grows from proven records

1. An agent finishes a self-improvement job, or a job with a measured gain, and writes a **record**: the problem, the change, why it helps, before and after, how it was measured, the proof state, and the rule as one line.
2. **Proof** is honest about evidence: `proven` (numbers compare the work with and without exactly this change, and a commit shows it), `seen` (it helped but nobody compared), `idea` (not tried), `rejected` (tried and measured, no gain, kept so nobody repeats it). `improve add` refuses a `proven` record without numbers and a commit.
3. **Scope**: `any-team` records may leave your team, so `improve add` also refuses private text in them (names, paths, addresses, hashes, web and e-mail addresses). `this-team` records stay.
4. `improve build` writes `handbook/roles/<role>.md` from the proven, any-team, active, not-replaced records (at most ten lines per role) and adds a "Tried, no gain" line for each rejected one. Role files say that a person approves every change to an agent's instruction file: the kit never edits an instruction file from a record.
5. Share what you learned: send your `any-team` records to other teams, who `improve import` them. This repository's `handbook/` starts with a set of such records.

Nobody has shown yet that these rules give another team the same results. Measure your own work, and write your own records.

## Privacy check

`npm run check` scans every text file of this repository for private words (VPN addresses, chat or session ids, home-folder paths), for the private words of your own team (machine, project and chat names, a VPN name) and for people's names, both from `privacy-local.json` (`{ "names": ["..."], "words": ["..."] }`, ignored by git, so the words never appear in the repository). It **fails closed**: without that file it stops, unless a CI run says `npm run check:ci` (which skips only the names). `npm test` runs the same scan over the repository without names, so a stray private word fails the tests too.

## Tests

`npm test` (Node's own test runner, no network). `npm run check:agents` is the drift check for this repository's own instruction files.

## Limits

- **Codex adapter (experimental).** Its event names come from Codex's published protocol source, but it has not been run against a real Codex session, the log format is not a stable contract, and which events are written to the log is unverified. A log it cannot read shows the agent as asleep. First tests on a real install: run one session, open the rollout under `$CODEX_HOME/sessions`, check that the approval events are there.
- Codex's default sandbox blocks the network and writes outside the project. The kit needs neither (built-ins only, state files in the project), but run `watch --serve` in your own terminal: a sandbox may stop a background process when a turn ends.
- The instruction-file names and limits of Gemini CLI, Cursor, Copilot, Windsurf and Aider are from their public documentation as a researcher read it; some of it is search-summary level and nothing was run against the agents themselves. Windsurf reads about 6,000 characters of rules, so `agents/rules.md` must stay short.
- The watcher reads the agents' logs; it never writes to them. A closed agent whose process id has been reused by another program may look running for a moment.
- Messages between agents are up to you (Claude Code has `SendMessage`; Codex has `codex queue`). A shared inbox folder would be the common layer, and is not built.
- The model examples in `handbook/models.md` are today's names, and the Google row's order is a guess.

## Licence

MIT (see `LICENSE`).
