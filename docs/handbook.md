# Faultline handbook

Start with the [current handoff](../SESSION_NOTES.md). Use this reference for one topic at a time. Paths and commands in the text assume the project root.

- **Project** · [Files to open](#files-to-open) · [Restart](#restart) · [Release and backup](#release-and-backup) · [Open with the owner](#open-with-the-owner)
- **Development** · [Working practices](#learned-about-working-here) · [Engineering context](#engineering-context) · [How the frame is drawn](#how-the-frame-is-drawn) · [Verification tools](#how-to-verify-a-change)
- **Investigation** · [Known weak spots](#known-weak-spots) · [Earlier engineering ideas](#earlier-engineering-ideas) · [Changes and results by version](history.md)
- **Player** · [Gameplay and screenshots](#gameplay-and-screenshots) · [Lifelines](#lifelines) · [Shipping](#shipping)

## Gameplay and screenshots

- Keep developing **Faultline**, our original first-person destruction sandbox in fictional, New York-inspired Breakwater City. The early reference was a starting point. Continue with the game's own identity, assets and mechanics.
- Prioritize believable physics, visible consequences, detailed streets and stable frame rates. Preserve collisions with columns and rooftop equipment, damage spreading between buildings, debris left on the ground, physical craters, destructible bridges, dense traffic, evacuation, emergency response, forests that burn, animals that flee, the air traffic and the great explosion of the reactor.
- Keep screen shake off, the player very hard to kill, the FPS readout available and screenshots usable during play. Preserve deliberate severity-based escalation, reduced accuracy for distant ground units, enemy identification and pursuit after reappearing. A fresh press of **X** picks the most dangerous target, incoming missiles first. Holding **X** keeps the lock until the target is gone.
- For a new screenshot report, compare timestamps in `~/Downloads/Faultline*.png` and `~/Pictures/Screenshot*.png`. Inspect the relevant game image and check which build was open. Distinguish the user's capture from an approximate replay.
- Difficulty caps count dispatched vehicles and exclude parked ones. The wall west of Ironside Docks marks the intended edge. Elsewhere check `ROOMS` in `src/game/world.js`. Preserve the [0.12.0 gameplay rules](history.md#what-changed-since-0111).

## Lifelines

All five steps are built: step 1 in 0.15.0, step 2 in 0.16.0, steps 3 to 5 together in 0.17.0. To see what is new, choose **Play**.

- **Districts fall.** The card on the left names the nearest one. Hit what it says and watch a lamp go out. Four minutes later an orange van comes to mend it.
- **Operations.** A name over a place marks one. **E** starts it within 60 m.
- **Window.** **Tab** opens map, career and statistics.
- **The last act.** At nine fallen districts Goliath comes. He or the reactor ends the city, and a page shows how it went.
- **Free sandbox** on the title page has everything open and counts nothing.

### Owner decisions

The owner has read `reports/Faultline-gameplay-report.html` and ordered its five steps, each of which has to take away more than it adds. There was to be a stop after each step and a longer one after the first two districts. **Both stops are lifted.** On 1 January 2027 at 18:05 the owner ordered the last three steps together.

1. **Built as decided**: 18 districts on the lines power, water, fuel, roads and command. Each shows its lines as lamps, in the street, on the card and on the map. One falls with more than half of its lines, half of its floors or the heart that lies in it, and then stays down, dark, empty and a good place to hide. A repair van drives to a single cut, and whoever stops it keeps the cut.
2. Goliath comes when nine districts are down. His fall or the reactor ends the run with a result page. A free sandbox without points has taken the place of Time attack and holds the disaster buttons. Ten tools became seven, 50 inputs 24, 14 upgrades seven with three steps for 5,000, 20,000 and 60,000 points. What was spent on the old ones is paid back once.
3. At most ten things on the screen, five in calm moments (`src/hud-count.js`). An empty building pays double. Never punish the player for people who stay.
4. **More operations than decided.** The decision was eight. There are 19 now, one in each of the 18 districts and one for the four bridges. None of them stands in a list. Mention it to the owner.
5. **Publish only after a yes from the owner.** A release is a push of `main`, a tag and a GitHub release with `Faultline.html` and `SHA256SUMS.txt`. README.md links to the release of its own version, so do all of it in one go. GitHub refuses files above 100 MB, and the game of 0.16.0 has 84.0 MB.
6. **Speed in Firefox, if the owner asks for more.** Compare the [results of 0.14.0](history.md#results-of-0140) with [those of 0.13.0](history.md#results-of-0130) first. A profile of 0.13.0 in Chrome, six seconds after a tower fell, gave 12.7 of 19 ms per picture to the simulation: physics engine 3.0, traffic 2.7, falling pieces 1.6, people 1.4, pursuers and their routes about 1.5. So start with traffic far from the player. Drawing comes second. Not tried yet: small inner parts of shops and petrol stations need no shadow (`castStill()` in `src/game/render-scene.js`, `solidParts()` in `src/game/close-ups.js`), and the shapes `wires0` and up, which hold one span each (`src/game/areas/power-lines.js`), could share one mesh.
7. **After a change of a model** in `tools/models/` or `tools/people/`, bake it as described in [Baked models](../src/render/README.md#baked-models), and leave `cabin` and `docks` alone until their generators are repaired. After a change in `tools/terrain/` run three tools in this order: `node tools/terrain/bake.mjs`, `node tools/terrain/slopes.mjs` for the hill below the dam and `node tools/terrain/trails.mjs` for footpaths and streams. Then look at every road and village that lies in the hills.

Branches on this PC: `v0.16`, `v0.15`, `v0.14` and `v0.13` hold the single steps of these versions, the last two with every state of the model files. `main` has the result of a version as one commit. `docks-step2` is an unfinished second step for Ironside Docks, neither baked nor tested. Do not push any of them.

## Shipping

For a version bump, archive the previous portable build first. Update `package.json`, both project version entries in `package-lock.json`, the menu in `index.html` and the assertion in `test/hud-page.test.js`. Refresh the README download links, test evidence and session notes. Check `readlink Faultline-City.html` and `sha256sum Faultline.html`.

The repository is public. Review staged paths before pushing. Keep personal settings and credentials local. The [release archives](../README.md#folders) contain older builds, audit evidence and promotional media.

## Release and backup

- The 0.17.0 portable game has SHA-256 `@@SHA@@`. See [the results](history.md#results-of-0170).
- `archive/` keeps the builds before it, each as `Faultline.html` in a folder with its name:

  | Folder | SHA-256 | |
  | --- | --- | --- |
  | `v0.16.0` | `b39397e8a5779a7bd8620dbe0398e85cf03b85a7895a14b7e3dca2bb05428793` | The released file, [results](history.md#results-of-0160) |
  | `v0.15.1` | `c2da7b6dcb1b72b8d147b6727befd155d623f4bbbb172ed03d28f4035759bc3f` | 0.15.0 with one repair: the key H hides the display, no longer the weapon as well, and a line names the key that brings it back |
  | `v0.15.0` | `5beb19771d15041c7fa7b21655746decc28cb876f47ae7e1dd496e97e6679141` | [Results](history.md#results-of-0150) |
  | `v0.14.0` | `247ee035ae8f414ec54aef726fc09e999e40636dc87b2ad7941341a096ab53f0` | The released file, [results](history.md#results-of-0140) |
  | `v0.13.0` | `3b66a432d2b2d0d4be0628fcfe5db3a2dc42e1a889bb2d41a320c2fbc8b41b3f` | The last file of 0.13.0, [results](history.md#results-of-0130) |
  | `v0.12.0` | `d80d4fe0fd97cef276d2bcc03492d53e230bd8345156c884ab58cfa303885f2c` | [Results](history.md#results-of-0120) |
  | `v0.11.1` | `611d802c90dff95ad6e572c20ffade4e2f90e62860c8a383f36b33c6f5293a3e` | [Results](history.md#results-of-0111) |
  | `v0.11.0` | `3123946267b9de6415544a73bdad02f6340aa4810cbb40dec29ef239f8b83c59` | [Results](history.md#results-of-0110) |

- On GitHub the releases [v0.16.0](https://github.com/raulgobr/Faultline/releases/tag/v0.16.0), [v0.14.0](https://github.com/raulgobr/Faultline/releases/tag/v0.14.0) and [v0.13.0](https://github.com/raulgobr/Faultline/releases/tag/v0.13.0) have their game and its checksum. [v0.12.0](https://github.com/raulgobr/Faultline/releases/tag/v0.12.0) has the trailer and the media pack as well, and [v0.11.1](https://github.com/raulgobr/Faultline/releases/tag/v0.11.1) three ZIP files with older builds and evidence. See [Folders](../README.md#folders).
- The [Reddit draft](../reports/Reddit-v0.12.0/Reddit-post.txt), the trailer and the screenshots show 0.12.0. To restore the media, extract [Faultline-v0.12.0-Reddit.zip](https://github.com/raulgobr/Faultline/releases/download/v0.12.0/Faultline-v0.12.0-Reddit.zip) into `reports/`.
- Build changes with `npm run build`. The portable file and the shortcut are tracked on `main` from 0.11.1 onward. Test other branches in a checkout of their own, so that neither file is replaced.

### Open with the owner

- How violent the game may be. It has blood, wounds and heavy falls, but no severed limbs. The owner was asked and has not answered. Animals show no more than people do, and hurting them earns nothing.
- What nobody has judged yet: the sound and the music by ear, those of the airport, the animals and the explosion included, the prices of the upgrades, what the operations ask for silver and gold, a real gamepad. Ask for impressions after they have played.
- Whether 19 operations may stay, or only eight.
- Number 8 of the list of ideas, a replay of a collapse, was left out by the owner on purpose.

### Learned about working here

- [Shared rules](../AGENTS.md) cover task scope, delegation, machine limits, tests and permission to publish. Check `git status -sb` in the working folder. Earlier scratch worktrees under `/tmp` may contain untracked tools and evidence.
- For 0.13.0 about fifty agents worked at the same time, for 0.14.0 about forty. What made that possible: one written brief, a file format and a kit of small pieces before anything else, a git worktree and files of its own for each agent, a queue for every script and browser, and one lead who merged every few minutes. In 0.14.0 the brief also held contracts between the systems (what `arena.forest` or `arena.airtraffic` offers), so that each side could start with a small stand-in for the other.
- `timeout` starts a process group of its own. Check the actual test processes and the result JSON if a parent shell exits.
- The current rain pass checks live wheel speeds and skips occluded rain. The older idea on `idea/rain-spray` could miss cars starting to move. The separate `idea/quicker-loading` branch remains experimental.

## Restart

Start one of the two tools in the project folder, never both on the same files at the same time.

```sh
cd ~/Desktop/Destroyer && ./codex-10
cd ~/Desktop/Destroyer && claude
```

`./codex-10` starts Codex with up to ten helpers at the same time. Its setting applies only to that tool. Check the current session's capacity before delegating. Switching coding tools leaves the running game alone. Reloading the game resets the city.

## Files to open

| File in Desktop → Destroyer | Purpose |
| --- | --- |
| [Faultline.html](../Faultline.html) | Offline game. The menu shows **0.17.0**. |
| [README.md](../README.md) | Controls, settings, build and test commands. See the [player guide](player.md) for gameplay and the [source guide](source.md) for modules and tools. |
| [ARTWORK.md](../ARTWORK.md) | Generated pictures, photographed skies and surfaces, models and people, with sources and licences. |
| [src/render/README.md](../src/render/README.md) | Renderer passes, the large land, baked models, module shape, shader and material rules. |
| `reports/Faultline-gameplay-report.html` | How the parts of the game work together, what should go, and the five steps, all of them built. See [Owner decisions](#owner-decisions). |
| `reports/Faultline-Report-0.8.0.html` | Audit of 0.7.5, results of 0.8.0 and the engine verdict. Its measurements are in `audit/results-080/`. |
| `reports/Faultline-Realism-Results.html` | 0.7.5 before-and-after report. Its evidence is in `audit/realism-075/`. |
| `reports/Faultline-audit.html` and `reports/Faultline-Realism-Audit.html` | Earlier audits. Keep their measurements separate from 0.8.0. |
| [audit/study.json](../audit/study.json) and [audit/findings.json](../audit/findings.json) | Saved measurements and the finding register. |

Older builds are in `archive/` (0.16.0, 0.15.1, 0.15.0, 0.14.0, 0.13.0, 0.12.0, 0.11.1, 0.11.0, 0.10.1, 0.10.0, 0.9.0, 0.8.0, 0.7.5, 0.7.4, 0.7.3 and 0.2.0). `Faultline-City.html` is a relative symlink to `Faultline.html`. Keep it working. Keep the root folder tidy: reports, pictures and videos go to `reports/`, the two builds without a version number are in `archive/older-builds/` and early test pictures in `archive/test-screenshots/`. See [Folders](../README.md#folders).

## How the frame is drawn

1. Shadow maps are drawn for the sun and for each flash, then the room interiors. The near map and the wide one take turns, each about every 30 ms. The third one holds the whole land. It is drawn when the sun has moved, which it does out of sight in the middle of a change of light, and three seconds after something large came down.
2. The geometry pass fills albedo, normal, emission and depth, using the photographed surfaces. First come the lists of the standing world that are in view, then the open country, the flood and the lake, then what moves. People and wild animals are bent in the vertex shader from a texture with their bones, for this picture and the one before.
3. Occlusion, city light, reflections and per-pixel sunlight are computed from those buffers. Sunlight asks the shadow maps and the table of the mountain ridges.
4. Lighting adds sun, sky, bounced light and the lamps of open storeys to one HDR image. Ground light, haze, the lamps of the runways, the explosion of the reactor, dust and particles are blended into it. With the mask on, `post-mask.js` replaces this by heat.
5. The temporal filter, exposure, bloom, tone curve and finish turn that image into the canvas.

The pass table with file names is in `src/render/README.md`.

## How to verify a change

### During a change

Follow [the shared rules](../AGENTS.md). Use one queue for heavy work. Commands below assume the owner's Linux PC. Other machines need their own CPU list. The [area guide](areas.md) and `npm run -s focus -- target-lock` give starting points. Check suggestions against the actual change. Run the affected tests first.

```sh
nice -n 19 taskset -c 0-3,6-9 timeout -k 10s 180s npm run -s check -- test/target-lock.test.js
```

`check` requires literal filenames or `--all`. Avoid globs. It prints at most five failures and totals. For details, rerun only a failing file with `npm test -- test/target-lock.test.js` under the same limits. Compare IDs or booleans in assertions. A sandbox that blocks child process pipes can show just one result per file or hang the browser guard fixture. Check the counts and use a runner with functioning pipes and process visibility.

### Game delivery

Keep the previous measurements. Run the suite once, build once and play the finished file once. These examples use 0.16.0 as the prior release. Use the actual preceding report for later versions. Stop if a command fails. Use a fresh directory outside the project.

```sh
out=$(mktemp -d) || exit 1
bounded() {
  limit=$1
  shift
  nice -n 19 taskset -c 0-3,6-9 timeout -k 10s "$limit" "$@"
}
bounded 2700s npm run -s check -- --all &&
bounded 180s npm run build >"$out/build.log" 2>&1 &&
bounded 420s node tools/e2e/play.mjs Faultline.html --browser=firefox --out="$out" >"$out/play.log" 2>&1 &&
bounded 900s npm run -s compare -- reports/Faultline-0.16.0.json "$out/result.json" "$out/comparison.json"
```

Confirm the version and `pass` in `result.json`. A skipped browser is incomplete. Set `PLAYWRIGHT_CORE` to the installed `playwright-core` folder if needed. Keep only the relevant measurements in `reports/`. The optional third comparison path must be new. It produces a compact baseline that can be used as the first argument next time.

`compare` uses the Firefox run for FPS and the current source for one simulated novice on Easy, seed 1, three minutes, without outer districts. The 0.16.0 measurement used these same inputs. It prints stars, points, fallen districts with the lines cut, and FPS. Stars use the city's clock, including warmup. Career points include settling the final haul. The play test has the phases street, collapse, fight, forest and airport since 0.17.0. Up to 0.16.0 it had others, so for that version `compare` takes the numbers of `rate.mjs` from the report. The default Firefox run measures 45 seconds in clear daylight at 1879 × 922, and the whole visit takes about three minutes longer. Check renderer, load and floor counts before drawing conclusions about small changes.

### Optional diagnostics

Choose only what addresses an observed problem. The owner declined an in-game replay. `npm run replay` checks recorded physics against `scripts/replay-baseline.json`. Investigate differences before using `npm run replay -- --record` for an intended change. Other standalone checks include `npm run check:collapse`, `npm run check:walkers` and `npm run stress`.

- Graphics and sound checks need a browser on a quiet machine. Use `node tools/gpu/run.mjs city` (the groups are listed in `tools/gpu/scenes.mjs`; `--areas=highmoor` builds that district only and loads much faster; the group `round` walks past everything that is built and prints every error), `node tools/sky/run.mjs`, `node tools/audio/run.mjs` or `node tools/e2e/play.mjs Faultline.html --browser=both`.
- The tour plays every feature with keys and mouse: `node tools/e2e/tour.mjs Faultline.html --browser=firefox`, or single chapters, for example `--only=lines,fuel,hide,sky,quiet`. An unknown name prints the list. Chapters that need buttons of the free sandbox start there by themselves (`inSandbox` in `tools/e2e/tour-plan.mjs`).
- Frame rate against an older build, in turns within the same minutes: `node tools/e2e/rate.mjs archive/v0.16.0/Faultline.html Faultline.html --browser=firefox --warm`.
- CPU cost without a browser: `node tools/sim/bench.mjs` and `node tools/sim/draw.mjs --against=<folder>`. The ratio holds on a busy machine; absolute numbers do not.
- What the big events cost in the browser: `node tools/e2e/strain.mjs Faultline.html --only=quake,tornado,flood,boss,apron,woods,dam,reactor`.
- Random play without a browser, which finds crashes, freezes and old cities that stay in memory: `node tools/sim/soak.mjs 1 180 --city=60 --areas=20`. Its head explains the options. Take a new number for the first one each time.
- The light of a run always changes by itself now, and nothing in the settings holds it. Clear daylight lasts for its first five minutes, so end a comparison before that, or put the clock back with `arena.daytime.at(0)`. A saved look (`{"look":"day","since":16}` as `faultline.prefs.v1`) counts in the free sandbox only. Older builds follow it everywhere, and the oldest ignore `since`.

Frame times fall for about fifteen seconds after the start, until the browser has compiled the busy code: from 17 to 5 ms of script per picture in Chrome, in 0.12.0 as well as in 0.13.0. Standing still in a street, both versions cost the same after that. The first phases of the play test and of the rate tool lie inside this time, and the phases of the play test last only two to four seconds. So compare two builds with the same tool in the same minutes, and look at the later phases of the rate tool first.

**The graphics driver needs longer than the browser.** After every start of a browser Mesa compiles better versions of the shaders on four threads of its own (`sh_opt` in `top -H`) and does not keep them on disk. With 0.13.0 that ends 55 to 65 seconds after the start, with 0.14.0 after 70 to 80. On a test that may use only four cores it slows every function of the game by up to 1.4 times, and for hours it looked like a slower game. `node tools/e2e/rate.mjs old.html new.html --warm` plays a whole game first and measures the second one in the same page. Look at the number of floors as well: the same bolts bring down 39 floors in one run and 105 in the next, and only runs with about the same number can be compared.

## Known weak spots

### At the 0.17.0 handoff

- **Played by machines only.** Before more is built, somebody should watch three new players for an hour and say nothing. The owner no longer waits for that, but it is still the best next step. Three questions for afterwards: "What did you do, and what happened because of it?", "Is there anything on the screen that you never look at?" and "How did your city end?" Two are left from before: "What could you have lost just now?" and "Why did the tanks stop coming?"
- **Two gifts do nothing yet.** Pinewood promises the wind on the map and Goldfield the drift of smoke. `windOf()` in `gifts.js` is ready for the map, but no file of the map calls it.
- **Some districts may fall too early.** Fort Calder goes down within seconds. One crater in the middle of a road cuts that road. Cargo City falls with its two tallest towers, because half of its floors are in them.
- **The dam stops the army.** Eight burning houses after it are enough to keep nearly everybody away.
- **The third step of the arc cutter is strong.** Swung along a row of columns it fells a tower of 19 floors in 0.15 seconds.
- **"Empty" is an estimate.** The game knows how long ago the alarm was and not who is still on the stairs (`vacancy.js`).
- **Gold is unproven in two operations**, **No way in** and **High water**. Nobody and no test has reached it.
- **Old keys** still work without being named, see `OLD` in `input-names.js`. They are to go in the next version.
- **Memory after a restart.** In Firefox 345 MB with 0.16.0 and 311 with 0.15.1, one run each. It may be chance. If it grows with every restart, a city that is gone is still held somewhere.

### At the 0.16.0 handoff

- **The hunt can become thin.** On Easy no tank comes at four stars without Cinder Point, and one at five and six. Without Fort Calder none comes at all, nor any helicopter. The numbers stand in one table, `HEARTS` in `lifelines.js`. Change them only after somebody has played.
- **Behind a corner vanishing stays free.** Somebody who opens the map where nobody sees them may stay away for as long as they like. The charge only ends the escape in plain sight, as ordered.
- **With all three places dead the hunt is at its thinnest.** At five stars the first hunter comes after 45 seconds, then four units are there at a time.
- **The fort falls quickly.** Dish, dome and mast go down within five seconds and six shots, after a flight of 16 seconds. So the heaviest part of the hunt can be gone before the first star. `AERIALS` in `lifelines.js` names what counts. The owner has been asked whether it should take more.
- **In the air the tanks are hardly missed,** because they cannot aim that high. What one notices up there is that the helicopters stay away.
- **Small things around the light.** One picture takes 66 ms when night comes, at every change, also on a quiet PC. Nobody has looked for the reason yet. People who are out of view when the rain stops keep their umbrellas open, 11 to 17 of them in one count. The light between the houses follows the sky two to three seconds late. The skies of two looks at once need about 60 MB more memory on the graphics card. The airport closes for a tornado and for dark runways, but not for a thunderstorm.
- **Small things around power and water.** A police car that has drowned keeps its siren, its crew and its headlight beam, and the map may still offer it. Riders of a wheel that is blown up vanish and are not counted. From close by the bulbs on the pier stay lit without current.

### At the 0.15.0 handoff

- **Bridges, cranes and other steelwork that fall later pay the plain price**, whatever brought them down.

### At the 0.14.0 handoff

- **Played by machines only.** Each place was looked at in test pictures and each system has tests. No person has played a long run across the whole land yet, and nobody has listened to the new sounds.
- **A tower that falls at the player's feet in the first minute.** Firefox showed 26 to 37 FPS in eight play tests, 28 in the middle, and 37 to 41 with 0.13.0. The profile names no single cause: traffic and pursuers take 0.8 ms more each in a picture, and the graphics driver is still compiling. Later in the same page the difference is gone.
- **Heavy moments of the new land.** The explosion of the reactor ran at 50 to 52 FPS in Firefox, with single pictures of up to 64 ms. A falling dome once took 518 ms in one step and 16 rolling trunks 17 ms in each step, but the PC was busy then. In the old centre the traffic costs 0.08 to 0.21 ms more in each step than in 0.13.0, and the cause was not found.
- **Points after a disaster.** Each system has to remember by itself who began a thing. In the last hours of this version more than ten places came to light that did not, most of them after a flood that had melted the core. There may be another one. It shows as a few points or a first star for a player who has done nothing. The opposite mistake is as easy: what the player lights or breaks by a detour while such a disaster rages must go on counting. Test both sides whenever `upsets` or `unpaid` changes.
- **Forest fire from close by.** The front is very bright, and tall flames that lean show a small straight edge.
- **Forest.** Against the sun trees change their brightness by up to a quarter from one distance to the next. From afar the floor of the forest looks like a lawn.
- **Goliath** stays out of the mountains, because its map ends at Fernhill (`boss-route.js`). In Highmoor it stops about 340 m away from the player. It sees through smoke.
- **Houses of the villages.** Doors of the cabins and shops in Pinewood and of the chalets in Highmoor are only painted on.
- **After the great explosion** the heaps of rubble in the Lantern Quarter stay pale, while the ground around them is burnt.
- **Airliners.** Turning propellers look dotted from close by, and the name on the two largest types runs across a door.
- **Simple renderer.** Without WebGL 2 the game draws the flat districts only. Hills, forest, lake, animals of the woods and the cloud of the reactor have no picture there.
- **Small things seen and left.** A parked freighter pays 668 points and one in traffic 12,800. A car that breaks a thin tree drops from 26 to 1 m/s. Snow in the sun is nearly pure white. After a far jump on the map the light of the streets spreads in over a few seconds. Of the 512 lines for signs (`areas/names.js`) 506 are taken, so the next district needs a larger sheet.
- **Resolved after 0.16.0.** Duplicate group entries from merges in `tools/gpu/scenes.mjs` were removed. The scene names and order are unchanged.
- **A slow test.** `test/flood-traffic.test.js` takes more than four minutes on a busy PC. Give it time before you call it a failure.

### From 0.13.0

- **Switch between far and near models.** Vehicles and other things that move have one fixed distance for it, with no margin (`closeTo()` in `render-scene.js`). Whoever stands right at that distance can see a model flicker between the two. Street furniture, members of steel structures and the trees of the forest have a margin.
- **Collapse replay.** More collision boxes change the order in which the physics works, and a collapse magnifies that. The replay is one sample of a chaotic event, so compare averages when it differs. With one to eight spare boxes far outside the city, five runs of each version gave 57.0 and 57.4 impacts and 33.6 and 33.4 lost floors for 0.12.0 and 0.13.0.
- **Old graphics cards.** The picture atlas of the people is 5120 pixels wide. Very old cards stop at 4096 and refuse it.
- **Landing craft.** Its close-ups are the dearest of all, 228,000 triangles for one craft.
- **Do not bake `cabin` or `docks` again** before their generators are repaired. `cabin-people.mjs` reads `people.bin` as if it were not packed, which garbles the faces of the drivers. A new `docks.bin` loses the numbers on the containers.
- **Model budgets, corrected after 0.16.0.** `test/apc-model.test.js` read a missing triangle field and always counted zero. The test now counts indices and plain meshes. The regular APC already has 10,774 triangles against its original 9,000 target. The test blocks any further growth. Reducing the model cost remains open.
- **Memory.** Firefox kept more memory with every restart: 146 MB at the start and 417 MB after six, with 0.13.0. Chrome stayed at about 180 MB.
- **Boats.** The lettering on the wheelhouse of the cutter has a dirty rim. A tyre chain covers part of the name on the bow of the tug. The side windows of the wheelhouse of the sightseeing boat stay dark at night, and tiny bright specks show under the edge of its sun deck from about 5 m. The yellow edge of the stone barge looks dashed from about 90 m.
- **Damage.** Broken concrete on one column beside a shop looked dark green. Dented paint shows lines like those of a jigsaw (`vehicles.js`), and the roof and doors of a crushed car stay smooth.
- **Shops.** The windows beside a street door change at 12 m.

The lists below are historical observations for future investigation. Reproduce them on the current build before treating them as bugs. Offscreen car interpolation, cleanup of vehicle references, rain rendering and helicopter takeoff all changed in [0.12.0](history.md#what-changed-since-0111).

### Known limitations carried over from 0.11.0

- **Traffic recovery.** Flood towing protects wrecks and player vehicles. When the city reaches its general vehicle limit, the separate `forget()` routine in `newcomers.js` can still remove a distant stationary vehicle. Persistent debris or a closed bridge can keep individual lanes blocked.
- **Places.** A ship that sank at Ironside Docks is not replaced, and wreckage on the moored ship never comes to rest. The yard's floodlights do not light it at night, and nobody walks between the container stacks. The quay at Fort Calder is large and plain, its parade ground dark at night. House doors in Fernhill do not open. The lanterns of Lantern Quarter cast no light, and the back wall of a terrace house can stay up alone until it is hit again. At Brightwater Pier the square south of the big wheel is sparse, a trestle of the coaster stands in the deck of its station, the stands of the stadium overlap at the seams and the slope of the beach looks blue from the water. Three basketball hoops stand in the roofs of garages.
- **Heavy moments.** In Firefox a collapse runs about a fifth slower than in 0.10.1 and a fight with the police a tenth, see the results. While other programs keep the PC busy, single steps grow to 60 to 300 ms: when the flood wave reaches the middle of the city, or when a house blows up beside a crowd. On a quiet PC the longest picture of the four big events took 54 ms.
- **Traffic.** After 14 abandoned cars nobody leaves a car any more. In the airport a patrol can stand in a queue of cars, and at six stars units two to five arrive about ten seconds later than in 0.10.1. A wreck that a tank pushes sometimes jumps.
- **Gas and fire brigade.** Five meteors into a street opened no gas main in most runs. In one run no fire engine came to a burning tower within two minutes.
- **Labels and stars.** The cargo of a landing craft carries two names, APC and ARMORED CARRIER. Once a star was pending after a flood without any damage by the player. The cause is unknown.
- **Goliath** breaks the elevated railway where it crosses it, and the trains stop for the rest of the run. Called from the sandbox page at zero stars, it fights until it is destroyed or the player hides. When the deck under a planted foot breaks, the foot floats until its next step. Dust of falling houses hides it for moments. Whoever stands still in front of it is knocked out after about 45 seconds and put back on their feet 66 m away.
- **Disasters.** An earthquake can bring down a house that the player enters after it began. The card of a tornado counts the distance from its edge, its mark counts from the middle. For 25 seconds after a disaster nobody is paid for cars that crash untouched, even when shots of the player scared the drivers. A player who has no points at all yet is not paid for them later either. Rain makes no splashes on flood water, and drops fall through umbrellas.
- **Gravity.** With the gravity of the moon the drop ride and the swing chairs still fall as on earth, and plates of a cooling tower may burst in the air.
- **Forces.** The jet of a burst hydrant does not push the player. Handrails on the station stairs stop nobody. A charge on a window pane or on furniture may hang in the air when only that part breaks. A burnt-out tower can leave a stump when it was hit high up.
- **Numbers.** The prices of the upgrades and what the operations ask for silver and gold are estimates. No person has tried them.
- **Gamepad.** Tested with a simulated one, never with a real one. It only vibrates in Chrome.
- **Fire and smoke.** Large flames close by show a grid of dots while the resolution is reduced, and black smoke comes as single balls.
- **Sound and music** were measured, not heard. With the map open, loops hold their last level.
- **Simple renderer.** Its night and its flood were seen in test pictures only, never in a browser. String lights, coaster timber, track and pylons are solid boxes there, and it leaves the overhead wires out.
- **Low quality.** The beams of headlights pass through houses.
- **Graphics cards** that cannot hold a texture of 6144 pixels have no fallback for the light map of the whole world.

### Earlier engineering ideas

- Possible experiments include drawing the far shores in fewer calls and reducing the number of loose bodies in a tornado. The old 0.11.0 measurement attributed 96 extra draw calls to the shores.
- `protectCrew()` in `dispatch.js` searches in a circle that grows with the speed of the vehicle, without a limit. The freeze of the flood came from a loop of this kind.
- `watch()` in `refinery-fire.js` may pay the player for a tank that sank into a crater of the soldiers.
- `idea/quicker-loading` omits colliders during the first hidden loading steps. Its performance benefit is unmeasured. The older `idea/rain-spray` approach can miss cars starting to move. Keep these experiments separate from `main`.
- `press()` in `tank-ram.js` is a third near-copy of `crushCar()`.
- `texSubImage2D` took 1.5 s of the first loading in one Firefox run and 0.13 s in another. The cause is unknown.

### Older ones

- **Buildings.** Seven towers have no way onto their roof (six with spires, one with the helipad). Rooms behind a hole in a front appear only from about 3 m away, and a tower hit from afar shows painted desks until the player comes near. Torn partitions show faint vertical seams. No dust or creaking inside while the house is hit.
- **Ambulances.** At the western bridge one that arrives and one that leaves can block each other. The one that arrives then gives up without anybody getting out (3 of 12 runs), and another one comes later. The stretcher can pass through a corner or the open door, and an ambulance that leaves can wait up to 20 seconds behind cars.
- **Army.** Soldiers sometimes take a detour of about 25 m to their cover. They have no grenades.
- **People.** From afar heads are coarse, and the edges of hoods are ragged. Bodies that lie close together pass through each other. Nobody freezes or kneels beside a body. At most 24 falls are calculated at a time, the rest play a scripted fall.
- **Vehicles on their way in.** The last ones of a column can queue in the last street, and a fire engine can stop short of its fire behind army vehicles. The road from the north tunnel into Northbank is solid ground and cannot be cut.
- **Driving.** Turning the head quickly towards a wall pulls the camera in at once. All windows of a car break together. `craft.carry` in `drive()` (`pilot.js`) adds nothing for cars, because their heading only changes in `arena.step()`. The view follows by the slower easing in `pilot-car.js`.
- **Map.** A landing craft at the edge of the map can hide under the mark of a moored ship.
- **X.** When a jet flies almost straight over the player, the crosshair trails it by up to 9 m for less than half a second. `KEEPS_UP` in `player.js` limits the turn, so that the view does not whip round.
- A collapse is the heaviest moment. The processor, not the graphics card, sets the frame rate then.
- With **Quality** set to High instead of Auto nothing is eased, so Firefox can fall to about 30 FPS for some seconds after a large collapse.
- Boats that are frightened speed up or stop, but never turn. Swimmers cannot be hit.
- A roof spire that stays on a small falling remnant can swing much too fast and throw its pieces (`splitCrown()` in `block.js`, `shedRoof()` in `roof-support.js`).
- The simple renderer (no WebGL 2) has neither the lighting looks and photographed skies nor rooms, smooth bodies and the heat picture. It draws people from simple parts.
- The lighting pass is at the sixteen-texture limit. A new sampler there needs a shader rework.
- Tile sizes in `public/art/pbr/manifest.json` are not marked as measured or estimated.
- Carried over from 0.7.5, not rechecked: joint seams, a patterned pedestrian fade, the shoreline limit on sliding bodies, simple spray plumes, approximate rubble cover and prescribed initial pier motion.
- Browsers and graphics cards differ. The e2e and GPU tools need a quiet machine, and results from one card do not carry to another.

## Engineering context

The project uses Node.js 22.12+, Vite 7, Three.js 0.180 and Rapier 0.21. See the [source guide](source.md#source-guide) before editing.

| Command | Use |
| --- | --- |
| `npm ci` then `npm run dev` | Install and run the development server on loopback. |
| `npm test -- test/melee-models.test.js` | Example targeted test. |
| `npm test` | Full serial suite with a limit of 1.5 GB of JavaScript memory per process. |
| `npm run replay` | Two-shot collapse and neighbouring damage against stored measurements. |
| `npm run check:collapse` and `npm run check:walkers` | Run separately: collapse trials and street activity. |
| `npm run stress` or `npm run stress -- --long` | Five or fifteen simulated minutes without rendering. |
| `npm run build` | Generate `dist/` and `Faultline.html`. |
| `npm run audit` | Rebuild `reports/Faultline-audit.html` from saved evidence. Does not remeasure. |

The earlier freeze coincided with a test failure that printed a huge cyclic physics object. Keep logs bounded and avoid running several heavy checks together. The long simulation is evidence about physics and memory only, not about frame rates. If the player reports a slowdown, check their renderer and live FPS before attributing a cause.
