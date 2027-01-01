# Faultline handoff · 1 January 2027, after 0.17.0

Claude Code has the project, on `main` in `~/Desktop/Destroyer`. Only one of Claude and Codex works in this folder at a time. Read [AGENTS.md](AGENTS.md) once, then wait for the owner's next request.

**Alpha 0.17.0** has steps 3, 4 and 5 of the plan **Lifelines**. All five steps are built. The owner ordered the last three together on 1 January 2027, 18:05, and lifted both stops. Open **Desktop → Destroyer → Faultline.html** and choose **Play**. Reloading resets the city. Progress is stored as `faultline.prefs.v1`.

**Not on GitHub yet.** The last [release](https://github.com/raulgobr/Faultline/releases/tag/v0.16.0) is 0.16.0. README.md already links to a release of 0.17.0, so push, tag and release belong together and need a fresh yes.

What is new: 18 districts fall by their lines, repair vans, gifts that last, Goliath after the ninth district, a result page and a next city, seven tools, 24 inputs, one window on **Tab**, seven upgrades, operations on the spot, a free sandbox. Time attack, the list of missions and the grapple are gone.

## Next steps

- Follow the owner's current request.
- Let the owner play, one action at a time. Then ask: "What did you do, and what happened because of it?" An hour with three new players is the best test. [All questions and weak spots](docs/handbook.md#at-the-0170-handoff).
- Two gifts do nothing yet: the map draws neither the wind (Pinewood) nor the smoke (Goldfield). `windOf()` in `src/game/gifts.js` waits for it.
- The plan said eight operations, and 19 are in the game. Mention it.
- Old keys such as **V**, **R** and **M** still work without being named. They go in the next version.
- Open: memory of Firefox after a restart, and one picture of 66 ms when night comes.

[Plan and decisions](docs/handbook.md#lifelines) · [Contracts between the modules](docs/history.md#what-changed-since-0160) · [Results](docs/history.md#results-of-0170) · [Short test and delivery commands](docs/handbook.md#how-to-verify-a-change)

Use `npm run -s focus -- <topic>` or the [area guide](docs/areas.md), then `npm run -s focus -- --changed` after edits.
