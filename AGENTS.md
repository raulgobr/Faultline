# Faultline · shared rules

Follow the latest request. Start with `git status -sb` and [SESSION_NOTES.md](SESSION_NOTES.md). That is the whole default reading list. **Lifelines step 3 waits for the owner's word.**

## Keep each task small

- Run `npm run -s focus -- lifelines` with a topic, symbol or path. Use `--changed` after edits. [Areas](docs/areas.md) maps symptoms to files and tests. Search with `rg -n` and read the matching function and its callers. Widen only for a dependency or a failure.
- Keep initial output to about 100 relevant lines. Use `git diff --stat`, then scoped diffs. Skip bundles, baked data, archives, reports and historical docs unless the task needs them. Never dump a world object, the portable HTML or a full test log.
- Use all available agents for independent work within session limits. Give each a short brief, unique files and a small result to return. Avoid copying chat history or overlapping reviews. One lead owns verification and commits.
- Keep edits local to the feature. Put new logic beside its owner, test it there, update the relevant guide if paths or contracts change. Replace stale handoff text. Put past results in [history](docs/history.md). Aim for under 6 KB combined across the three start files.

## Verify and deliver

- Run the nearest tests first, e.g. `npm run -s check -- test/lifelines.test.js`. Compare IDs or booleans in assertions. Use the most important tenth of checks. Before game delivery run the whole serial suite once, one Firefox play of the finished page and one stars, points and FPS comparison. Say what was omitted in one line.
- One heavy job at a time, low priority, at most four physical cores, timeouts and bounded logs. On this PC prefix heavy commands with `nice -n 19 taskset -c 0-3,6-9 timeout -k 10s 180s` (allow longer for the suite). See [delivery commands](docs/handbook.md#how-to-verify-a-change). A runaway test froze this PC. Leave it on.
- Edit source. For game changes run `npm run build`. Keep tracked `Faultline.html` offline and `Faultline-City.html` a relative symlink. Keep the root tidy, evidence in `reports/`, old builds in `archive/`, scratch outside the repo. Preserve local ignored files. [Shipping](docs/handbook.md#shipping) covers version changes.
- Commit locally. **Nothing goes to GitHub without a fresh yes each time**, including pushes, tags, releases and posts. Give brief estimates when asked. Announce playable builds promptly, include plain filenames and controls, give the owner one action at a time.

## Protect the game

Keep Breakwater City original. Preserve [gameplay and screenshot rules](docs/handbook.md#gameplay-and-screenshots), physics, persistent destruction, city life, emergency response and frame rate. Keep shake off, high survivability, FPS and screenshots. Preserve severity-based pursuit and reacquisition. Fresh X prioritizes incoming missiles by time to impact. Held X keeps the lock until the target is gone.
