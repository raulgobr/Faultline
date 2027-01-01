# Faultline project memory

Read [SESSION_NOTES.md](SESSION_NOTES.md) for the last verified build and handoff. [README.md](README.md) contains controls, the source guide and the build commands. Follow the user's latest request and treat past work in the notes as background.

## What the player cares about

- Keep developing **Faultline**, our original first-person destruction sandbox in fictional, New York-inspired Breakwater City. The early reference was a starting point. Continue with the game's own identity, assets and mechanics.
- Prioritize believable physics, visible consequences, detailed streets and stable frame rates. Preserve collisions with columns and rooftop equipment, damage spreading between buildings, debris left on the ground, physical craters, destructible bridges, dense traffic, evacuation, emergency response, forests that burn, animals that flee, the air traffic and the great explosion of the reactor.
- Keep screen shake off, the player very hard to kill, the FPS readout available and screenshots usable during play. Preserve deliberate severity-based escalation, reduced accuracy for distant ground units, enemy identification and pursuit after reappearing. A fresh press of **X** picks the most dangerous target, incoming missiles first. Holding **X** keeps the lock until the target is gone.
- Give short, honest time estimates when asked. Tell the user when a playable build is ready, even if additional verification continues. Include plain local filenames and controls because links have failed for this user.
- The user asks to always use as many agents as the session supports for independent work. Check the actual session limit and applicable instructions before delegating. Coordinate a single queue for heavy tests and browser runs. Use low priority, at most four physical cores, timeouts and bounded logs. The PC previously froze during a runaway test.
- The user explicitly cancelled the shutdown request. Leave the PC on.

- **Few tests.** They cost the user a lot of tokens, so do only the most important tenth. While building, run the test files of what has changed. Before a delivery, run the whole suite once, one play test of the finished page in Firefox, which they play in, and one comparison of stars, points and frame rate. Say in one line what was left out.
- **Nothing goes to GitHub without a yes from the user, each time.** That covers pushes, tags, releases and posts. Commit on this PC without asking.
- Be brief. Give one step at a time when the user has to do something, and do everything yourself that you can.
- The order "Lifelines" leads the work: five steps, of which 1 and 2 are done. Begin step 3 only when the user says so, see [Next steps](SESSION_NOTES.md#next-steps).

## Working in this folder

- [CLAUDE.md](CLAUDE.md) has the table of source files by area, the quick test command and the steps for shipping a version. They hold for every tool.
- The user opens `Faultline.html` directly from **Desktop → Destroyer**. `Faultline-City.html` is a relative symlink to it. Keep that shortcut working. Older builds are in `archive/`.
- The user wants a tidy root folder. It holds the game, the guides, the configuration and the source folders, nothing else. Reports, pictures and videos go to `reports/`, older builds to `archive/`, everything temporary outside the project.
- Edit the source and build with `npm run build` when shipping game changes. Check the portable file in a browser. Use `npm run audit` for the separate HTML report. Rebuilding the report packages existing evidence and does not rerun measurements.
- Run the relevant tests first. The default `npm test` runs files serially. Avoid formatting entire cyclic physics worlds in failing assertions. Compare IDs or booleans such as `assert.ok(actual === expected)` for object identity.
- For a new screenshot report, compare timestamps in `~/Downloads/Faultline*.png` and `~/Pictures/Screenshot*.png`. Inspect the relevant game image and check which build was open. Distinguish the user's capture from an approximate replay.
