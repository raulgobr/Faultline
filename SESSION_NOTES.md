# Faultline handoff to Claude · 1 January 2027

**Codex → Claude Code.** Continue on `main` in `~/Desktop/Destroyer`. Maintenance is complete. There are no pending edits or running tests. Wait for the owner's next request. Read [AGENTS.md](AGENTS.md) once through `CLAUDE.md`. The owner approved this handoff push only. Any further GitHub action needs a new yes.

**Alpha 0.16.0** is the last [release](https://github.com/raulgobr/Faultline/releases/tag/v0.16.0), commit `7c7314b9` on `main`. Open **Desktop → Destroyer → Faultline.html**. Reloading resets the city. Preferences and records use `faultline.prefs.v1`.

Claude finished Lifelines step 2. Fort Calder, Cinder Point and Dynamo Flats now supply the hunt. Vanishing in sight costs a charge. News, daylight and weather change during play.

Codex finished the navigation, documentation and test cleanup in `2ec500f8`. Game code and the portable build are unchanged. The serial suite, four new tooling tests and all 34 Firefox checks passed. The restored novice comparison matched every star time and 1,497 career points/min. [Verification details](docs/history.md#maintenance-check-after-0160) include the FPS caveat. The APC test now guards the shipped 10,774 triangles against further growth. Its original 9,000 target remains open.

## Next steps

- Follow the owner's current request. Steps 1 and 2 of five are complete. **Wait for explicit permission before step 3, Districts fall.** Start with Breakwater and Dynamo Flats only. Stop there until the owner reports an hour with three new players.
- After each step give the playable build, one play question and three before/after lines for stars, points and FPS. Open questions from steps 1 and 2 are “What could you have lost just now?” and “Why did the tanks stop coming?” Fort difficulty and the charge for R remain undecided.
- [Ordered plan and play checks](docs/handbook.md#lifelines) · [Step 2 contracts](docs/history.md#what-changed-since-0150) · [Results](docs/history.md#results-of-0160) · [Known issues](docs/handbook.md#known-weak-spots). Firefox restart memory needs repeated measurements. The earlier collapse comparison used 39 vs 92 fallen floors and cannot establish a regression.

Use `npm run -s focus -- <topic>` or the [area guide](docs/areas.md), then `npm run -s focus -- --changed` after edits. Use [the short test and delivery commands](docs/handbook.md#how-to-verify-a-change). Old scratch worktrees and experimental branches are separate from this checkout.
