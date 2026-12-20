# Which model for which role

One rule first: **use the smallest model that does the job; a strong one only where judgment changes the result.** A strong model on a job a script could do wastes money; a small model on a job that needs judgment wastes the review that follows. Put work that needs no judgment into a script, not into any model.

The kit talks about three **tiers**, never about model names, because names change every few months. The names go in one place, `models` in `harness.config.json` (`strong`, `standard`, `small`); leave a tier empty to use the tool's own default.

| Tier | Use it for |
|---|---|
| **strong** | Planning, merging proposals, deciding a halted job, reviewing risky or judgment-heavy changes, design-heavy or unfamiliar code. |
| **standard** | The everyday work: building a job, optimizing with measurements, researching, drafting a record. |
| **small** | Mechanical work that a script verifies: sweeps (matching lines, collecting sources), filing, formatting, running measurement scripts, applying a change that is already decided. |

## Tier per role

| Role | Tier | Why |
|---|---|---|
| leader | strong | Planning and deciding are judgment. Standard when only relaying. |
| builder | standard | Strong only for design-heavy code; small for a mechanical edit with a script check. |
| reviewer | standard, strong for risky changes | The review is the gate: never a lower tier than the builder on a judgment-heavy change, and always a separate session. |
| optimizer | standard | It must reason about what to change and what a number means. Small to run the measurement scripts. |
| researcher | standard | Reading and summarizing. Small for sweeps. |
| librarian | small, standard to draft | The tools check and build; a person or a standard model drafts the record. |

## Self-improvement and review rules, per tier
- **Self-improvement jobs** (`PROTOCOL.md`): standard does both kinds (optimize, learn). Small does *optimize* only, on narrow, measured, mechanical changes, and never *learn*. Strong is not used for self-improvement unless the owner asks, apart from reviewing a risky change.
- **Review:** always a separate session. Work done by a small model gets a reviewer of a higher tier *and* a script check (the tests, a diff, a measurement). Work done at standard is reviewed at standard or strong. Work that changes `PROTOCOL.md`, `lessons.md`, a role file or an instruction file is reviewed at standard or strong whoever did it, and a person approves it.
- **Evidence does not depend on the tier:** a record is `proven` only with before and after numbers and a commit, from whatever model did the work. A tier is not a proof.
- When a smaller tier fails review twice, move the job up one tier before the third round (`PROTOCOL.md`: after two fix rounds a third failure halts the job).

## Today's examples (they change: check each vendor's own page)
These are examples of which names sit in which tier, from research on 2026-12-19. They are not part of the rules, and they are not a recommendation of one vendor.

| Vendor | strong | standard | small | Source |
|---|---|---|---|---|
| Anthropic | Opus | Sonnet | Haiku (a further tier above Opus is named in some sources) | Not read from the vendor's page; the names are those the agent itself is told. |
| OpenAI | GPT-6.3 Astra (flagship) | GPT-6.2 Sol (everyday) | GPT-6.1 Terra (fast), GPT-6 Luna (cheapest) | Read from the vendor's models page. Which one Codex uses by default was not read. |
| Google | gemini-4-carbon | gemini-4-neon | gemini-4-hydrogen, Gemini 3.8 Flash | Names read from the vendor's models page; **the order of the tiers is not stated there, so this row is a guess.** |

Cursor, Copilot, Windsurf and Aider let you choose among several vendors' models: map your tiers to whatever names they offer in the same way.
