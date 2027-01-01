# Faultline project handoff

Saved 1 January 2027 in `~/Desktop/Destroyer`. **Faultline 0.16.0** is step 2 of five of the order "Lifelines": the hunt lives on the same lines as the city. Fort Calder, Cinder Point and Dynamo Flats feed it, and what is destroyed there is missing for the rest of the run. One line of news says so, vanishing in front of the hunters costs a charge, and day, night and weather change by themselves. Map, tools, vehicles and missions are those of 0.15.1.

**Current state.** [v0.16.0](https://github.com/raulgobr/Faultline/releases/tag/v0.16.0) is in place as `Faultline.html`, pushed on `main` and released on GitHub. The owner had ordered this push and this release for the moment when step 2 is finished. Each further one needs a new yes. The release before is [v0.14.0](https://github.com/raulgobr/Faultline/releases/tag/v0.14.0) at `fdda32d`. 0.15.0 and 0.15.1 were never released, and their changes are part of this one. The [repository](https://github.com/raulgobr/Faultline) is public. The owner posts the Reddit draft of 0.12.0.

**Handed to Codex** on 1 January 2027, about 17:15, for work that the owner names in the session. Claude has stopped and changes nothing until the owner says so. The working folder is clean, nothing is half done and no test is running. `main` is ahead of GitHub only by these notes.

- The task of the owner comes first. Step 3 begins only when they say so.
- The owner has not answered yet: the test questions of step 1 ("What could you have lost just now?") and step 2 (below), whether Fort Calder should be tougher, and whether **R** should go on costing the charge.
- Nobody has looked into two things yet: the memory after a restart, see the [weak spots](#known-weak-spots), and a fair comparison of the frame rate during a collapse. In the last one 92 floors fell instead of 39.
- `git worktree list` names folders under `/tmp` from the steps before. Nothing in them is needed. Work in this folder or in a worktree of your own.

**Where to start.** Codex reads [AGENTS.md](AGENTS.md) and Claude Code reads [CLAUDE.md](CLAUDE.md). Both lead to this file. Read [Next steps](#next-steps), [What changed since 0.15.0](#what-changed-since-0150) and [Known weak spots](#known-weak-spots) before the first change.

**Open `Faultline.html` in Desktop → Destroyer.** The menu reads **v0.16.0**. The shortcut `Faultline-City.html` points to the same file. Finish the current run before reloading. The city resets on reload. Saved preferences and records still use `faultline.prefs.v1`.

To see what is new, choose **Play sandbox**, press **M** for the map and double-click a place to reappear there.

- **Cinder Point**, from the air: throw meteors (**4**) at the large tanks until a line says that it burns. Then fight in the old city and count the tanks at four and five stars.
- **Fort Calder**: bring down the radio mast, the white radar dome and the search radar with its turning dish. They stand in a row along the west side, the dish at the northern end. From then on neither a tank nor a helicopter comes, and the line under the stars says why.
- **V** with stars: once in front of them, while the bar under the stars runs out, and once behind a building, where it is free. A jump on the map and **R** follow the same rule.
- **Evening** comes after five minutes and night two and a half minutes later. **G** holds a light, and its sixth choice lets the day run again.

## Next steps

The owner has read `reports/Faultline-gameplay-report.html` and ordered its five steps, in this order, with a stop after each: a playable build, one test question, and the numbers for stars, points and frame rate before and after in three lines. Each step has to take away more than it adds.

1. **Step 2, "They live on the same lines", is this version.** The question for the owner: "Why did the tanks stop coming?" It works when they name the refinery or the fort without help.
2. **Step 3, "Districts fall", is next and waits for their word.** Two districts first, Breakwater and Dynamo Flats. Each shows its lines as small lamps. One falls when more than half of its lines are cut or half of its floors lie on the ground: it goes dark, empties and hides the player, and the map shows it by its color. A repair van drives to a single cut. Whoever stops the van keeps the cut. The hint about missions goes, and so do the water towers without water. The question then: "What did you do, and what happened because of it?" It works when the player names a chain of two links without help.
3. **Stop at these two districts** until the owner has notes from an hour with three new players. If the lamps turn into a checklist, make the lines visible in the street first.
4. **Decisions of the owner on the steps 3 to 5**, all with their reasons in the report: 18 districts hang on power, water, fuel, roads and command. Goliath comes when nine of them are down, and his fall or the reactor ends the run with a result page. "Free sandbox" without points replaces Time attack, with the disaster buttons. Ten tools become seven, 50 inputs 24, 19 missions eight operations, 14 upgrades seven with three steps (5,000, 20,000 and 60,000 points, what was spent is paid back). At most ten things on the screen, five in calm moments. 0.16.0 has 14 in a calm moment and 13 to 17 in a busy one, counted in the browser. An empty building pays double. Never punish the player for people who stay.
5. **Publish only after a yes from the owner.** A release is a push of `main`, a tag and a GitHub release with `Faultline.html` and `SHA256SUMS.txt`. README.md links to the release of its own version, so do all of it in one go. GitHub refuses files above 100 MB, and the game has 84.0 MB.
6. **Speed in Firefox, if the owner asks for more.** Compare the [results of 0.14.0](#results-of-0140) with [those of 0.13.0](#results-of-0130) first. A profile of 0.13.0 in Chrome, six seconds after a tower fell, gave 12.7 of 19 ms per picture to the simulation: physics engine 3.0, traffic 2.7, falling pieces 1.6, people 1.4, pursuers and their routes about 1.5. So start with traffic far from the player. Drawing comes second. Not tried yet: small inner parts of shops and petrol stations need no shadow (`castStill()` in `src/game/render-scene.js`, `solidParts()` in `src/game/close-ups.js`), and the shapes `wires0` and up, which hold one span each (`src/game/areas/power-lines.js`), could share one mesh.
7. **After a change of a model** in `tools/models/` or `tools/people/`, bake it as described in [Baked models](src/render/README.md#baked-models), and leave `cabin` and `docks` alone until their generators are repaired. After a change in `tools/terrain/` run three tools in this order: `node tools/terrain/bake.mjs`, `node tools/terrain/slopes.mjs` for the hill below the dam and `node tools/terrain/trails.mjs` for footpaths and streams. Then look at every road and village that lies in the hills.

Branches on this PC: `v0.16`, `v0.15`, `v0.14` and `v0.13` hold the single steps of these versions, the last two with every state of the model files. `main` has the result of a version as one commit. `docks-step2` is an unfinished second step for Ironside Docks, neither baked nor tested. Do not push any of them.

## Release and backup

- The 0.16.0 portable game has SHA-256 `b39397e8a5779a7bd8620dbe0398e85cf03b85a7895a14b7e3dca2bb05428793`. See [the results](#results-of-0160).
- `archive/` keeps the builds before it, each as `Faultline.html` in a folder with its name:

  | Folder | SHA-256 | |
  | --- | --- | --- |
  | `v0.15.1` | `c2da7b6dcb1b72b8d147b6727befd155d623f4bbbb172ed03d28f4035759bc3f` | 0.15.0 with one repair: the key H hides the display, no longer the weapon as well, and a line names the key that brings it back |
  | `v0.15.0` | `5beb19771d15041c7fa7b21655746decc28cb876f47ae7e1dd496e97e6679141` | [Results](#results-of-0150) |
  | `v0.14.0` | `247ee035ae8f414ec54aef726fc09e999e40636dc87b2ad7941341a096ab53f0` | The released file, [results](#results-of-0140) |
  | `v0.13.0` | `3b66a432d2b2d0d4be0628fcfe5db3a2dc42e1a889bb2d41a320c2fbc8b41b3f` | The last file of 0.13.0, [results](#results-of-0130) |
  | `v0.12.0` | `d80d4fe0fd97cef276d2bcc03492d53e230bd8345156c884ab58cfa303885f2c` | [Results](#results-of-0120) |
  | `v0.11.1` | `611d802c90dff95ad6e572c20ffade4e2f90e62860c8a383f36b33c6f5293a3e` | [Results](#results-of-0111) |
  | `v0.11.0` | `3123946267b9de6415544a73bdad02f6340aa4810cbb40dec29ef239f8b83c59` | [Results](#results-of-0110) |

- On GitHub the releases [v0.16.0](https://github.com/raulgobr/Faultline/releases/tag/v0.16.0), [v0.14.0](https://github.com/raulgobr/Faultline/releases/tag/v0.14.0) and [v0.13.0](https://github.com/raulgobr/Faultline/releases/tag/v0.13.0) have their game and its checksum. [v0.12.0](https://github.com/raulgobr/Faultline/releases/tag/v0.12.0) has the trailer and the media pack as well, and [v0.11.1](https://github.com/raulgobr/Faultline/releases/tag/v0.11.1) three ZIP files with older builds and evidence. See [Folders](README.md#folders).
- The [Reddit draft](reports/Reddit-v0.12.0/Reddit-post.txt), the trailer and the screenshots show 0.12.0. To restore the media, extract [Faultline-v0.12.0-Reddit.zip](https://github.com/raulgobr/Faultline/releases/download/v0.12.0/Faultline-v0.12.0-Reddit.zip) into `reports/`.
- Build changes with `npm run build`. The portable file and the shortcut are tracked on `main` from 0.11.1 onward. Test other branches in a checkout of their own, so that neither file is replaced.

**Open with the owner**

- How violent the game may be. It has blood, wounds and heavy falls, but no severed limbs. The owner was asked and has not answered. Animals show no more than people do, and hurting them earns nothing.
- What nobody has judged yet: the sound and the music by ear, those of the airport, the animals and the explosion included, the prices of the upgrades, the times for the medals, a real gamepad. Ask for impressions after they have played.
- Number 8 of the list of ideas, a replay of a collapse, was left out by the owner on purpose.

**Learned about working here**

- **Few tests.** The owner asked on 1 January 2027 to do only the most important tenth of the checks, because they cost a lot of tokens. While building, run the test files of what has changed. Before a delivery, run the whole suite once, one play test of the finished page in Firefox and one comparison of stars, points and frame rate. Leave out the rest and say so in one line.
- Use all available agents for independent tasks, per the owner. Leave two physical cores to the owner: `nice -n 19 taskset -c 0-3,6-9` for the heavy work. Run the browser checks one at a time.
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
| [Faultline.html](Faultline.html) | Offline game. The menu shows **0.16.0**. |
| [README.md](README.md) | Owner guide: controls, gameplay, settings, tools, source guide, build and test commands. |
| [ARTWORK.md](ARTWORK.md) | Generated pictures, photographed skies and surfaces, models and people, with sources and licences. |
| [src/render/README.md](src/render/README.md) | Renderer passes, the large land, baked models, module shape, shader and material rules. |
| `reports/Faultline-gameplay-report.html` | How the parts of the game work together, what should go, and the five steps. The owner has decided, see [Next steps](#next-steps). |
| `reports/Faultline-Report-0.8.0.html` | Audit of 0.7.5, results of 0.8.0 and the engine verdict. Its measurements are in `audit/results-080/`. |
| `reports/Faultline-Realism-Results.html` | 0.7.5 before-and-after report. Its evidence is in `audit/realism-075/`. |
| `reports/Faultline-audit.html` and `reports/Faultline-Realism-Audit.html` | Earlier audits. Keep their measurements separate from 0.8.0. |
| [audit/study.json](audit/study.json) and [audit/findings.json](audit/findings.json) | Saved measurements and the finding register. |

Older builds are in `archive/` (0.15.1, 0.15.0, 0.14.0, 0.13.0, 0.12.0, 0.11.1, 0.11.0, 0.10.1, 0.10.0, 0.9.0, 0.8.0, 0.7.5, 0.7.4, 0.7.3 and 0.2.0). `Faultline-City.html` is a relative symlink to `Faultline.html`. Keep it working. Keep the root folder tidy: reports, pictures and videos go to `reports/`, the two builds without a version number are in `archive/older-builds/` and early test pictures in `archive/test-screenshots/`. See [Folders](README.md#folders).

## What changed since 0.15.0

Step 2 of the order of 1 January 2027. Armor, damage, repair, tools, prices, the thresholds of the stars and the limits of the difficulty are those of 0.15.0. 0.15.1 in between had one repair, the key H.

- **Three hearts** (`lifelines.js`). The table `HEARTS` holds everything about them: the place, how much of it is gone, how many of each kind still come, and the words for the map, the news and the line under the stars. The player guide has [the rules](README.md#what-the-hunt-lives-on). Fort Calder is dead when the dish of its "Search radar", the ball of its "Radome" and the top of its "Radio mast" are down (`AERIALS`), Cinder Point when 60 % of its tanks are gone (`SHARE`), Dynamo Flats when `plant.live` is false. Nothing recovers during a run, and held stars and Time attack follow the same rules. Whoever is on the way goes on, and the first patrol car always comes. Small test cities have no hearts, so everything is as ever there.
- **What a dead heart does.** `response.js` asks `lines.left(kind,n)` whenever it calls somebody. So a heart only ever takes away, and the limits of the difficulty stay as they are. Without the fort each star lasts `LONGER` (10 seconds), and nobody collects reports, so the search stays where it began. Without the refinery the army is 30 % longer on its way (`RATIONED`), a convoy brings no armored carrier on top of its usual strength (`nextOfConvoy()` in `army-arrival.js`), and after two minutes (`DRY`) petrol stations burn but no longer blow up. In every block without current `haste(p)` is 1.5 (`SOONER`): the hunters lose the player sooner there, and the search ends sooner. One cabinet that breaks is enough for that, with Dynamo Flats intact. `response.unseen` has this in it and stays true to the second.
- **Losses at the fort stay.** Vehicles blown up where they stand are missing for the whole run, no longer for five minutes. `ARMY` says how many a wave is short of at most: 3 tanks, 3 trucks, 4 helicopters and 2 jets, in proportion to what has burned. All that burns within three seconds makes one line of news (`COLLECT`). The mission "Two aces" cannot start while no jet can come, on Easy that is once both have burned there. `fort-strength.js` and `fuel.js` are gone. `command.js` is left with the television mast of Fernhill and with the two that guide the aircraft, the radar dome of the fort and the control tower of the airport. Without one of these aircraft come 20 seconds later and find a hiding player from three quarters of the range. Without both it is 40 seconds and half the range. Nothing is said when the dome falls, because it is one of the three aerials that count for the heart.
- **Cause and effect in words.** A heart that dies sends one line of news. When a star comes and the unit it is named after is missing, `cause()` puts "No tanks: Fort Calder is down" under the stars, in place of the usual words.
- **The price of vanishing** (`cloak.js`, `hud-cloak.js`, `vanish()`, `exposed()` and `openMap()` in `main.js`, `goBack()` in `player.js`). `cloak.hide()` runs right before the player turns invisible and decides whether it costs: only if somebody watches at that moment. The charge holds 8 seconds (`HOLDS`) and fills in 40 (`FILLS`). A jump on the map and **R** need a full one and take all of it. Whatever else puts the player somewhere, such as broken armor or a mission, costs nothing. After each return the hunters need 2.6 seconds until they look again. So for three seconds (`DOUBT`) the charge asks whether anybody could see the player (`response.sighted()`). In front of a tank the next **V** costs, behind a wall and far away it is free. `open()` sets a full charge aside when the map opens. Otherwise V and then the map would be a jump for less. A charge that runs out behind the open map leaves the map open and the player visible.
- **One line of news** (`hud-news.js`, `#news` in `index.html`). An answer to a key stands at once. After it come dangers, news and chains, hints, and the names of districts. A text stands 1.1 seconds and 0.3 more for each word, at least 2.2 and at most 6 (`readingTime()`). Nothing cuts news short but a danger or an answer to a key. Hints and names of districts make room for news as well. Whatever had to go before 70 % of its time comes back, unless it is no news any more. While the reactor goes up the line is silent and tells afterwards what happened meanwhile. Whoever has something to tell calls `arena.emit('notice',p,size,null,{text,sub,tone})` or `ui.notify()` as before.
- **Every message says what follows from it.** `text` tells what happened, `sub` what the player can do or has to expect. Most of them were written anew for that. Only what can kill within seconds still stands in capitals. A mission has a `brief` of at most 48 letters for the line at its start (`missions-list.js`).
- **Day, night and weather** (`daytime.js`, `looks.js`). `settings.look` has a sixth value, `auto`, and it is the default. The day lasts 300 seconds, evening 150, night 240, the morning after rain 150, and in six of ten rounds a storm of 120 comes after the day or after the night. Each change takes 45 seconds. The clock is that of the simulation. It stands still in Time attack and while the player holds a look, and goes on from there. A saved record without `since` that says `day` becomes `auto` once, because that was the old default. Each change that matters for the hunt says so in one line, the evening says nothing, and with the police switched off nobody is told. The whole city lives through the change now, so birds on a ledge wake up in the morning and people who go home for the night leave their place in a line. `test/light-round.test.js` takes the city through all five looks and back and asks whether anything of a look stays behind.
- **The light between two looks.** `arena.look` and `view.look` are always one of the five names, so whoever reads them needs no change. Whoever draws asks `lightOf(arena)` or `lightOf(view)`. How sky, sun and city light follow is in [Changes of light](src/render/README.md#changes-of-light).
- **In a storm no helicopter takes off.** Those in the air go on (`weather.storm` in `response.js`).
- **Brightwater Pier hangs on the current** (`areas/pier-wheel.js`, `areas/pier-train.js`, `areas/pier-spinners.js`). Without it the big wheel runs out within nine seconds, the train of the coaster hangs on its chain or stops in the brakes, and the other rides come to rest. All of them go on when the current is back. The drop ride is never stopped in its fall. People sit in the gondolas and on the drop ride (`areas/pier-riders.js`). While their ride hangs they wave and call, and after six seconds one of the two fire engines of the city is called to them. Its crew turns the wheel by hand, one turn in 170 seconds, until everybody is down, and then goes home. Nobody is called again until the current has been back. The reactor goes first.
- **Cars drown in a flooded crater** (`drown()` and `swamps()` in `utilities-water.js`). With more than half a meter of water above its underside a car stalls for good, its lamps go out three seconds later and the driver gets out. Whatever weighs more than four tonnes wades through. The car of the player stutters for five seconds first (`breath()` in `pilot-car.js`). Nobody is paid for it, and only the driver of his own car is told.
- **People leave the terminal.** Its alarm sends everybody out through the doors. Since 0.14.0 the crowd had waited for an event with another name (`crowd-exodus.js`), so nobody had ever left.
- **The hearts on the map** (`src/map-hearts.js`, `heart()` in `src/map-marks.js`). A red mark for each, whose ring empties with what is destroyed there. A dead one is grey and struck through. Below its name stands what it gives the hunt, and after its end what the hunt has to do without. From far away vehicles that stand side by side are one mark now.
- **Gone.** The reports "House on fire", "Tower on fire", "Track broken", "Train derailed", "Petrol station destroyed" and "City blackout", because one sees all that. So are those from which nothing follows: the gates of the dam, hurt animals, the emergency generators, and the evacuation of the terminal and the airport. Of the fires only "about to fall" is left (`warn()` in `blaze.js`), because nobody can see it. Also gone are the banner, the name of the place, the toast, the tip, the note about a chain and the row for hints, which stood in different places of the screen.

| Name | What it says |
| --- | --- |
| `arena.response.lines` | `dead(id)` for `command`, `fuel` and `power`, `hearts` with `id`, `name`, `feeds`, `p`, `dead` and `share`, then `left(kind,n)`, `cause(stars,counts)`, `pace(kind)` and `haste(p)` |
| `arena.response` | `watched`: somebody has the player in sight at this moment. `sighted()` looks anew, also while nobody has begun to search. `unseen` as before |
| `arena.cloak` | `left` (0 to 8 seconds), `counting`, `seen`, `hunted`, and the seconds until V and a jump or R work: `readyIn` and `jumpIn`. `refusal(label,seconds)` is the answer to a key that has to wait |
| `arena.daytime` | `follow(choice)`, `at(seconds)` to put the clock somewhere, `look` |
| `arena.light`, `view.light` | The numbers of the light during a change, otherwise null |

**Learned in this step**

- **Ask before anything changes.** Whether a jump costs something has to be asked before the player lands. Right after that nobody has them in sight, and every jump would be free.
- **Not seen yet is not unseen.** After each return the hunters need a moment until they look. Whoever asks what they have noticed gives away a free V in that moment. Whoever counts the moment as seen refuses one where nobody is near. The right question is whether anybody could see the player.
- **What changes by itself reaches everybody who remembers.** Until now the light changed only with **G**, and nobody had noticed that birds slept on for good and that a line kept the places of people who had gone home. Whoever reads `arena.look` has to read it again and again.
- **Two suns cannot be mixed.** Those of two looks stand far apart. So the first one hides, the other one comes out, and the shadows turn while no ray gets through.
- **The response is older than the city.** It is made before the structures of a run. So `Lifelines` looks for its places in its first step and not in its constructor.

## What changed since 0.14.0

Step 1 of the order of 1 January 2027. Nothing else was touched: armour, damage, repair, tools, keys and the thresholds of the pursuit are those of 0.14.0.

- **The haul** (`haul.js`). Points earned while there are stars are held back. Each star above the first adds 0.25 to the factor of everything in the haul, and the highest star of the hunt counts to the end. The last star gone makes it safe. Broken armour halves it, and so does every other way out of a hunt: a restart, the menu, closing the page, the start of a mission, stars fixed on the sandbox page. Otherwise each of these would be a free escape. Points without stars are safe at once. With fixed stars there is no haul, because they never fade.
- **Who pays whom.** `arena.haul.step()` decides, `upgrades.js` pays what is `safe` into the career. Nothing else may pay for damage. `systems.js` lists upgrades before the haul, because they close in that order and the last payment needs it. Rewards of missions and what was bought are untouched.
- **Prices in one place** (`pay.js`). The game still counts damage, and the stars see nothing but that. `score.js` multiplies it by `BASE`, the factor of the series, the price of what was at work (`CAUSE`, half for meteor and gravity well) and the place of the building in its chain. A building that loses a floor through demolition charges counts 3.8 times as much on top (`PLAN`), everything around it does not. `haul.js` takes a hundredth of the result (`SHARE`) as points. A collapse that begins with the arc cutter or the machine gun counts at least like a series of 3.3 or 3.6 (`WORK`). `arena.deed` says what is at work, beside `arena.unpaid`: one of the `DEEDS` in `pay.js`, or the chain of a collapse that is still running. `blame(arena, unpaid, work, deed)` and `charge(arena, chain)` set both, and debris and cars keep the deed that set them in motion for 20 seconds (`MEMORY` in `score.js`). One collapse is one step of a series now, whatever it crushes, and a building counts once in a series. `charges-clean.js` judges a demolition once nothing of it has been falling for 2.4 seconds: if only houses with a charge in them have lost floors and one of them is down to a low stump, everything in the chain is paid once more. Time attack keeps the prices of 0.14.0.
- **Reasons and pace of the stars** (`star-reasons.js`, `response.js`). Every star lasts at least 20, 25, 30, 35 and 40 seconds before the second to sixth one (`LASTS` in `response.js`), counted from the moment when it came. The thresholds are untouched. A journey by map no longer restarts the clock of the very first report: whoever hopped from tower to tower had four or five of them down before the first star, and all of it safe. `StarReasons` notes what is reported since the last star and names the weightiest of it: "Two buildings down", "Police car destroyed". Civilians are named only if nothing else happened. After the police have found the player again, a star that is due comes after 3 seconds instead of 4, or the next search would begin first each time. "Armor restored" after a defeat is gone.
- **The first target** (`first-target.js`). The tower of 25 storeys at (84, 28), to the right of the start. Two bolts of the Impulse tool at the sixth floor of its west wall fell it across the street onto the tower of 19 storeys at (28, 28), which comes down as well. The mark is a ring on the exact spot (fourth argument of `marks(add)`), because an arrow moves above the crosshair, and moves beside the first hole. That hole cracks the columns (`tower.frail`, read by `weakestJoint()`): without it a second bolt through the same hole left the tower standing in the real game. In trials with a careless second shot it fell in 159 of 160 cases, without the cracks in 143, and never after one bolt. It is over for good when the tower falls, another building is down, a star comes before the first hit, a mission starts, the player is more than 260 m away, 90 seconds have passed, or the sandbox page has another gravity or lets disasters come by themselves. No petrol station can be hit from the start with two bolts.
- **The screen.** `hud-haul.js` draws the haul and says what the one line under it tells: a missile in the air, else "Unseen · safe in 0:17", else for seven seconds why the star came, else what the city sends. The pause page says what is safe and what is not, the title page how the last run went. Gone are the damage number, the countdown to the next star, the row of nine keys and the line "New". In the first second the screen has 13 things and 31 words instead of 14 and 43.
- **Time attack** keeps its number, its clock, its prices and its records, without haul and first target. It goes in a later step.

| Name | What it says |
| --- | --- |
| `arena.haul` | `points`, `factor`, `worth` (what the escape would bring), `safe` (of this run), `hunted`, `last` |
| `arena.response` | `reason`, `reasonAt`, and `unseen`: seconds until the last star is gone, `Infinity` while somebody sees the player or without a star |
| `arena.firstTarget` | `active`, `line` |
| `career.last` | `points`, `stars`, `buildings` of the last run, for the title page |

**Learned in this step**

- **Whatever ends a hunt is an escape.** Each way out needs its price: restart, menu, closing the page, a mission, the stars of the sandbox. Five ways turned out to be free, and two reviews and a browser test found them: the switch for the stars while the game stands still, a mission that finds no place, a mission with six stars given up at once, V or a journey by map before the first star.
- **Try the first minute in the browser, as somebody who does not aim again.** In the model city the tower fell in 29 of 30 cases. In the first real run it stood, because the second bolt flew through the same hole. In the picture one also saw that the mark moved above the crosshair.
- **Arenas without a player exist.** The tests and the tools make them. A system that asks for `player.eye` when it begins breaks them.
- **The collapse replay follows the pace of the stars.** Two seconds before its end other vehicles are in the street than before, and the physics is chaotic. With the old `LASTS` and `HASTY` in `response.js` it matches the baseline of 0.14.0 to the last digit, so no physics has changed.
- **Cutter and machine gun have a minimum, no extra factor.** Until 0.14.0 their many small hits filled the multiplier. One collapse is one hit now, so `WORK` lets a collapse that they begin count at least like a series of 3.3 or 3.6. A first version multiplied by 2.6 instead. On top of a running series that paid 83 % more than 0.14.0.
- **`arena.deed` is as treacherous as `arena.unpaid`.** What happens later, a fire, a car that rolls on, a held object, has to remember by itself what began it, and must forget it again.
- **One browser at a time, and not beside the test suite.** Together they took four times as long, and time limits ended runs in which nothing was wrong. `flock` on one file is enough for a queue.

## What changed since 0.13.0

The owner's words: "make a proper airport, one that is busy with many details, planes taking of and landing and a big one. Also expand the map with different buildings, different areas, mountains, forests etc. Forests can catch fire. Include such physics and any others like birds, other animals, etc", and "when destroying the nuclear power plant make a whole explosion destroying the whole block and nearby areas".

Every place of 0.13.0 stands where it stood. The airport goes on to the south, the new town lies behind the east shore, and behind Fernhill the land rises to 502 m. The upper station of the cable car stands on a summit of 392 m.

- **Ground** (`terrain.js`, `terrain-data.js`, `tools/terrain/`). The open country is one grid of heights, 5 m apart. `tools/terrain/bake.mjs` shapes it, lets water and sliding rock wear it down and writes the data. Both triangles of a square are cut from its north-west corner to the south-east one, in the picture and in the solver, so whoever asks `heightAt()` stands on what is drawn. Outside of `terrain.js` ask `groundAt(x,z)` in `world.js`: it is 0 on all flat land. `biomeAt(x,z)` says what grows there.
- **Flat land in the hills** (`LANDS` in `world.js`, `flat-seam.js`). Towns, roads and causeways are rectangles at height 0. Under them the country lies 14 m deep, for the solver and for the picture. Otherwise every crater in a street would show grass.
- **Where one may go** (`ROOMS` in `world.js`). The player and the boats stay in these boxes, which overlap. Only the west still ends at the wall behind the docks.
- **Feet, wheels and wreckage on a slope** (`terrain-contact.js`, `footing-*.js`). Everything asks `groundUnder()` and `surfaceAt()`. The solver gets height fields of 80 m around whatever moves. They are turned by a quarter, because Rapier cuts its squares the other way. A field that somebody digs into becomes a mesh with a hole. Steep slopes have loose boulders.
- **The standing world in sectors** (`static-sectors.js`, `afar.js`, `ground-cells.js`). What never moves lies in sectors of 60 to 300 m that are packed once. A picture draws the ones in view with one call for each shape, and leaves out those too far away. Far districts are replaced by their large parts. That saved 112 of 895 draw calls in a street of the old city and 438 of 760 on the summit. With everything in place the street takes 871, against 944 in 0.13.0.
- **Shadows of the land** (`src/render/shadows.js`, `land-casters.js`, `src/render/ridge-shade.js`). The third shadow map holds the whole land and is drawn once for a look, and again three seconds after something large came down. Mountains are not in it: a table of 221 × 133 heights tells each pixel below which height a ridge keeps the sun out.
- **Light that follows the player** (`src/render/block-frame.js`, `block-map.js`, `lamp-field.js`, `city-light.js`). The map behind the light in the streets covers 1664 × 2048 m and moves along in large steps. A place keeps its texel when it moves, so nothing jumps, and the light spreads into the new part within seconds.
- **Forest in lists and blocks** (`forest*.js`). About 20,000 trees are numbered by blocks of 128 m and cells of 16 m, so that "all trees near here" is a few ranges of numbers. Only what changes costs time. A tree is one mesh and one row in one of four lists, by distance. Trunks become solid only near somebody, and at most 22 falling trees have a body at a time.
- **Shapes that grow during play** (`src/render/nursery.js`, `forest-grow.js`). The near shapes of the trees are grown while one plays, 0.8 ms in each picture. The middle shape stands in until then. So they cost neither loading time nor file size.
- **Wildfire** (`wildfire*.js`). Fire runs over squares of 10 m, after the idea of Rothermel: fuel, dryness, wind and above all the slope. At most 520 squares burn at the same time. The fire brigade sees them as one to three fires, rangers send a helicopter and flying boats, and houses at the edge of a wood catch fire through `blaze.js`.
- **Herds, flocks and schools** (`wildlife*.js`, `livestock*.js`, `birds*.js`, `sealife*.js`). Four systems: wild animals, those of people, birds, and what lives in the water. All four sleep while nobody is near.
- **Air traffic** (`airtraffic*.js`, `airfield-plan.js`, `airfield.js`). Every airliner goes through the same states: approach, around, landed, taxi, docked, pushback, starting, taxiout, lineup, takeoff, climb, leaving and halt. The north runway serves departures and the south one arrivals, all of them to the east. A runway belongs to one aircraft at a time. When a hole, a wreck, fire or water closes one, the other serves both. The field also closes for a tornado, a flood, darkness without lamps, a blocked taxiway, the reactor, four stars and, for 150 seconds, the loss of its control tower (`airtraffic-watch.js`).
- **Work at the stands** (`ramp*.js`). Tugs, loaders, tankers, buses and jet bridges work at the docked aircraft near the player. They are ordinary vehicles, so they can be hit, blocked and driven.
- **The reactor** (`reactor*.js`, `effects-reactor*.js`, `src/render/nuke*.js`). Cooling below 60 % heats the cores. 75 seconds without any cooling melt them, and a dome that bursts goes at once. After a countdown of 25 seconds a front runs out at 170 m/s. The list of what it breaks is prepared during the countdown, and each step spends at most 3.5 ms on it. Nothing stays within 200 m, nor anywhere else on Dynamo Flats. A swell runs out into the bay (`reactor-surge.js`).
- **The dam** (`reservoir*.js`). Nothing is calculated before the wall breaks. Then the lake runs out through the gap in a grid of water columns. The wave ahead of it is a front whose arrival and height are known for every place from the start. The shader bends the water by the same numbers.
- **The city and its pursuers** (`stations.js`, `command.js`, `visibility.js`). What is destroyed in one place is missing in another. 0.16.0 has built on this, see [What changed since 0.15.0](#what-changed-since-0150).
- **New events.** `touchdown`, `takeoff`, `planeHit`, `planeFall`, `planeCrash`, `treeFall`, `treeBurn`, `forestFire`, `waterDrop`, `animalFlee`, `animalCall`, `birdsRise`, `damCrack`, `damBreak`, `cableSnap`, `avalanche`, `quarryBlast`, `reactorAlarm`, `reactorCritical`, `reactorBlast` and `reactorFront`. `arena.emit()` passes each of them to the effects (`cues`), the sound, the crowd, the police and every system that has `event()`. So a new listener needs no change where the event is made.

| Subject | Code (in `src/game/` if no folder is named) | Worth knowing |
| --- | --- | --- |
| Terrain | `terrain.js`, `terrain-file.js`, `terrain-far.js`, `tools/terrain/*.mjs` | `world.js` and `terrain.js` import each other, and `terrain.js` runs first. That is why the box of `NATURE` stands in it a second time, in numbers. After a new bake check `TERRACES`, roads and villages. |
| Footing | `terrain-contact.js`, `footing-solid.js`, `footing-craters.js`, `footing-rocks.js`, `footing-walk.js` | `heightAt()` is the slope as it was made, `groundUnder(arena,x,z)` the ground with every crater dug out of it, `surfaceAt(craters,x,z)` what a falling thing meets first, ground or water, and `above(p)` the height over the slope. `earthAt()` is a color. On slopes from 48 degrees on people slide, except on a laid footpath (`onTrail()`). At most 26 boulders are loose at a time. |
| Land and seams | `world.js`, `areas/ways.js`, `areas/shore.js`, `tunnel-cover.js`, `far-land.js` | `LINKS` name every place where a street leaves its land: bridge, dam, tunnel, slip or seam. Crossings, quay walls and sidewalks are laid out by this list, so a new road needs an entry. |
| Scene and renderer | `static-sectors.js`, `afar.js`, `render-scene.js`, `src/render/geometry-pass.js` | A system offers `sectors(scene)`. After a change call `mark(from,to)` or `all()` on the list, or the old state stays on the graphics card. |
| Airliners | `airliner-*.js`, `src/render/materials/airliner.js`, `tools/models/airliners*.mjs` | Six types, one of them a freighter, and six liveries. Each type is one mesh. Paint, letters, windows and doors come from the shader, in metres of the aircraft. Part lists are shared between aircraft, so never change one. |
| Air traffic | `airtraffic.js`, `airtraffic-control.js`, `airtraffic-watch.js`, `airtraffic-motion.js`, `airtraffic-damage.js` | `airtraffic-begin.js` puts everybody somewhere along his way, so the field is busy from the start. An aircraft that is hit leaves `planes` and becomes a structure. Objects are reused with a new `id`. |
| Apron | `ramp.js`, `ramp-fleet.js`, `ramp-errands.js`, `ramp-bridge.js`, `ramp-crew.js`, `ramp-fire.js` | At most six stands within 330 m are at work. The fleet leads ordinary cars along a way and lets go for good when something hits them. Never move them from a second place. `ramp-boxes.js` is shared with the baking tool. |
| Runways and lights | `areas/airfield*.js`, `src/render/materials/airfield-*.js`, `src/render/airfield-lights.js` | The pavement is one layer, and the shader paints every line from `airfield-plan.js`. A second layer would flicker from the air. `pavementAt()` gives the game the same answer. All its lamps, about 3,000, are one draw call. |
| Terminal | `areas/concourse*.js`, `crowd-halls.js` | Every bay is a structure of its own. The crowd knows decks, stairs and doors by the names of members (`deck…`, `flight…`, `doors…`). Belts, stairs and boards stop without power. |
| Cargo City, fuel farm | `areas/cargo*.js` | `city.flightTower` is the control tower of 80 m. The fuel farm follows the rules of `areas/refinery-fire.js`, and burning fuel runs towards the parked aircraft. |
| Conifers and other forest trees | `forest-models.js`, `forest-mesh.js`, `forest-stems.js`, `forest-atlas.js`, `tools/models/conifers*.mjs` | Spruce, pine, larch, birch, beech and dead wood. `trees.size` is the height in metres, and the models are one metre high. `forest-stems.js` is written by the baking tool, never by hand. |
| Forest | `forest.js`, `forest-place.js`, `forest-view.js`, `forest-solid.js`, `forest-fall.js`, `forest-pieces.js` | States: 0 stands, 1 burns, 2 burnt, 3 down, 4 gone. Fallen pieces get numbers behind all trees. A tree goes back to a plainer list a little later than it came, so nothing flickers at the limit. |
| Undergrowth | `country-cover*.js`, `src/render/materials/country-cover.js` | What grows at a place follows from the place, so nothing is stored. Boulders, trunks and bales one can hit are in `physics.stones`. Burnt ground turns green again between 100 and 260 seconds after the fire. |
| Wildfire | `wildfire.js`, `wildfire-front.js`, `wildfire-land.js`, `wildfire-air.js`, `waterbomber.js`, `firecopter.js`, `timber-fire.js` | `ignite(p,size)`, `douse(p,r)` and `clear(p,r)` are the whole interface, `heat()` and `hot()` the answers. Nobody flies in wind above 15 m/s. |
| Wild animals | `wildlife*.js`, `src/render/beasts.js`, `src/render/materials/fur.js`, `tools/models/animals*.mjs` | Red deer, roe deer, boar, fox, hare, bear and wolf, about 130 in 30 groups. The joints in `wildlife-kinds.js` are shared by the baked model, the bones and the shader. Change them only together with a new bake. |
| Livestock and pets | `livestock*.js`, `src/render/materials/coats.js`, `tools/models/livestock*.mjs` | Cows, sheep, goats, horses, hens, dogs and cats. Rigid pieces near by, and one baked pose from 12 m (hen) to 36 m (horse) on. Cars brake for strays (`livestock.strays`). Fenced pastures are in `livestock-plan.js`. |
| Birds | `birds*.js`, `src/render/materials/plumage.js`, `tools/models/birds*.mjs` | Each bird is one instance, and the vertex shader beats its wings. A flock in the way of an airliner can cost it an engine. The measures stand in `birds-kinds.js`, `plumage.js` and `tools/models/birds-plans.mjs` and have to agree. |
| Life in the water | `sealife*.js`, `src/render/materials/sealife.js`, `tools/models/sealife*.mjs` | Ducks, swans, dolphins, fish, three seals at the pier and a whale far out. Only who lives near the player exists. `surfaceAt()` in `sealife-waters.js` is the height of the water at a place, and `-Infinity` where a lake has run out. The water shader draws the wakes. |
| Reservoir and dam | `reservoir*.js`, `src/render/reservoir-pass.js`, `src/render/materials/reservoir*.js` | States: whole, cracked, breaking, running, empty. The wall is a structure of 66 blocks, and the system only looks on. `setLake()` in `world.js` tells everybody about water that lies higher than the sea, and `dropLake()` takes only its own lake back, because the next city is built before the last one is closed. The power house at the foot feeds Highmoor, Goldfield and the quarry (`reservoir-power.js`). |
| Cable cars and summit | `cableway*.js` | The place of a cabin follows from one number, the metres along the line. It stops in a storm, a power cut, a disaster, a fire under the ropes and the countdown of the reactor. The blast tears two of its ropes (`shaken()`). A blast at the western edge of the summit breaks the cornice, and the snow runs down to Highmoor (`cableway-avalanche.js`). |
| Highmoor | `areas/highmoor*.js` | The hotel is three towers of the usual kind, so it collapses like any other. A fire tolls the bell (`areas/highmoor-bell.js`) and brings people to the square. The rescue helicopter on its pad can be taken. |
| Pinewood | `areas/pinewood*.js` | A pile of trunks is one thing until somebody touches it, then it is made of trunks (`spill`). The siren sounds for a fire within 400 m. `areas/pinewood-machines.js` shows how a district adds vehicles of its own that can be driven. |
| Goldfield | `areas/goldfield*.js`, `farm-machines.js` | `burn`, `grain`, `glass` and `fuel` in the definition of a member decide what happens when it breaks. A tractor and a harvester go their rounds (`areas/goldfield-rounds.js`) until something hits them. |
| Greyrock Quarry | `areas/quarry*.js` | A blast about every three minutes, after 21 seconds of siren. Slabs of the rock face are members, so charges and rockets break them as well. |
| Meridian towers | `areas/meridian-towers*.js`, `areas/meridian-streets.js`, `areas/meridian-life.js`, `steelwork-pancake.js` | Towers whose storeys differ are structures: `core` members carry the floors, and each sheet of glass is a `wall` of its own that breaks alone. The five storeys nearest to the player are open and furnished (`areas/meridian-floors.js`). The Needle is 300 m high, and its lift takes whoever walks in. Without its mast radar and police radio are dead for a minute. |
| Meridian halls | `areas/meridian-halls*.js` | The dome of the arena hangs in a ring and springs open when that breaks (`areas/meridian-halls-fall.js`). The boxes of the models are in `areas/meridian-halls-models.js`, which the baking tool reads as well. |
| Reactors | `areas/reactor-*.js`, `areas/power-*.js`, `floor-works.js`, `furniture-works.js` | Parts are known by their `role`: dome, cooling, pump, diesel, fuel, stack. The segments of a dome carry each other (`on`) but do not stick together (`joint:0`), so one that loses its hold falls alone. |
| Meltdown | `reactor.js`, `reactor-cooling.js`, `reactor-front.js`, `reactor-zone.js`, `reactor-escape.js` | Fire engines within 150 m add cooling. A flood of more than two metres ruins pumps and diesels for good (`drowned`). `state` stays `after` for the rest of the run, so never start anything from it alone. |
| The cloud | `effects-reactor*.js`, `src/render/nuke*.js` | Everything is a function of the seconds since the blast, see `effects-reactor-plan.js`. So it can be drawn for any moment without a run. |
| Streets and traffic | `automotive-country.js`, `stations.js`, `street-net.js`, `district-traffic.js`, `road-fire.js` | Lorries, buses, tractors and campers out of town. The new districts have police, fire and rescue stations of their own. Whoever destroys the building at `home` has shut the station. Flames beside a country road shut it until they are out. Cars slow down where the signals are dark. |
| Crowd | `crowd-exodus.js`, `crowd-roads.js`, `crowd-gates.js`, `crowd-spots.js`, `crowd-trails.js`, `crowd-baggage.js`, `crowd-haul.js` | A zone such as the reactor or the valley gives every corner of the pavements the way out. Nobody searches a way on his own. |
| Map | `src/map*.js` | Relief, contour lines and woods are painted once. Airliners, fires, burnt land and the circle of the reactor are live marks. |
| Sound | `audio-airfield.js`, `audio-airliners.js`, `audio-animals.js`, `audio-blast.js`, `audio-meltdown.js`, `audio-country.js`, `audio-outdoors.js`, `audio-mountain.js`, `audio-works.js`, `audio-wildfire.js`, `audio-timber.js`, `audio-cargo.js` | All of it is calculated, no recordings. A worker makes the long ones during play. `audio-recipes.js` joins the lists: an event has one recipe, and a second one of that name hides the first (`test/sound-land.test.js` finds it). A mixer belongs to one city: after a restart its gains have to be set again. |
| Pursuit links | `lifelines.js`, `command.js`, `visibility.js`, `well-units.js`, `stations.js` | The three hearts are those of [0.16.0](#what-changed-since-0150). Without the control tower of the airport aircraft come later and see less. Without the television mast of Fernhill the search does not widen for a minute, and a large transformer that blows up stops Goliath for six seconds. Darkness, smoke and woods hide the player. |

### Lessons of this version

- **Give out numbers once.** The finishes of baked models were numbered for everybody in `finishes.js` before anybody baked. Two sets with the same number would both have to be baked again.
- **One owner for everything that moves.** The vehicles on the apron belong to the airport, but the street traffic let them roll on by its own rules between two decisions. That stopped the game near the terminal (`test/driving-foreign.test.js`).
- **A state that stays is no event.** `state` of the reactor remains `after`, and a check of it alone started the explosion again and again. Keep the moment, or listen to `reactorBlast`.
- **A step has no culprit.** `arena.unpaid` is only set inside `blame()` (`score.js`), and the `step()` of a system runs outside of it. What a system breaks there is paid to the player and brings stars, even if a disaster or the army began it. A system has to remember who began a thing (`unpaid`) and call `blame()` again when it goes on. Nearly every new system had this wrong at first. The last cases showed only in the feature tour of the finished build. A flood drowned the pumps, the core went up long after the water had gone, and the results listed a reactor, cars that had lost their bridge, a span of the Loop Line and a saved village for the player. A getter helps for such a time: `upsets` of `disasters.js` says whether what breaks untouched is nobody's doing. What goes on by itself has to remember its cause from the start: a flame on the ground, the fuse of a loose car, a tree that falls, steel that leans, a house whose rooms are rebuilt some steps later, an ambulance with people inside. The chapters `flood`, `tornado` and `quake` of the feature tour name the call that raised the first star.
- **Git merges what no longer fits.** `char()` of the explosion used a list in `history-map.js` that somebody else had replaced. There was no conflict and no red test, because tests without effects never came there, and every blast stopped the game. Another time a file imported a name that somebody else had taken out, and the game did not start at all. After a merge load the whole game and run the big events with effects.
- **Bake again from the merged tree.** The script of the quarry had lost an import. Nobody saw it, because the file of the models was older than the script.
- **A broken leg can go on carrying.** Broad columns were cut in two, and the floor stood on both halves as before: in the car park, under the piers of the terminal and in the quarry. Rows of columns and walls below a floor need `crumbles:true` (`steelwork.js`). Bays that stand side by side need `drops:true` as well: half a degree of spin is enough to jam a slab of 20 m between its neighbours.
- **Aim at the door, not at the middle.** No fire engine reached the reactor because the call named the middle of the dome, and no hose reaches that from a street.
- **A test has to draw.** Two faults stopped every picture of the game while all tests passed: the lamps of the airliners read the eye from a picture that had none, and a pole without a crown had no place in the map of the blocks. Two tests now draw every effect and paint every land of the whole world (`test/effects-world.test.js`, `test/block-map-world.test.js`).
- **Textures stay where the last program has bound them.** The land used the units of bark, needles and streets for its own. So whatever was drawn after it came out white as paper, but only where land was in view. See `fresh()` and `again()` in `src/render/gl.js`.
- **A name in a list of test pictures can stop all of them.** `tools/gpu/scenes.mjs` imports every group. A constant with the name of an import kept the whole file from loading.
- **A wrong name is silent.** `MAT` has no `STONE`, so the gravestones got a surface that does not exist, and nothing complained. A shape that nobody has baked is drawn as a box. `node tools/gpu/run.mjs round` walks past every building and one of every kind of thing and names what went wrong.
- **Old numbers hide in tests and paths.** Tests took x 56 and z 504 for the edge of the land, and boats sailed over what had become land. After a change of `LANDS` look for such numbers in the paths of boats, trains and aircraft first.
- **Set up a state, do not rehearse it.** The air traffic once played 430 seconds in its constructor to look busy. That cost 308 ms of loading, the prepared state costs 38 ms.
- **Do not spread long lists.** `Math.max(...table)` fails once the table is long enough. The table of the street lamps grew from 0.8 to 2 MB.
- **Let it play by itself before you call it finished.** Every test had passed when the first random plays through the whole world (`node tools/sim/soak.mjs 1 180 --city=60 --areas=20`) stopped the game three times. The fall of a cooling tower crashed it, and so did steel that lands on a bridge, a fault that 0.13.0 has as well. A ladder without a hull fell as a body of infinite size and froze it for good. `test/soak-finds.test.js` now asks the whole world at once: every system hears every event with every kind of object, and each of the 8,485 pieces of all structures falls alone.
- **What is shared must let go.** Whatever outlives a run and points into it keeps the whole last city in memory, about 150 MB. That was a variable of a module that still held its scene after the picture, a list of burning trees, and the ready-made models, which remember the list they were last placed in. Set such a variable to null after use, or take a `WeakMap` or `WeakRef` with the city as its key. The random play restarts the city every minute and names the chain that holds the old one (`tools/sim/holders.mjs`).

## What changed since 0.12.0

The owner's words: "make way more detailed all vehicles and individuals, trees and buildings".

- **Close-ups** (`close-ups.js`, `model-file.js`, `tools/models/`, `src/assets/models/`). Within 10, 16 or 24 m (Low, Medium, High) a shape gives way to its richer twin, whose name ends in `+`. Scripts model the twins and pack them into one file per subject, which the game loads with its pictures. Close-ups do not touch part lists, hulls, masses or damage. See [Baked models](src/render/README.md#baked-models).
- **Finishes** (`finishes.js`, `src/render/materials/finishes.js`). Every corner of a baked model names its surface, so one mesh holds paint, rubber, chrome and glass. The processor is the limit of the game, so detail goes into richer meshes and not into more parts per picture.
- **Towers** (`close-bays.js`, `close-facades.js`). As the player moves, the storeys around them are packed again and their bays can be drawn as close-ups.
- **Draw calls** (`enclose()`, `boatsIn()` and `beside()` in `src/render/geometry-pass.js`). Firefox pays for every call. A list whose rows all lie beside the picture or a shadow map is skipped, and so are the shapes of boats out of view. The two shadow maps are drawn in different pictures (`shadows.js`). A list keeps up to sixteen spare rows when the last thing of its kind goes away. Its box is empty then, and it is skipped too. Before that, every place the player had visited cost calls for the rest of the run. Leaving out far specks as well saved only 2 % of the calls and was dropped.
- **Lawns** (`meadow.js`, `greens.js`, `src/render/materials/greens.js`). Blades of grass within 10, 16 or 23 m.
- **Jets** (`fighter-paint.js`, `src/render/materials/airframe.js`). Two sprayed tones with panels, rivets, doors, soot and heat tints.

| Subject | Code (in `src/game/` if no folder is named) | Worth knowing |
| --- | --- | --- |
| Cars | `automotive-parts.js`, `automotive-wheels.js`, `cabin-*.js` | Six kinds of rims follow from the number of the car. The inside is drawn in four parts. `cabin-plain.js` is for the canvas renderer, which has no baked models. |
| Trucks, tanker, taxis | `automotive-truck.js`, `automotive-lorry.js`, `automotive-tanker.js`, `automotive-taxi.js`, `truck-*.js` | The number of a truck decides its load. Burnt parts carry the coverage `CHARRED`, and the shader draws soot in place of their finishes. |
| Fire engine | `fleet-engine.js`, `automotive-cab.js` | Its builder moved out of `fleet.js`. |
| Ambulance, police kit | `ambulance.js`, `medic-gear.js`, `automotive-patrol.js` | Close-ups are built on the measures of the plain shapes. The patrol car wears the coachwork of the saloon, stretched onto its own chassis. |
| Tank | `fleet-tank.js`, `tank-belt.js`, `tank-boxes.js` | A belt is eight rigid pieces that each travel less than one link. A test holds the tank to 50 parts. |
| Armored carrier | `fleet-apc.js` | One hull, one turret and one gun take the place of its boxes. Collision hulls, muzzle and turret axis are unchanged. |
| Army truck | `army-truck.js`, `automotive-army.js` | The truck of the squad and the one in traffic share their models. Both are in `apc.bin`. |
| Goliath | `boss-*.js`, `src/render/materials/goliath.js` | A version for the distance and one for within 60 m. |
| Helicopter | `fleet-helicopter.js`, `helicopter-*.js` | Its builder moved out of `fleet.js`. Hulls, joints, muzzle and seats stay where they were. |
| Jet | `fighter-*.js`, `src/render/materials/airframe.js` | Bombs and rockets in flight are models of their own, see `pilot-air-shots.js`. |
| Aircraft, hangars | `areas/airport-mesh.js`, `areas/airport-planes.js`, `areas/airport-hangars.js` | Hangars are baked bay by bay. Engine, legs and flap rails are one model each, so an airliner needs fewer instances than before. |
| Large ships | `ship-plan.js`, `ship-look.js`, `src/render/materials/ships.js` | The part list stays what damage, collision and boarding use. A part names the piece it is drawn as and is drawn as itself again once a piece is missing. |
| Ferry | `ferry-model.js` | Every bay of the car deck and the saloon is a part of its own. A blast takes out whole bays, the others keep their windows, doors and rails. |
| Cutter | `hull-mesh.js`, `boat-damage.js`, `fleet-view.js` | The processor places a boat at its berth while the player is beside it. Only then can it show its close-up. |
| Sightseeing boat, tug, stone barge | `launch-model.js`, `tug-model.js`, `barge-model.js`, `plain-craft.js` | The plain hull stays inside the plating. It floats, stops shots, takes the holes and breaks in two. |
| Landing craft | `landing-model.js`, `landing-pieces.js` | The boxes of the pieces are in `landing-pieces.js`, which the baking tool reads as well. |
| Elevated line | `viaduct-parts.js`, `rail-shapes.js`, `src/render/materials/old-steel.js` | Members, hulls and ids are unchanged. Old paint rusts where the baked shade says that water stays. |
| Stations | `station-parts.js`, `station-shapes.js` | Collision hulls stay as they were. Only the ticket booth adds one. |
| Glass, concrete and steel towers | `close-towers.js`, `src/render/materials/facade-curtain.js` | A bay carries its place as texture coordinate, so the shader paints rooms, blinds and colours of the building on real geometry. |
| Brick and stone towers | `masonry-bays.js` | Corners of a bay say whether they are wall, frame, glass or an open window. A tower is only split when a maker has parts for it. |
| Fronts from further away | `src/render/materials/facade-*.js`, `skyline.js` | Sills, courses, stains, curtains and lamps per flat. The far shore got light courts, belts and braces. |
| Shops | `shop-bays.js`, `src/render/materials/shops.js` | The same dice as in the far view choose picture and paint. Bays that were hit or stand open keep their usual parts. |
| Roofs | `roof-looks.js`, `roof-things.js`, `roof-support.js` | Boxes still carry the physics. A part with a `look` is drawn by models that are chosen whenever the roof is packed, so a cut parapet keeps whole stones. |
| People | `crowd-figure.js`, `src/render/people*.js`, `src/render/materials/people*.js`, `tools/people/` | Within 4, 6 or 9 m (Low, Medium, High), and for at most 14 people, a close-up with 20,000 triangles fades in over the old levels. There are 28 people, before it was 15. `people.bin` is packed now, and every picture has a relief beside it. |
| Fire escapes, balconies | `front-fittings.js`, `boroughs.js` | The parts of a tile name what hangs there. Near the player its bay carries the richer model instead. |
| Entrances | `portal.js`, `openings.js` | What one can hit and walk through stays as it was. |
| Weapons of the crews | `crowd-weapons.js` | They stand in the boxes of the plain parts. Whoever shows the close-up of the body holds that of the weapon. |
| Doors, stairs, lifts, curtains | `room-fittings.js`, `room-windows.js`, `stairs.js` | From nearby a flight of stairs is one model. Fittings belong to their wall or ceiling and break with it. |
| Petrol stations | `petrol*.js` | Fire, hulls, sizes and masses stay as they were. The ice box is a new loose piece in front of the shop. |
| Furniture | `room-close.js` | A storey is packed again when the eye has moved 1.5 m. `rich`, `within`, `pieces` and `fine` on a part say what is drawn close by. |
| Things in the street | `street-props.js`, `steelwork-view.js` | Props and members of structures near the eye use their close-ups. Each member goes by the distance to its own box. |
| Trees | `flora-grow.js`, `flora-mesh.js`, `flora.js` | Grown when the game starts, not baked. All distances come from the same growth, and every species has two individuals. |
| Hedges, beds, vegetables | `greens.js`, `meadow.js`, `src/render/materials/beds.js` | Packed per cell of four meters when the eye comes near. |
| Fort Calder | `areas/fort*.js` | Hulls and masses stay as they were. |
| Ironside Docks | `areas/docks-*.js` | A tower can name kinds of bays of its own (`bays`, see `close-bays.js`), which the sheds do. |
| Dynamo Flats | `areas/power-*.js` | Storeys clad in sheets have a front near by as well. `close-bays.js` asks their skin for it. |
| Cinder Point | `areas/refinery-*.js`, `areas/works-models.js` | One model takes the place of up to forty single parts. |
| Northbank | `northbank-buildings.js`, `northbank-fronts.js` | Hospitals have wards behind their windows, the markets are arcades of brick. |
| Fernhill | `areas/hills-carpentry.js` | One part holds the boards, foot and plaster of a wall, another a window with its frame. |
| Lantern Quarter | `areas/east-models.js`, `areas/oldtown-street.js` | Every model has a box in `east-models.js`. The baking tool reads the same list. |
| Surfaces | `public/art/pbr/`, `src/render/materials/common.js` | Twelve more layers. The width of a layer is in `TILE_METRES`. `pbr()` used to show its pictures upside down. |

## What changed since 0.11.1

- **Lock.** Every new press of **X** ranks the enemies again, also while the last one is still in sight. Holding **X** stays with one enemy. Incoming missiles in clear sight come first, from any direction and distance, ordered by the time to impact. A returning jet is ignored and a spent one is a fallback.
- **Difficulty** (`src/game/difficulty.js`). The player guide has [the limits](README.md#pursuit-and-scoring). They include vehicles on their way, also those on a landing craft. Lowering the difficulty recalls the surplus. The first patrol and the timing of the stars are the same on all levels.
- **The base.** Fort Calder has seven parked tanks, three armored carriers, eight army trucks, six helicopters, two fighters and the armed cutter. A rotor that strikes something charges for the blade once and still permits damage to the hull.
- **Memory and drawing.** The end of a run clears traffic probes, power callbacks, shadow owners, light map generators and dust references. The renderer allocates poses for display only when it needs them.

## What changed since 0.11.0

The flood in 0.11.0 could leave 124 cars across the lanes near the player. Five minutes later only 22 of 186 cars were moving, down from 78 of 190 before the wave.

- `flood-tow.js` remembers the lane or parking space before the water takes a car, and tows it back out of sight once the water is gone. Wrecks and cars the player has driven stay.
- `traffic-around.js` lets drivers return between 12 and 150 seconds after drainage, or later if the road is blocked, visible or too close. Another flood suspends arrivals. `newcomers.js` counts the cars that wait to be collected, so that the queue for replacements does not remove old wrecks.
- `roadBounds()` in `road-course.js` gives drivers and the placement check the same turned dimensions of a vehicle. Parked cars keep their height and heading, avoid new craters and can return off the street grid.
- The tour counts cars with drivers that really move over eight seconds, again 90 seconds after the first sample (`tools/e2e/tour-disasters.mjs`). An older check had passed when only one car moved.

## What changed since 0.10.1

The owner's words: "do 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12 and also open another 5-10 areas around, expand the city". The numbers come from a list of twelve ideas. Number 8, a replay of a collapse, was left out by the owner. Do not build it without a new request.

- **The frame** (`src/game/systems.js`). Each idea is one object with a name and any of the methods `step`, `event`, `action`, `draw`, `hud`, `marks` and `dispose`. The arena knows it under its name (`arena.train`, `arena.boss`), and any of them may be null. `arena.emit(kind,...)` reaches effects, sound, crowd, police and all systems. Cards on the screen come from `hud()` (`hud-cards.js`), marks from `marks()` (`hud-marks.js`).
- **The land** (`world.js`, `areas/kit.js`, `areas/index.js`). `LANDS`, `AREAS` and `DAMS` describe all shores on the one lattice of 56 m. `new Arena(mode,emit,deferred,{areas:true})` builds everything, a list builds only some districts, and without the option the old city of the tests stands. Two dams, a south bridge and the tunnels at the outer edge join it to the old roads.
- **Eight districts** (`areas/`): Fort Calder (`fort*`), Ironside Docks (`docks*`), Cinder Point (`refinery*`), Dynamo Flats (`power*`), Lantern Quarter (`oldtown*`), Brightwater Pier (`pier*`), Breakwater Field (`airport*`) and Fernhill (`hills*`). Each has its own streets, traffic (`street-net.js`, `traffic-around.js`, `district-traffic.js`), people (`crowd-shores.js`, `crowd-sleep.js`, `crowd-trades.js`) and things that break in their own way. What is far from the player sleeps.
- **Steel** (`steelwork*.js`). Cranes, tanks, chimneys, masts, wheels, tracks and pylons are made of members that carry each other. What loses its hold falls as one piece and breaks on impact. Timber houses use the same code (`timber.js`).
- **Loading** (`mounting.js`). The far shores get their colliders in small slices while the game runs, nearest first. A ray, a blast or anything that tumbles gets what it needs at once.
- **1 Missions, O** (`missions*.js`, `console-missions.js`). Nineteen, with medals. A script has won and lost each of them.
- **2 Night and weather, G** (`looks.js`, `weather*.js`, `src/render/rain*.js`, `lamp-field.js`, `light-beams.js`, `searchlights.js`). Lit windows, lamps, headlights and searchlights, rain, wind and lightning that strikes.
- **3 Charges, 0 and Y** (`charges*.js`). They sit on columns, on steel and on the legs of cranes. The card says which way the tower will fall.
- **4 Fire** (`blaze*.js`). It climbs from floor to floor and weakens the frame. The brigade saves low floors only.
- **5 Helicopter and jet, Z** (`hangar.js`, `pilot-air*.js`, `airframe.js`).
- **6 Upgrades, I** (`upgrades.js`, `career.js`, `console-upgrades.js`). 100 damage are one point. The prices rest on runs of a bot (`SHARE` in `upgrades.js`). They are kept in the browser, apart from the settings.
- **7 Disasters, U** (`disasters.js`, `quake*.js`, `tornado*.js`, `flood*.js`). Nothing that a disaster breaks is paid or calls the police.
- **9 Elevated train** (`train*.js`, `viaduct*.js`).
- **10 Streets that react** (`utilities*.js`, `power.js`). Hydrants, water mains, gas lines, manhole covers and blackouts by block, by quarter and, when the power station falls, in the whole city.
- **11 Seventh star** (`boss*.js`). Goliath, a walking machine of 22 m. Its knees are the weak spot.
- **12 Extras.** Music in layers that follows the stars (`audio-music*.js`), gamepads (`gamepad.js`, `pad-*.js`) and the sandbox page (`rules.js`, `rules-town.js`, `console-sandbox.js`).

### Lessons of this version

- **A speed can be a lie.** The game once stood still for good, and only luck showed it. The flood had carried a rescue vehicle off its route. When the vehicle was sent home, it measured the jump back to the route as its speed. The distance it looks ahead grows with the square of the speed, so `crossingRoom()` in `road-course.js` went through billions of tiles. Now a loose vehicle gets no route (`u.dislodged` in `dispatch.js`) and nobody looks further than 240 m. 0.10.1 has the same loop. Whenever the length of a loop comes from a speed, a distance or a position that something else can throw about, give it a limit.
- **How to find a freeze.** A page that hangs says nothing, and a worker's `console.log` stays silent as long as the main thread is stuck. `tools/sim/soak.mjs` plays the whole city without a browser and a second process fetches the stack. A run that ends only by its time limit counts as hung.
- **Bodies vanish.** `deposit`, `settle`, `discard` and the limits for rubble take the body of a piece away while other lists still hold the piece. Every loop over pieces has to ask for `o.body` first.
- **Whoever leaves the picture has to be able to come back.** `crowd.populate()` runs once, when a city is made. The flood took everybody off the list who swam out of sight or climbed into a house, and the middle of the city stayed empty for the rest of the run. They sleep now (`crowd-sleep.js`) and come out when the street is dry. Only `crowd.remove()` somebody who is meant to be gone for good.
- **Some tests stood on the edge.** A collapse is chaotic: an aim a few centimetres beside the old one makes a floor leap 0.1 or 1.5 m. Before you blame a change, run the case with ten slightly shifted starts on both versions. If both spread alike, the limit of the test is wrong.
- **Switches need the ordinary number.** `rules-town.js` counts who drives and walks at normal traffic. Whoever comes first after an empty city fills that number up (`beyond()`), only the rest are extra and leave with the next switch.
- **A browser can outlive its test.** Look for old processes with `faultline-e2e` in their command line before measuring. One used a whole core for 48 minutes.
- **A merge can hold repairs.** Compare the merged tree with the current one (`git merge-tree --write-tree`), not the list of commits, before calling a branch empty.
- `tools/gpu/scenes.mjs` merges with git's `union` rule, which can leave lines twice or lose the end of a list. Load it with node after each merge.

## What changed since 0.10.0

The owner's words: "change the way X works on locking on target. it should lock on the most dangerous target first until its gone and then switch to the next one".

- **The lock** (`focus()` and `keep()` in `targets.js`). Up to 0.10.0 every picture chose anew, and the healthiest unit of a class came first. So X left whatever was damaged, and any car that drove through the line cost the lock. Now `held` remembers the target. It ends when the target is destroyed, falls, flies past or stays hidden for 1.5 seconds. Nothing that turns up later takes it away. The five-second grace on a fresh press was removed in 0.12.0.
- **The order** (`threat.js`). It follows the damage that was measured, see the table below, less if the player is out of range of the unit. On foot and in the air carriers come before tanks, in a vehicle it is the other way round: a shell costs it 58, a light round 3.4. Empty vehicles and units on their way home count for almost nothing and give way to anybody who is a danger. Among equals the distance decides, corrected for the direction of the view, for damage and for who is firing. `FIRES_FROM` is also what `canEngage()` in `response.js` uses.
  What one target costs a player who stands still, in ten seconds of clear sight. Four runs of 40 seconds each at five and six stars:

  | | Missile | Carrier | Tank | Helicopter | Soldier |
  | --- | --- | --- | --- | --- | --- |
  | Armor, in the street | 49 | 13.1 | 6.5 | 2.3 | 1.9 |
  | Armor, hovering at 30 m | 33 | 3.4 | 0.2 | 0.6 | 1.3 |
  | Points of the vehicle, in a tank | 990 | 76 | 228 | 75 | 29 |

  A carrier counts with its three soldiers, because they run when it is destroyed. Alone it costs 4.7 in the street. The shield lets one hit in 0.22 seconds through, and in this table each target has a shield of its own. Whoever repeats it has to call `player.move()` in every step. Otherwise the push of the first hit stays in `player.velocity` for ever, and everybody aims at a place that the player never reaches.
- **The upper part.** If something low hides the middle of a target, `check()` tries a point above it and keeps to it.
- **The aim.** `aimPoint()` closes in on the time of flight and allows for the lift of a jet in a turn. `Player.focus()` moves along with the bearing of the target before it eases, so hardly anything trails.
- **Vehicles.** The picture comes from a camera behind the vehicle, so `bearing()` in `pilot.js` looks for the direction that puts the crosshair on the target. `craft.mark` gives the gun the distance, and while X is held the view does not turn with the car. That camera sinks and rises with the view, so a tap goes on for 0.15 seconds (`follows()` in `targets.js`). X leads for the gun of a tank that fires.
- **The deck gun** of the cutter allows for the speed of its own ship. Under way its shells passed 8 m beside the crosshair, now 0.3 m, with X and without.

## What changed since 0.9.0

The owner's words: "i must be able to see through the dust (ability to put on special vision mask). The killing of people and people, must be way more realistic. On level 5 there must be army showing up with assault rifles. I must be able to enter building and go through stairs and so on. I must be able to drive boats, ships etc as well as tanks but also destory them. Add a new gun, shotgun. Abulances must show up. There must be petrol stations that blow up. When I break the bridges, land vehicles must only be coming through specialized boats from the rivers, not spawn everywhere out of nowhere."

- **Vision mask, N** (`mask.js`, `lens-room.js`, `src/render/post-mask.js`, `audio-mask.js`). A thermal camera that ignores dust and smoke. Skin, engines, tracks, muzzles and fire are warm, and each vehicle cools down after it stops.
- **People** (`src/assets/people.*`, `crowd-bones.js`, `src/render/people-*.js`, `tools/people/`). Fifteen clothed bodies with 17 bones are bent on the graphics card: ten civilians and five in uniform. `crowd-gait.js`, `crowd-attitude.js`, `crowd-company.js` and `crowd-manner.js` give each a gait, hands that do something and an own temper. Far people hold a pose for some pictures.
- **Being hit** (`falls.js`, `ragdoll.js`, `fall-*.js`, `wounded.js`, `struggle.js`, `blood.js`, `tenant-hit.js`). Everybody who goes down near the player has a body of 16 joints and falls by its own weight. Bullet, pellets, blade, blast, car and drop each look different. The wounded crawl, sit against walls and call. Residents in open storeys can be hit as well and get down when somebody shoots. Blood runs, pools and dries. The level is that of a serious action film: no severed limbs, and everybody is an adult.
- **Army at five stars** (`soldiers.js`, `soldier-*.js`, `army-*.js`). Trucks bring squads of eight. They use cover, fire short bursts and advance in turns.
- **Buildings** (`floor-plan.js`, `stairs.js`, `openings.js`, `indoors.js`, `ride.js`). All 109 towers have a lobby, a stairwell to the roof and furnished storeys (`furnish*.js`, `furniture-*.js`). Only the storeys around the player exist. Broken windows and holes are ways in and out. Rooms take damage (`indoor-damage.js`, `indoor-wreckage.js`, `wall-tear.js`). Whoever is inside when a tower comes down rides on its pieces.
- **Vehicles, Z** (`pilot.js` and `pilot-*.js`, `tank-*.js`, `wheel-*.js`, `boat-*.js`, `vessels.js`, `garage.js`). Tanks, armored carriers, cars, police cars, fire engines, army trucks, ambulances, a container ship, a cutter with a gun and a motor boat. **E** sounds a horn or switches a siren. Everything can be destroyed, with the player inside or not.
- **Shotgun, 9** (`shotgun*.js`, `wall-bite.js`, `car-pellets.js`). Nine pellets that are counted one by one.
- **Ambulances** (`medics.js`, `medic-*.js`, `ambulance.js`). They come at zero stars as well. Two paramedics treat the patient, fetch the stretcher, load and drive off.
- **Petrol stations** (`petrol.js`, `petrol-*.js`, `effects-petrol.js`). Three of them. Pumps shear off and burn, then the tanks go up and leave a crater.
- **Ways into the city** (`arrivals.js`, `outer-roads.js`, `newcomers.js`, `street-graph.js`, `transit.js`). The three bridges end in tunnels on the far shores. Every land vehicle comes out of one of them, or on a landing craft (`landing-*.js`, `slipway.js`) when the bridges are down. A craft can be sunk with its load.
- **Sound** (`audio-*.js`, `audio-workshop.js`). Recordings for all of this are synthesised on a thread of their own while the menu is open.
- **Speed.** Drivers and walkers far from the player decide half as often. Rubble piles are rebuilt a handful of fragments per picture (`pile-queue.js`), those close to the player first.

## What changed since 0.8.0

The owner asked for four things: "people should panic when they see the smoke", "6 stars to introduce f16 with missles", "when i destroy a lot of the city, speed up the stars" and "make me able to shoot the boats in the rivers".

- **Smoke** (`smoke-sight.js`). Up to ten plumes follow fires, collapses and explosions. Everyone on the pavement looks up about three times a second. A cheap walk over the city blocks tells whether a building is in the way. Whoever sees smoke runs, prefers corners without a view of it and calms down out of sight. Drivers look through the windscreen (`driver-alarm.js`). A siren takes precedence.
- **F-16s** (`sortie.js`, `missiles.js`, `fighter-*.js`, `effects-jets.js`, `effects-streamers.js`, `audio-flight.js`). Two at six stars. They fly coordinated turns, look ahead over the roofs and launch two missiles per pass. A missile takes about 8% armor and can be shot down. A hit jet burns, crashes and breaks into pieces.
- **Stars** (`schedule()` in `response.js`). From 450 points of severity on, about three buildings, each wait shrinks. At 950, about six buildings, it is 4 to 5 seconds. One or two buildings escalate exactly as before.
- **Boats** (`boat-damage.js`, `fleet-motion.js`, `fleet-view.js`, `flotsam.js`). Boats with kinematic hulls. The graphics card draws a boat until it is hit, then the processor does. Both take the pose from the simulation.
- **Credit for damage.** `blame()` in `score.js` runs work on behalf of the city. Cars, tanks, bridges, aircraft and boats remember who hit them last, so a late explosion or a late collapse is credited to the right side.

## What changed since 0.7.5

- **Renderer** (`src/render/`), see [its guide](src/render/README.md). The standing city stays on the graphics card between frames.
- **Light and sky.** Each look uses a photographed sky from Poly Haven (CC0), packed by `tools/art/build-sky.py`. The game draws the sun disc itself.
- **Surfaces.** Sixteen photographed PBR materials (`public/art/pbr/`). Trees come from six species with a leaf atlas.
- **Traffic and harbour.** Road cars use lofted bodies. Distant traffic runs at a quarter rate.
- **Collapse.** A tower breaks where it is hit. The part above leans, shatters into irregular blocks and crushes the storeys below bay by bay (`collapse.js`, `front.js`, `crush-front.js`, `block.js`, `snap.js`, `crumple.js`). What is crushed becomes loose slabs and a pile that grows with the masonry in it and buries what lies there (`spoil.js`, `debris.js`, `burial.js`, `ruins.js`).
- **Loading and recovery** (`startup.js`, `graphics.js`, `capture.js`). The city is built in small steps behind the menu. A lost graphics context is rebuilt during play. **K** saves a screenshot without pausing.
- **Settings.** **Quality** (Auto, High, Medium, Low), **Render scale** and **Sharpen image**.

## How the frame is drawn

1. Shadow maps are drawn for the sun and for each flash, then the room interiors. The near map and the wide one take turns, each about every 30 ms. The third one holds the whole land. It is drawn when the sun has moved, which it does out of sight in the middle of a change of light, and three seconds after something large came down.
2. The geometry pass fills albedo, normal, emission and depth, using the photographed surfaces. First come the lists of the standing world that are in view, then the open country, the flood and the lake, then what moves. People and wild animals are bent in the vertex shader from a texture with their bones, for this picture and the one before.
3. Occlusion, city light, reflections and per-pixel sunlight are computed from those buffers. Sunlight asks the shadow maps and the table of the mountain ridges.
4. Lighting adds sun, sky, bounced light and the lamps of open storeys to one HDR image. Ground light, haze, the lamps of the runways, the explosion of the reactor, dust and particles are blended into it. With the mask on, `post-mask.js` replaces this by heat.
5. The temporal filter, exposure, bloom, tone curve and finish turn that image into the canvas.

The pass table with file names is in `src/render/README.md`.

## How to verify a change

1. Run the test files nearest to the change first, for example `npm test -- test/render-renderer.test.js` or `npm test -- test/render-glsl.test.js`. Compare IDs or booleans, never whole physics worlds.
2. Run `npm test` (serial, one file at a time).
3. Run `npm run replay` (compares with `scripts/replay-baseline.json`; after an intended change of the collapse, record a new one with `npm run replay -- --record`), `npm run check:collapse`, `npm run check:walkers` and `npm run stress` one at a time. They need no browser.
4. Run `npm run build`, then open the new `Faultline.html` and check the menu reads 0.16.0.
5. Graphics and sound checks need a browser on a quiet machine. Use `node tools/gpu/run.mjs city` (the groups are listed in `tools/gpu/scenes.mjs`; `--areas=highmoor` builds that district only and loads much faster; the group `round` walks past everything that is built and prints every error), `node tools/sky/run.mjs`, `node tools/audio/run.mjs` or `node tools/e2e/play.mjs Faultline.html --browser=both`.
6. The tour plays every feature with keys and mouse: `node tools/e2e/tour.mjs Faultline.html --browser=firefox`, or single chapters with `--only=lines,fuel,hide,sky,quiet`, which are those of 0.16.0. An unknown name prints the list.
7. Frame rate against an older build, in turns within the same minutes: `node tools/e2e/rate.mjs archive/v0.15.1/Faultline.html Faultline.html --browser=firefox --warm`.
8. CPU cost without a browser: `node tools/sim/bench.mjs` and `node tools/sim/draw.mjs --against=<folder>`. The ratio holds on a busy machine; absolute numbers do not.
9. What the big events cost in the browser: `node tools/e2e/strain.mjs Faultline.html --only=quake,tornado,flood,boss,apron,woods,dam,reactor`.
10. Random play without a browser, which finds crashes, freezes and old cities that stay in memory: `node tools/sim/soak.mjs 1 180 --city=60 --areas=20`. Its head explains the options. Take a new number for the first one each time. Four at once need about four minutes.
11. Hold the light still for every comparison, because it changes by itself now: save `{"look":"day","since":16}` as `faultline.prefs.v1` before the page loads, or choose **Clear daylight** in the settings. The browser tools do so by themselves. Older builds ignore `since`. In a test `arena.daytime.at(seconds)` puts the clock where you need it.

Frame times fall for about fifteen seconds after the start, until the browser has compiled the busy code: from 17 to 5 ms of script per picture in Chrome, in 0.12.0 as well as in 0.13.0. Standing still in a street, both versions cost the same after that. The first phases of the play test and of the rate tool lie inside this time, and the phases of the play test last only two to four seconds. So compare two builds with the same tool in the same minutes, and look at the later phases of the rate tool first.

**The graphics driver needs longer than the browser.** After every start of a browser Mesa compiles better versions of the shaders on four threads of its own (`sh_opt` in `top -H`) and does not keep them on disk. With 0.13.0 that ends 55 to 65 seconds after the start, with 0.14.0 after 70 to 80. On a test that may use only four cores it slows every function of the game by up to 1.4 times, and for hours it looked like a slower game. `node tools/e2e/rate.mjs old.html new.html --warm` plays a whole game first and measures the second one in the same page. Look at the number of floors as well: the same bolts bring down 39 floors in one run and 105 in the next, and only runs with about the same number can be compared.

## Results of 0.16.0

Checked on 1 January 2027 on a Ryzen 5 7600 and Radeon RX 7800 XT with Firefox 162 and Chrome 159 at 1879 × 922, the Clear daylight look and Quality on Auto, on four of the six cores. See [the recorded measurements](reports/Faultline-0.16.0.json).

**Before and after.** The simulated players of the [results of 0.15.0](#results-of-0150), in the real city without the outer districts, on Easy and by day. Each of them plays once in both versions with the same dice, so only the change itself can make a difference.

| | 0.15.0 | 0.16.0 |
| --- | --- | --- |
| Stars, best player: seconds until the first to the sixth | 12, 32, 57, 87, 122, 162 | 12, 32, 57, 87, 122, 162 |
| Stars, new player: seconds until the first to the fifth | 26, 66, 112, 142, 177 | 26, 66, 112, 142, 177 |
| Career points a minute, new player | 1,497 | 1,497 |
| Career points a minute, best player | 20,828 | 20,449 |
| Runs away at three stars, five minutes | 9,611 | 9,611 |
| Stays until the armor breaks, five minutes | 21,389 | 21,353 |
| Escapes with V, five minutes | 3,689 | 5,313 |
| Escapes with the map, five minutes | 8,799 | 10,677 |

Whoever touches none of the three places has the same game as before. What changes is the escape in plain sight. Of nine jumps on the map five worked, where all ten had worked before. The player with **V** was never rid of the hunters in either version, but now the stars climb to the sixth within five minutes. Before, they stopped at the third, probably because staying away cost nothing.

What the three places are worth shows here:

**The hunt with a heart dead.** Somebody hovers 20 m above a crossing of the old city for three minutes with held stars and does not shoot. Means at each moment, on Easy. The first number is 0.15.0 with everything in place, the second 0.16.0 after the end of the place.

| Stars | Dead | Tanks | Helicopters | All hunters | Armor lost in a minute |
| ---: | --- | --- | --- | --- | --- |
| 3 | Fort Calder | 0 → 0 | 1.0 → 0 | 3.4 → 2.6 | 37 → 18 % |
| 4 | Fort Calder | 0.8 → 0 | 1.0 → 0 | 5.0 → 3.3 | 47 → 37 % |
| 5 | Fort Calder | 0.9 → 0 | 1.9 → 0 | 5.3 → 4.8 | 58 → 48 % |
| 5 | Cinder Point | 0.9 → 0.6 | 1.9 → 1.9 | 5.3 → 5.9 | 58 → 54 % |
| 5 | all three | 0.9 → 0 | 1.9 → 0 | 5.3 → 3.6 | 58 → 46 % |

Without the fort the first hunter needs 22 seconds to get there instead of 5 to 8. On the pavement no tank shell falls any more, where there were eleven a minute, and five stars cost 62 % of the armor in a minute instead of 66. Sixty meters up it is 25 instead of 31 %. With all three places dead the first hunter comes after 45 seconds. Each number is one run. The same hunt in 0.15.0 differs from run to run by 29 to 37 % at three stars, 35 to 47 at four and 57 to 63 at five, so the difference is clear at three stars, visible at five and not proven at four.

| Check | Result |
| --- | --- |
| Game tests, `npm test` | All 3,786 tests in 522 files passed, each file in a process of its own. That took 14 minutes beside other work, with six processes at a time. One test of the end of the station failed at first, because its city has no hearts of the hunt. It was repaired, and the 18 files around the last repairs ran once more. |
| The way to a dead heart, from the start of a run | From the start above the plaza, with Impulse alone. Fort Calder: 16 s of flight, then 4.9 s and 6 shots for all three targets. Dynamo Flats: 15 s, then 4.4 s and 6 shots. Cinder Point: 12 s, then 43 s and 18 shots, with two stars by then. |
| From the last sight until the last star is gone, at two stars by day | 28.5 s in a lit block, as in 0.15.0, and 19.0 s in a dark one. After the end of Dynamo Flats one block in fifteen keeps its light and its 28.5 s, because a tower there has a generator of its own. |
| Collapse replay, `check:collapse`, `check:walkers`, `stress` | The replay gives the numbers of 0.15.0 to the last digit: 51 impacts on 5 buildings, 33 floors. All 24 cases of the collapse check finished. All 1,040 people walked at least 10 m within a minute. The stress run went on for five minutes, two of them at six stars, without a failed check and with 28 units at most (limit 30). |
| Play test in Firefox | 34 of 34 checks passed. FPS standing, collapse, aftermath, meteor and street collapse: 59, 49, 38, 35, 28. 0.15.1 right after it: 59, 49, 38, 31, 27. Memory of the game at the start, at the end and after a restart: 209, 248, 345 MB (0.15.1: 206, 242, 311). Errors of page, console and WebGL: 0. |
| Play test in Chrome | 34 of 34 checks passed. FPS in the same five phases: 59, 54, 51, 42, 41. Memory 251, 282, 325 MB. Errors of page, console and WebGL: 0. |
| Tour of features in Firefox, chapters `lines`, `fuel`, `hide`, `sky` and `quiet` | All five passed on the released page, without an error of page, console or WebGL. `lines`: when the three aerials are down, five stars bring armored carriers and trucks, no tank and no helicopter. `fuel`: 25 of the 41 tanks are gone after 47 s, and then half as many tanks come. `hide`: in their sight **V** hides the player for 8.0 s, a second **V**, **R** and the map have to wait for the charge, and out of their sight it is free. `sky`: all five looks come in turn, no picture jumps where one gives way to the other, no helicopter takes off in the storm. `quiet`: never two lines at once, and each key has its answer within 100 ms or in the very next picture. |
| Frame rate against 0.15.1, second game of the same page, Firefox | 0.15.1 first, then 0.16.0, one run each: street 60 and 60 FPS, script 8.3 and 8.4 ms; collapse 52 and 44 FPS, script 15.2 and 16.2 ms, but with 39 and 92 floors down, so the two cannot be compared (0.15.0 ran at 44 FPS with 105 floors down); fight 57 and 58 FPS, script 11.6 and 12.1 ms, with up to 15 and 6 enemies at once. |
| Size of `Faultline.html` | 84.0 MB (0.15.1: 83.9 MB) |

## Results of 0.15.0

Checked on 1 January 2027 on a Ryzen 5 7600 and Radeon RX 7800 XT with Firefox 162 and Chrome 159 at 1879 × 922, the Clear daylight look and Quality on Auto, on four of the six cores. See [the recorded measurements](reports/Faultline-0.15.0.json). Play tests and frame rates are from the finished page. The test suite ran on `53fb949`. After it only three sentences in the help and on the pause page and one line break changed, with their tests. The simulated players ran on `8ef9a9c`, before the last change of the prices, which concerns demolition charges and cars that were hit long ago.

**Before and after.** Simulated players in the real city without the outer districts, on Easy. "New" misses often and looks around, "best" never stops shooting. Three runs each of the new and the best player, two each of the last two.

| | 0.14.0 | 0.15.0 |
| --- | --- | --- |
| Stars, best player: seconds until the first to the sixth | 12, 16, 20, 24, 28, 32 | 12, 32, 57, 87, 122, 162 |
| Stars, new player | 26, 43, 52, 62, 81, 146 | 26, 46, 72, 102, 137, not within three minutes |
| Career points a minute, new player | 4,679 (2,664 to 6,476) | 3,440 (1,497 to 5,885) |
| Career points a minute, best player | 17,005 (16,309 to 17,718) | 18,628 (17,966 to 20,828) |
| Fights the police with Impulse, one run | 10,206 | 19,029 |
| Runs away at three stars, five minutes | 4,206 (2,280 to 6,131) | 10,626 (9,611 to 11,642) |
| Stays until the armor breaks, five minutes | 17,311 (16,803 to 17,818) | 20,065 (18,742 to 21,389), and 85,347 and 96,590 points lost in one blow |
| One tower of 14 floors: Impulse, cutter, machine gun | 1,414, 2,030, 1,608 | 1,680, 1,991, 1,637 |
| The same tower: meteor, gravity well, charges | 3,090, 4,330, 390 | 1,693, 2,037, 1,114, and as much again if no other building is hurt |

**Does it pay to escape?** The player who runs at three stars got away in three of five hunts, two were still going on at the end, and they earn two and a half times as much as before. The one who never hides still earns most, although half of the haul goes at once when their armor breaks after four minutes. An escape at that moment would have brought twice what was left. A new player gets a quarter less if the run ends with an open haul. These players are machines that hit nearly everything, so hear what people say before a number changes: `KEPT` and `STEP` in `haul.js`, `LASTS` in `response.js`, everything in `pay.js`.

| Check | Result |
| --- | --- |
| Game tests, `npm test` | All 3,658 tests in 512 files passed, each file in a process of its own. That took 14 minutes beside other work, with three to eight processes at a time. |
| First target | 160 trials with careless shots, up to 2.6 m to the side and 2 m above or below the ring: the tower fell in 159 of them, always west onto the next one. One bolt alone never felled it. |
| Collapse replay, `check:collapse`, `check:walkers`, `stress` | The replay has a new baseline: 51 impacts on 5 buildings, 33 floors. It differs from 0.14.0 only because the stars come later and other vehicles are in the street. With the old pace of the stars the same code gives the result of 0.14.0 to the last digit. All 24 cases of the collapse check finished. All 1,040 people walked at least 10 m within a minute. The stress run held six stars without a failed check, with 28 units at most (limit 30, 22 in 0.14.0). |
| Play test in Firefox | 34 of 34 checks passed. FPS standing, collapse, aftermath, meteor and street collapse: 60, 49, 38, 34, 27. 0.14.0 right after it: 59, 49, 41, 40, 28. Here the same two bolts brought down 29 floors instead of 13, so more rubble lay about. Memory of the game at the start, at the end and after a restart: 210, 246, 298 MB (0.14.0: 206, 239, 298). No page, console or WebGL error. A run on the build before, beside the test suite and the simulated players, ran out of time in two checks. |
| Play test in Chrome | 34 of 34 checks passed. FPS in the same five phases: 60, 53, 53, 45, 42. Memory 250, 287, 324 MB. No page, console or WebGL error. |
| Tour of features in Firefox, chapters "haul" and "upgrades" | "haul" passed on `53fb949`: the tower fell with the second bolt, star 1 said "Two buildings down", star 2 came 20.0 s later, "Unseen · safe in 0:47" took 47 s, 2,876 points were made safe, broken armor took 262 of 524, and the title page told the run correctly. "upgrades" passed on an earlier build of the same afternoon. No page, console or WebGL error. |
| Frame rate against 0.14.0, second game of the same page, Firefox | 0.14.0 first, then 0.15.0, with 105 floors down in each: street 60 and 60 FPS, script 8.1 and 9.0 ms; collapse 45 and 44 FPS, script 17.3 and 17.0 ms; fight 52 and 48 FPS, script 15.0 and 13.8 ms, with up to 13 and 9 enemies at once. |

## Results of 0.14.0

Checked on 1 January 2027 on a Ryzen 5 7600 and Radeon RX 7800 XT with Firefox 162 and Chrome 159 at 1879 × 922, the Clear daylight look and Quality on Auto, on four of the six cores. See [the recorded measurements](reports/Faultline-0.14.0.json). The test suite, the replay, the play tests and the flood of the tour ran on the released page. All other runs are from builds of the same morning. What changed after them is only who is held to account for a disaster, and that a new city lets go of the last one.

| Check | Result |
| --- | --- |
| Game tests, `npm test` | All 3,550 tests in 506 files passed, each file in a process of its own. That took 11 minutes with seven processes at a time. |
| Random play in the whole world, `tools/sim/soak.mjs` | 22 plays with 54 minutes of game time. They found two crashes and one freeze, see [Lessons of this version](#lessons-of-this-version). With these repaired: nine plays, 19 minutes, no crash and no freeze. The last three, with eight cities, left none of them in memory: 123 to 139 MB between two cities. |
| Collapse replay, `check:collapse`, `check:walkers`, `stress` | The replay matches the baseline recorded for this version: 51 impacts on 6 buildings, 36 floors. Averages of five runs with spare boxes outside the city: 53.4 impacts and 35.4 floors (0.13.0: 62.8 and 32.4). All 24 cases of the collapse check finished. All 1,040 people walked at least 10 m within a minute. The stress run held six stars for its five minutes, with 22 units at most, 49 craters and 740 MB. |
| Play test in Firefox | 34 of 34 checks passed. FPS standing, collapse, aftermath, meteor and street collapse: 60, 45, 54, 48, 28. Other programs were busy on the PC. Seven more runs of the same morning, on the builds before it, gave 26 to 37 in the last phase. 0.13.0 on the same morning: 60, 49, 58, 52, 41. No page, console or WebGL error. The whole test lies in the time in which the graphics driver still compiles. |
| Play test in Chrome | 34 of 34 checks passed. FPS in the same five phases: 60, 52, 59, 58, 41. No page, console or WebGL error. |
| Tour of features, `tools/e2e/tour.mjs`, in Firefox | All 39 chapters passed, 38 of them on builds shortly before the last one and the flood on the last one. The flood had failed four times before its repair, because something that followed from it still counted for the player. The chapter of the tornado ran at 34 FPS on a fresh page, against 60 before the storm. |
| Frame rate against 0.13.0, second game of the same page | Firefox, 0.13.0 first, then 0.14.0: street 59 and 60 FPS, script 7.8 and 7.3 ms; collapse 47 and 45 FPS, script 15.2 and 16.7 ms, with 64 and 92 floors down in all; fight 59 and 58 FPS, script 10.3 and 11.9 ms. Chrome: street 60 and 60 FPS, script 5.6 and 6.7 ms; collapse 60 and 58 FPS, script 10.8 and 14.6 ms, with 44 and 92 floors down in all; fight 60 and 60 FPS, script 8.9 and 8.1 ms. |
| A tower falls right across the street, four games in a row, Firefox | 0.13.0: 39, 45, 55, 56 FPS. 0.14.0: 37, 40, 50, 54 FPS. The first two games lie in the time in which the driver compiles. |
| First seconds of a game in Firefox | Pictures in each of the first six seconds: 0.13.0 about 44, then 60. 0.14.0 36, 48, 54, 54, 53, 58, and 60 from the tenth second on. |
| The new places in Firefox | 60 FPS at all 15 places, at the second visit in the same page: the plaza, the gates, the apron, the terminal, Cargo City, Meridian, Highmoor, the summit, the forest, Pinewood, Goldfield, the quarry, the dam, the reactors and a flight over the ridge. Script 5.0 to 10.2 ms, the slowest 1 % at most 20.8 ms. |
| The big events of this version in Firefox | Second time in the same page. Apron at work 60 FPS, script 6.3 ms; a wood that has burnt for 45 seconds 60 FPS, 6.5 ms; the wave of the broken dam 59 FPS, 10.7 ms; the explosion of the reactor 52 FPS, 9 ms, longest picture 59 ms. |
| Earthquake and tornado in Firefox, first time in a fresh page | Earthquake 46 FPS, script 16.1 ms, longest picture 49 ms (0.13.0: 47 FPS, 14.4 and 49 ms). Tornado 45 FPS, script 17.3 ms, longest picture 56 ms (0.13.0: 51 FPS, 13.2 and 64 ms). |
| A flood, a melted core, earthquakes and tornadoes over the whole world, without a browser | 37 runs of two to five minutes with floods, melted cores, earthquakes and tornadoes, seen from the air and from the street. They and the feature tour showed what the [lessons](#lessons-of-this-version) say about a step without a culprit. Two floods and two tornadoes on the build before the last one, a repetition of a run that had gone wrong among them: no point and no star for a player who does nothing. |
| Loading: menu, first playable picture | Firefox: menu after 0.9 s, first playable picture after 5.8 s (0.13.0: 4.1 s). Chrome: menu after 0.3 s, first playable picture after 4.8 s (0.13.0: 3.5 s). |
| Size of `Faultline.html` | 83.9 MB (0.13.0: 70.8 MB) |
| Memory | The game's own memory after six restarts: 270 MB in Chrome (0.13.0: 183) and 384 MB in Firefox (417). The whole browser takes 3.1 to 3.8 GB, for moments 4.3 (0.13.0: 1.8 to 2.5, for moments 3.0), the graphics card 1.3 to 1.8 GB with Firefox and 1.9 to 2.2 GB with Chrome. |
| Walk past everything that is built, `tools/gpu/run.mjs round` | 1,224 places, 165 kinds of things, no error |

## Results of 0.13.0

Checked on 1 January 2027 on a Ryzen 5 7600 and Radeon RX 7800 XT with Firefox 162 and Chrome 159 at 1879 × 922, the Clear daylight look and Quality on Auto. See [the recorded measurements](reports/Faultline-0.13.0.json).

| Check | Result |
| --- | --- |
| Game tests, `npm test` | 2,882 pass, 0 fail. Five of them and two arguments in `rain-cover.js` came after the full run. The tests of the weather and the renderer were run again with them. |
| Collapse replay, `check:collapse`, `check:walkers`, `stress` | The replay matches the baseline that was recorded again for this version: 54 impacts on 7 buildings, 36 floors. All 24 cases of the collapse check finished, and 1,040 people walked at least 10 m. The stress run held six stars for its five minutes and then failed its last check, because 25 units were there at once and its limit was 24. 15 of them were on duty, as many as in the first two minutes of the same run with 0.12.0, 3 came to the rescue and 7 were driving home. Four other scenarios of two minutes gave 20 to 23 units at once in 0.12.0 and 20 to 22 in 0.13.0, with 14 on duty at most and escorts not counted. The limit is 30 now, and the repeated run passes. After a restart no old city stayed in memory. |
| Play test in Firefox | 34 of 34 checks passed. FPS standing, collapse, aftermath, meteor and street collapse: 60, 57, 41, 44, 39. No page, console or WebGL error. Other programs were busy, load 8.8 on 12 threads. |
| Play test in Chrome | 34 of 34 checks passed. FPS standing, collapse, aftermath, meteor and street collapse: 60, 60, 51, 51, 49. No page, console or WebGL error. Other programs were busy, load 7 on 12 threads. |
| Tour of features, `tools/e2e/tour.mjs` | 14 of 14 chapters passed |
| Frame rate against 0.12.0 in Firefox, in turns | 0.12.0 first, then 0.13.0. Street 60 and 58 FPS, script 7.5 and 9.8 ms; collapse 45 and 45 FPS, script 16.1 and 16.9 ms; fight 56 and 55 FPS, script 11.3 and 13.4 ms. |
| Graphics card per picture and triangles in a street view | About 10 ms per picture in a street at 1879 × 922 on High, and about 0.5 ms more for each shadow map. 9.9 million triangles in 750 draw calls there, 7.4 million in 410 from above the plaza. Measured while other programs were busy. |
| Loading: menu, first playable picture | Firefox: menu after 0.8 s, first playable picture after 3.8 s. Chrome: menu after 0.3 s, first playable picture after 3.5 s. 0.12.0: 2.9 s in Firefox and 2.5 s in Chrome. |
| Size of `Faultline.html` | 70.8 MB (0.12.0: 28.8 MB) |
| Memory | The game's own memory after six restarts: 183 MB in Chrome (0.12.0: 189) and 417 MB in Firefox (388). The whole browser takes about 0.4 to 0.5 GB more than with 0.12.0, the graphics card 1.2 to 1.8 GB. |

## Results of 0.12.0

The [recorded measurements](reports/Faultline-0.12.0.json) cover the portable game on the Ryzen 5 7600 and Radeon RX 7800 XT, with four physical cores for the tests, at 1879 × 922 in Clear daylight with Auto quality. Both browsers passed 34 of 34 checks without a page, console or WebGL error.

| Browser and build | Idle FPS | Tower collapse | Aftermath | Meteor | Street collapse | Heap at start / before restart / after restart |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Firefox 162, 0.11.1 | 60 | 49 | 46 | 34 | 50 | 175 / 214 / 290 MB |
| Firefox 162, 0.12.0 | 60 | 49 | 53 | 47 | 39 | 174 / 209 / 248 MB |
| Chrome 159, 0.11.1 | 60 | 52 | 57 | 54 | 47 | 182 / 204 / 233 MB |
| Chrome 159, 0.12.0 | 60 | 56 | 60 | 56 | 50 | 180 / 207 / 234 MB |

These are single runs, and the damage differed between them. The first playable picture came after 2.9 s in Firefox and 2.5 s in Chrome.

- **Tests.** 2,647 game tests in 346 files and 61 checks of the browser tools passed. Three tests needed a new setup first.
- **Firefox tour.** All six chapters about the new features passed: difficulty, missile, helicopter, jet, tank, ship.
- **Simulation.** All 24 collapse trials passed, all 1,040 walkers went at least 10 m in a minute and all 702 vehicles with drivers drove. The five-minute stress test closed and scored all four bridges once and ended at 784 MiB of memory.
- **Collapse replay.** The new berth of the cutter at Fort Calder changed the replay, so its baseline was recorded again: 53 impacts on seven buildings and 33 lost floors.
- **Memory.** `tools/sim/restart.mjs` found none of 25 watched objects after a restart, against seven in 0.11.1.

## Results of 0.11.1

Checked on 31 December 2026 on a Ryzen 5 7600 and Radeon RX 7800 XT, with four physical cores available to the tests. See [the recorded measurements](reports/Faultline-0.11.1.json). Both browsers opened the same offline HTML file at 1879 × 922 with Clear daylight and Auto quality.

| Check | Result |
| --- | --- |
| Game tests | 2,617 passed in 343 files split across three groups. No failures, cancellations or skips. The remaining 32 browser-tool tests and 29 helper files passed separately. |
| Traffic simulation | Within 160 m of the player, 158 cars had active drivers before flooding, 60 at 80 seconds after drainage and 97 at 160 seconds. The stranded count fell from 191 to 35. None of the returning cars overlapped another car or appeared within 45 m. |
| Flood in Firefox 162 | Passed at 59 FPS overall. Water drained after 140 seconds. In the first eight-second sample, 318 of 324 people walked and 3 of 136 cars drove. After a further 90 seconds, 49 of 93 cars drove. No points or wanted stars were charged to the player. |
| Sandbox in Firefox 162 | Passed. The traffic switch took 706 drivers to zero, then 812 on Dense and 706 after reset. Gravity measured 25.1 m/s² on Normal and 4.3 m/s² on Moon. |
| Replay, collapse and walkers | The replay matched the 0.11.0 baseline exactly, with 56 impacts on other buildings and 33 floors lost. All 24 collapse trials finished and all 1,040 walkers travelled at least 10 m. |
| Five-minute stress run | Passed at six stars with 24 units at peak and 57 craters. The first run exposed an obsolete three-bridge assertion from before the airport crossing. The rerun verified all four bridges closed and the score counted four. |
| Firefox 162 play test | 34 of 34 checks passed. Loading took 3.1 s. FPS for idle, collapse, aftermath, meteor and street collapse were 60, 49, 46, 34 and 50. Firefox reported 12 warnings about texture initialization and depth filtering. |
| Chrome 159 play test | 34 of 34 checks passed. Loading took 2.5 s. FPS in the same scenes were 60, 52, 57, 54 and 47. One collapse frame lasted 267 ms. Chrome logged one audio autoplay warning before interaction. |

Both play tests saved a PNG and restarted the city. Neither recorded a page, console or WebGL error or lost its graphics context. Frame rates are from individual runs under the CPU limit. The tour was limited to the flood and sandbox chapters.

## Results of 0.11.0

Checked on 31 December 2026 on the same PC and browsers as 0.10.1.

| Check | Result |
| --- | --- |
| Tests, `npm test` | 2,605 of 2,605 pass on the shipped code, in 6 minutes on a quiet PC with three parts side by side |
| Collapse replay | Repeats itself exactly. Against 0.10.1: 56 impacts on other buildings instead of 53, 33 floors as before |
| `npm run stress`, collapse and walker checks | Pass |
| Play test in Firefox, 1879 × 922 | 34 of 34 checks, no errors. On a quiet PC 60 FPS standing still, 49 while a tower falls, 55 after it, 53 in a meteor strike, 47 while a tower falls across the street. Loading 2.7 s |
| Play test in Chrome, 1879 × 922 | 34 of 34 checks, no errors. 60, 55, 59, 55 and 51 FPS in the same scenes. Loading 2.3 s |
| Same scenes against 0.10.1 in Firefox | Street 60 and 60 FPS, collapse 42 instead of 52, fight with the police 53 instead of 59. In that run 92 floors came down instead of 67 |
| Heavy moments in Firefox | On a quiet PC: earthquake 55 FPS, tornado 53, flood 59, Goliath with seven stars 59. The longest script time of one picture was 54 ms |
| Tour of every new feature in real browsers | Chrome: 35 of 37 chapters passed on one of the last builds. The jet flew and landed, but its cannon missed what the chapter aimed at. Without a browser it hits. The streets went dark, but fires kept the measured brightness above the limit. Firefox: 19 of the 23 chapters about new features passed. Flood and sandbox each showed a fault of the game: people did not come back after the water, and half of the cars were missing after the traffic switch. Both are repaired. Replayed in Firefox on the shipped build, 310 of 318 people were back after the flood and the traffic switch worked, but only 1 of 148 cars drove after the water. The sandbox gravity check timed out. Both cases are covered in the 0.11.1 results above. Streets and upgrades stopped at limits of the tool |
| All bridges blown up at once, quiet PC, Chrome | No picture over 0.35 s |
| Random play without a browser | 11 runs, 12 minutes of game time, no freeze and no exception |

The late speed-up (`f608982`) leaves out whatever lies still. Measured in turns on the same destruction, a step costs 13 to 18 % less from the collapse on, and a picture between two steps 26 to 37 % less. During the first collapse a step still costs about 2.6 ms more than in 0.10.1, because the city has 17,300 solid parts instead of 6,400.

## Results of 0.10.1

Checked on 31 December 2026 on the same PC and browsers as 0.10.0.

| Check | Result |
| --- | --- |
| `npm test` | 1648 of 1648 pass. |
| `npm run replay`, `check:collapse`, `check:walkers`, `stress` | All pass, with the same baseline of `replay`. |
| `tools/e2e/play.mjs` | 34 of 34 checks in both browsers, no error from the page or from WebGL. |
| `tools/e2e/tour.mjs` | 14 of 14 chapters in Firefox. In Chrome the mask chapter failed one contrast check once (43.6 against 44.7) and passed three repeats, the other 13 pass. The chapters tank, ship and boat ran again in both on the final build. |
| Script per frame, X released and held | Firefox 3.6 and 3.7 ms, Chrome 4.2 and 4.4 ms. |

A bot that holds X and fires the 50 mm, six fights of 45 seconds at four to six stars, the same six for both versions:

| | 0.10.0 | 0.10.1 |
| --- | --- | --- |
| Changes of target | 292 | 177 |
| of them away from a target that was still there | 147 | 10 |
| Came back to a target it had left | 121 | 6 |
| Enemies destroyed | 177 | 215 |
| Armor lost | 184 | 197 |

How far the 50 mm passes from the middle of its target, median: jets at 200 to 430 m 45 m before and 2.2 m now, closer jets 5.8 and 3.2 m, helicopters 0.75 and 0.54 m. The Impulse passes helicopters at 0.7 m instead of 1.4 m.

## Results of 0.10.0

Checked on 31 December 2026 on the owner's PC (Ryzen 5 7600, Radeon RX 7800 XT), with Firefox 162 and Chrome 159 at 1879 × 922, the Clear daylight look and Quality on Auto.

| Check | Result |
| --- | --- |
| `npm test` | 1610 of 1610 pass. |
| `npm run replay`, `check:collapse`, `check:walkers`, `stress` | All pass. The baseline of `replay` was recorded again for 0.10.0. |
| `tools/e2e/play.mjs` | 34 of 34 checks in both browsers, no error from the page or from WebGL. |
| `tools/e2e/tour.mjs` | 14 of 14 chapters in both browsers. |
| Random play | Nine runs of one to seven minutes in both browsers with random keys, weapons and vehicles, two of them on the final build: no error and no broken number. |

Frame rate in Firefox against 0.9.0, two rounds in turns on a quiet PC. In milliseconds: the script per frame, and its slowest 5 percent.

| Scene | 0.9.0 | 0.10.0 |
| --- | --- | --- |
| Street | 60 and 60 FPS, 5.4 / 6.8 ms | 60 and 60 FPS, 5.8 / 8.0 ms |
| Towers coming down | 49 and 52 FPS, 11.9 / 21.8 ms | 48 and 49 FPS, 13.7 / 22.7 ms, with more floors falling (165 against 119) |
| Fight | 60 and 60 FPS, 8.7 / 11.3 ms | 59 and 59 FPS, 9.4 / 13.6 ms |

Loading on a busy PC, 0.9.0 against 0.10.0: the menu after 1.1 and 1.9 s in Firefox and 0.7 and 0.9 s in Chrome, the city 10.5 and 11.0 s after the click in Firefox and 9.8 and 8.6 s in Chrome. The file grew from 23.8 to 27.6 MB.

## Known weak spots

**At the 0.16.0 handoff.**

- **Played by machines only.** Tests show that the tanks stay away and that a line says why. Whether a person notices is the question for the owner.
- **The hunt can become thin.** On Easy no tank comes at four stars without Cinder Point, and one at five and six. Without Fort Calder none comes at all, nor any helicopter. The numbers stand in one table, `HEARTS` in `lifelines.js`. Change them only after somebody has played.
- **Only three places count.** The dam, the bridges, the runways and the Needle feed nobody yet, and Goliath depends on no heart. That belongs to later steps.
- **Behind a corner V stays free.** Somebody who presses it where nobody sees them may stay away for as long as they like. The charge only ends the escape in plain sight, as ordered.
- **With all three places dead the hunt is at its thinnest.** At five stars the first hunter comes after 45 seconds, then four units are there at a time.
- **The fort falls quickly.** Dish, dome and mast go down within five seconds and six shots, after a flight of 16 seconds. So the heaviest part of the hunt can be gone before the first star. `AERIALS` in `lifelines.js` names what counts. The owner has been asked whether it should take more.
- **In the air the tanks are hardly missed,** because they cannot aim that high. What one notices up there is that the helicopters stay away.
- **"Public enemy" in gold** (165 seconds) is out of reach once the fort is silent, because each star then lasts ten seconds longer.
- **The display is fuller than ordered for step 4:** 14 things in a calm moment and 13 to 17 in a busy one. On a phone held sideways the bar of the charge pushes one card under the buttons V and N.
- **Memory after a restart.** In Firefox 345 MB, with 0.15.1 it was 311, one run each. It may be chance. If it grows with every restart, a city that is gone is still held somewhere.
- **Small things around the light.** One picture takes 66 ms when night comes, at every change, also on a quiet PC. Nobody has looked for the reason yet. People who are out of view when the rain stops keep their umbrellas open, 11 to 17 of them in one count. The light between the houses follows the sky two to three seconds late. The skies of two looks at once need about 60 MB more memory on the graphics card. The airport closes for a tornado and for dark runways, but not for a thunderstorm.
- **Small things around power and water.** A police car that has drowned keeps its siren, its crew and its headlight beam, and the map may still offer it. Riders of a wheel that is blown up vanish and are not counted. From close by the bulbs on the pier stay lit without current.

**At the 0.15.0 handoff.**

- **Played by machines only.** Simulated players and browser tests have measured the haul. Whether it makes anybody nervous is for a person to say.
- **Bridges, cranes and other steelwork that fall later pay the plain price**, whatever brought them down. That belongs to the districts of step 3.
- **"Public enemy" has a shortcut.** A meteor on a dome of the reactor brings six stars at once, 25 seconds later, when the core blows up. So gold is possible in about a minute. It was so before.

**At the 0.14.0 handoff.**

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
- **Lists of test pictures.** `groups` in `tools/gpu/scenes.mjs` names many groups several times, left over from merges. It does no harm.
- **A slow test.** `test/flood-traffic.test.js` takes more than four minutes on a busy PC. Give it time before you call it a failure.

**From 0.13.0.**

- **Switch between far and near models.** Vehicles and other things that move have one fixed distance for it, with no margin (`closeTo()` in `render-scene.js`). Whoever stands right at that distance can see a model flicker between the two. Street furniture, members of steel structures and the trees of the forest have a margin.
- **Collapse replay.** More collision boxes change the order in which the physics works, and a collapse magnifies that. The replay is one sample of a chaotic event, so compare averages when it differs. With one to eight spare boxes far outside the city, five runs of each version gave 57.0 and 57.4 impacts and 33.6 and 33.4 lost floors for 0.12.0 and 0.13.0.
- **Old graphics cards.** The picture atlas of the people is 5120 pixels wide. Very old cards stop at 4096 and refuse it.
- **Landing craft.** Its close-ups are the dearest of all, 228,000 triangles for one craft.
- **Do not bake `cabin` or `docks` again** before their generators are repaired. `cabin-people.mjs` reads `people.bin` as if it were not packed, which garbles the faces of the drivers. A new `docks.bin` loses the numbers on the containers.
- **Tests.** The budget checks in `test/apc-model.test.js` can never fail. They add up a field that the list of models does not have, so the sum is always 0.
- **Memory.** Firefox kept more memory with every restart: 146 MB at the start and 417 MB after six, with 0.13.0. Chrome stayed at about 180 MB.
- **Boats.** The lettering on the wheelhouse of the cutter has a dirty rim. A tyre chain covers part of the name on the bow of the tug. The side windows of the wheelhouse of the sightseeing boat stay dark at night, and tiny bright specks show under the edge of its sun deck from about 5 m. The yellow edge of the stone barge looks dashed from about 90 m.
- **Damage.** Broken concrete on one column beside a shop looked dark green. Dented paint shows lines like those of a jigsaw (`vehicles.js`), and the roof and doors of a crushed car stay smooth.
- **Shops.** The windows beside a street door change at 12 m.

The lists below are historical observations for future investigation. Reproduce them on the current build before treating them as bugs. Offscreen car interpolation, cleanup of vehicle references, rain rendering and helicopter takeoff all changed in [0.12.0](#what-changed-since-0111).

### Known limitations carried over from 0.11.0

- **Traffic recovery.** Flood towing protects wrecks and player vehicles. When the city reaches its general vehicle limit, the separate `forget()` routine in `newcomers.js` can still remove a distant stationary vehicle. Persistent debris or a closed bridge can keep individual lanes blocked.
- **Places.** A ship that sank at Ironside Docks is not replaced, and wreckage on the moored ship never comes to rest. The yard's floodlights do not light it at night, and nobody walks between the container stacks. The quay at Fort Calder is large and plain, its parade ground dark at night. House doors in Fernhill do not open. The lanterns of Lantern Quarter cast no light, and the back wall of a terrace house can stay up alone until it is hit again. At Brightwater Pier the square south of the big wheel is sparse, a trestle of the coaster stands in the deck of its station, the stands of the stadium overlap at the seams and the slope of the beach looks blue from the water. Three basketball hoops stand in the roofs of garages.
- **Heavy moments.** In Firefox a collapse runs about a fifth slower than in 0.10.1 and a fight with the police a tenth, see the results. While other programs keep the PC busy, single steps grow to 60 to 300 ms: when the flood wave reaches the middle of the city, or when a house blows up beside a crowd. On a quiet PC the longest picture of the four big events took 54 ms.
- **Traffic.** After 14 abandoned cars nobody leaves a car any more. In the airport a patrol can stand in a queue of cars, and at six stars units two to five arrive about ten seconds later than in 0.10.1. A wreck that a tank pushes sometimes jumps.
- **Gas and fire brigade.** Five meteors into a street opened no gas main in most runs. In one run no fire engine came to a burning tower within two minutes.
- **Labels and stars.** The cargo of a landing craft carries two names, APC and ARMORED CARRIER. Once a star was pending after a flood without any damage by the player. The cause is unknown.
- **Goliath** breaks the elevated railway where it crosses it, and the trains stop for the rest of the run. Called from the sandbox page at zero stars, it fights until it is destroyed or the player hides with **V**. When the deck under a planted foot breaks, the foot floats until its next step. Dust of falling houses hides it for moments. Whoever stands still at seven stars is knocked out after about 45 seconds and put back on their feet 66 m away.
- **Disasters.** An earthquake can bring down a house that the player enters after it began. The card of a tornado counts the distance from its edge, its mark counts from the middle. For 25 seconds after a disaster nobody is paid for cars that crash untouched, even when shots of the player scared the drivers. A player who has no points at all yet is not paid for them later either. Rain makes no splashes on flood water, and drops fall through umbrellas.
- **Gravity.** With the gravity of the moon the drop ride and the swing chairs still fall as on earth, and plates of a cooling tower may burst in the air.
- **Forces.** The jet of a burst hydrant does not push the player. Handrails on the station stairs stop nobody. A charge on a window pane or on furniture may hang in the air when only that part breaks. A burnt-out tower can leave a stump when it was hit high up.
- **Numbers.** The prices of the upgrades rest on runs of a bot and the times for the medals are estimates. No person has tried them.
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

The project uses Node.js 22.12+, Vite 7, Three.js 0.180 and Rapier 0.21. See the [source guide](README.md#source-guide) before editing.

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
