# Faultline project handoff

Saved 1 January 2027 in `~/Desktop/Destroyer`. **Faultline 0.13.0** draws what is near the player in far more detail: vehicles, people, plants, buildings and rooms. Rules, weapons, controls and pursuit are those of 0.12.0.

**Current state.** [v0.13.0](https://github.com/raulgobr/Faultline/releases/tag/v0.13.0) is released on GitHub since 1 January 2027 and in place as `Faultline.html`. The [repository](https://github.com/raulgobr/Faultline) is public. Pushing and publishing need a yes from the owner. The release before is [v0.12.0](https://github.com/raulgobr/Faultline/releases/tag/v0.12.0) at `fec8961`. The owner posts the Reddit draft of 0.12.0.

**Where to start.** Codex reads [AGENTS.md](AGENTS.md) and Claude Code reads [CLAUDE.md](CLAUDE.md). Both lead to this file. Read [Next steps](#next-steps), [What changed since 0.12.0](#what-changed-since-0120) and [Known weak spots](#known-weak-spots) before the first change.

**Open `Faultline.html` in Desktop → Destroyer.** The menu reads **v0.13.0**. The shortcut `Faultline-City.html` points to the same file. Finish the current run before reloading. The city resets on reload. Saved preferences and records still use `faultline.prefs.v1`.

To see the new detail, choose **Play sandbox**, hold **C** to come down and press **F** to walk. Go up to a parked car, a front door, a tree or a person. With **Settings → Quality** on High the detailed models appear from the furthest away. **G** cycles the five looks, **J** shows frame times and **K** saves a picture.

## Next steps

The owner's order of 1 January 2027 for the next version: a large and busy airport with planes that take off and land, more land with other buildings, mountains and forests, forests that catch fire, birds and other animals, and a nuclear plant whose explosion takes its block and the surroundings with it. After that a full HTML report on how the parts of the game could connect better and what should go.

1. **Publish only after a yes from the owner.** A release is a push of `main`, a tag and a GitHub release with `Faultline.html` and `SHA256SUMS.txt`. README.md links to the release of its own version, so do all of it in one go.
2. **Watch the size.** GitHub warns about files above 50 MB and refuses them above 100 MB. The game has 70.8 MB, nearly all of it models and pictures.
3. **Speed in Firefox, if the owner asks for more.** The seconds after a collapse and a meteor are the two moments that got slower, see [the results](#results-of-0130). Two thirds of the script time there belong to the simulation, in 0.12.0 as well. A profile in Chrome, six seconds after a tower fell, gave 12.7 of 19 ms per picture: physics engine 3.0, traffic 2.7, falling pieces 1.6, people 1.4, pursuers and their routes about 1.5. So start with traffic far from the player. Drawing comes second. The shadow maps draw 107 shapes in place of 33. Not tried yet: small inner parts of shops and petrol stations need no shadow (`castStill()` in `src/game/render-scene.js`, `solidParts()` in `src/game/close-ups.js`), and the shapes `wires0` and up, which hold one span each (`src/game/areas/power-lines.js`), could share one mesh.
4. **After a change of a model** in `tools/models/` or `tools/people/`, bake it as described in [Baked models](src/render/README.md#baked-models), and leave `cabin` and `docks` alone until their generators are repaired.

Branches on this PC: `v0.13` holds the single steps of this version with every state of the model files, and `main` has the result as one commit. `docks-step2` is an unfinished second step for Ironside Docks, neither baked nor tested. Do not push either of them.

## Release and backup

- The 0.13.0 portable game has SHA-256 `3b66a432d2b2d0d4be0628fcfe5db3a2dc42e1a889bb2d41a320c2fbc8b41b3f`. See [the results](#results-of-0130).
- `archive/v0.12.0/Faultline.html` retains the last 0.12.0 file, SHA-256 `d80d4fe0fd97cef276d2bcc03492d53e230bd8345156c884ab58cfa303885f2c`. See [the results](#results-of-0120).
- `archive/v0.11.1/Faultline.html` has SHA-256 `611d802c90dff95ad6e572c20ffade4e2f90e62860c8a383f36b33c6f5293a3e`, `archive/v0.11.0/Faultline.html` has `3123946267b9de6415544a73bdad02f6340aa4810cbb40dec29ef239f8b83c59`.
- The [v0.12.0 release](https://github.com/raulgobr/Faultline/releases/tag/v0.12.0) has the previous game, its checksum, the trailer and the media pack. The [v0.11.1 release](https://github.com/raulgobr/Faultline/releases/tag/v0.11.1) has that game and three ZIP files with older builds and evidence. See [Folders](README.md#folders).
- The [Reddit draft](reports/Reddit-v0.12.0/Reddit-post.txt), the trailer and the screenshots show 0.12.0. To restore the media, extract [Faultline-v0.12.0-Reddit.zip](https://github.com/raulgobr/Faultline/releases/download/v0.12.0/Faultline-v0.12.0-Reddit.zip) into `reports/`.
- Build changes with `npm run build`. The portable file and the shortcut are tracked on `main` from 0.11.1 onward. Test other branches in a checkout of their own, so that neither file is replaced.

**Open with the owner**

- How violent the game may be. It has blood, wounds and heavy falls, but no severed limbs. The owner was asked and has not answered.
- What nobody has judged yet: the sound and the music by ear, the prices of the upgrades, the times for the medals, a real gamepad. Ask for impressions after they have played.
- Number 8 of the list of ideas, a replay of a collapse, was left out by the owner on purpose.

**Learned about working here**

- Use all available agents for independent tasks, per the owner. Reserve two physical cores on this PC. Use `nice -n 19 taskset -c 0-3,6-9` for the heavy work. Run the browser checks one at a time when the player is away.
- For 0.13.0 about fifty agents worked at the same time. What made that possible: one written brief, a file format and a kit of small pieces before anything else, a git worktree and files of its own for each agent, a queue for every script and browser, and one lead who merged every few minutes.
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
| [Faultline.html](Faultline.html) | Offline game. The menu shows **0.13.0**. |
| [README.md](README.md) | Owner guide: controls, gameplay, settings, tools, source guide, build and test commands. |
| [ARTWORK.md](ARTWORK.md) | Generated pictures, photographed skies and surfaces, models and people, with sources and licences. |
| [src/render/README.md](src/render/README.md) | Renderer passes, baked models, module shape, shader and material rules. |
| [reports/Faultline-Report-0.8.0.html](reports/Faultline-Report-0.8.0.html) | Audit of 0.7.5, results of 0.8.0 and the engine verdict. Its measurements are in `audit/results-080/`. |
| [reports/Faultline-Realism-Results.html](reports/Faultline-Realism-Results.html) | 0.7.5 before-and-after report. Its evidence is in `audit/realism-075/`. |
| [reports/Faultline-audit.html](reports/Faultline-audit.html) and [reports/Faultline-Realism-Audit.html](reports/Faultline-Realism-Audit.html) | Earlier audits. Keep their measurements separate from 0.8.0. |
| [audit/study.json](audit/study.json) and [audit/findings.json](audit/findings.json) | Saved measurements and the finding register. |

Older builds are in `archive/` (0.12.0, 0.11.1, 0.11.0, 0.10.1, 0.10.0, 0.9.0, 0.8.0, 0.7.5, 0.7.4, 0.7.3 and 0.2.0). `Faultline-City.html` is a relative symlink to `Faultline.html`. Keep it working. The root folder was tidied on 31 December 2026: reports, pictures and the video moved to `reports/`, the two builds without a version number to `archive/older-builds/`, early test pictures to `archive/test-screenshots/`. See [Folders](README.md#folders).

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
- **Difficulty** (`src/game/difficulty.js`). At six stars Easy, Medium and Hard allow 2/3/2, 3/4/3 and 4/5/4 active F-16s, tanks and police cars. The caps include vehicles on their way, also those on a landing craft. Lowering the difficulty recalls the surplus. The first patrol and the timing of the stars are the same on all levels.
- **The base.** Fort Calder has seven parked tanks, three armored carriers, eight army trucks, six helicopters, two fighters and the armed cutter. A rotor that strikes something charges for the blade once and still permits damage to the hull.
- **Map edge.** The concrete wall west of Rampart Road in Ironside Docks is the outer limit of the city by design. The buildings beyond it are scenery.
- **Memory and drawing.** The end of a run clears traffic probes, power callbacks, shadow owners, light map generators and dust references. The renderer allocates poses for display only when it needs them.

## What changed since 0.11.0

The flood in 0.11.0 could leave 124 cars across the lanes near the player. Five minutes later only 22 of 186 cars were moving, down from 78 of 190 before the wave. The old browser check passed even once when only one car moved.

- `flood-tow.js` saves the lane or parking space before the water takes a car. Over the first 67.5 seconds after drainage, towing checks each stranded vehicle once. It retries cars within 45 m, in sight, held, grappled or about to explode. Wrecks and cars the player has driven are exempt from flood towing.
- `traffic-around.js` admits returning drivers between 12 and 150 seconds after drainage, or later if the road stays blocked, visible or too close. The same rules apply to these drivers during a map jump or traffic change. Another flood suspends arrivals. `newcomers.js` accounts for the cars awaiting collection so the replacement queue does not accidentally cause old wrecks to be removed.
- Cars swept away during turns return on the incoming block, including at a quay. `roadBounds()` in `road-course.js` gives the same rotated vehicle dimensions to drivers and to the placement check. Parked cars keep their height and heading, avoid new craters and can return off the street grid, including at the Cinder Point loading rack. A customer returning to an intact pump can still be rammed into it.
- `tools/e2e/tour-disasters.mjs` checks walkers after drainage and measures traffic again 90 seconds after that first sample. The probe counts cars with drivers that actually move over eight seconds. `tour-missions.mjs` waits for a hover before switching off flight to measure gravity.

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

- **Renderer** (`src/render/`). A deferred HDR renderer with ambient occlusion, contact shadows, screen-space reflections, a city light volume, a temporal filter, auto exposure, bloom and a tone curve. Smoke, fire, sparks and glass shards are lit volumes. The standing city stays on the graphics card between frames.
- **Light and sky.** Each look uses a photographed sky from Poly Haven (CC0), packed by `tools/art/build-sky.py`. The game draws the sun disc itself.
- **Surfaces.** Sixteen photographed PBR materials (`public/art/pbr/`). Trees come from six species with a leaf atlas.
- **Traffic and harbour.** Road cars use lofted bodies. Distant traffic runs at a quarter rate.
- **Collapse.** A tower breaks where it is hit. The part above leans, shatters into irregular blocks and crushes the storeys below bay by bay (`collapse.js`, `front.js`, `crush-front.js`, `block.js`, `snap.js`, `crumple.js`). What is crushed becomes loose slabs and a pile that grows with the masonry in it and buries what lies there (`spoil.js`, `debris.js`, `burial.js`, `ruins.js`).
- **Loading and recovery** (`startup.js`, `graphics.js`, `capture.js`). The city is built in small steps behind the menu. A lost graphics context is rebuilt during play. **K** saves a screenshot without pausing.
- **Settings.** **Quality** (Auto, High, Medium, Low), **Render scale** and **Sharpen image**.

## How the frame is drawn

1. Shadow maps are drawn for the sun and for each flash, then the room interiors. The near map and the wide one take turns, each about every 30 ms.
2. The geometry pass fills albedo, normal, emission and depth, using the photographed surfaces. People are bent in the vertex shader from a texture with their bones, for this picture and the one before.
3. Occlusion, city light, reflections and per-pixel sunlight are computed from those buffers.
4. Lighting adds sun, sky, bounced light and the lamps of open storeys to one HDR image. Ground light, haze, dust and particles are blended into it. With the mask on, `post-mask.js` replaces this by heat.
5. The temporal filter, exposure, bloom, tone curve and finish turn that image into the canvas.

The pass table with file names is in `src/render/README.md`.

## How to verify a change

1. Run the test files nearest to the change first, for example `npm test -- test/render-renderer.test.js` or `npm test -- test/render-glsl.test.js`. Compare IDs or booleans, never whole physics worlds.
2. Run `npm test` (serial, one file at a time).
3. Run `npm run replay` (compares with `scripts/replay-baseline.json`; after an intended change of the collapse, record a new one with `npm run replay -- --record`), `npm run check:collapse`, `npm run check:walkers` and `npm run stress` one at a time. They need no browser.
4. Run `npm run build`, then open the new `Faultline.html` and check the menu reads 0.13.0.
5. Graphics and sound checks need a browser on a quiet machine. Use `node tools/gpu/run.mjs city` (the groups are listed in `tools/gpu/scenes.mjs`), `node tools/sky/run.mjs`, `node tools/audio/run.mjs` or `node tools/e2e/play.mjs Faultline.html --browser=both`.
6. The tour plays every feature with keys and mouse: `node tools/e2e/tour.mjs Faultline.html --browser=firefox`, or single chapters with `--only=difficulty,missile,helicopter,jet,tank,ship`. An unknown name prints the list.
7. Frame rate against an older build, in turns within the same minutes: `node tools/e2e/rate.mjs archive/v0.12.0/Faultline.html Faultline.html --browser=firefox`.
8. CPU cost without a browser: `node tools/sim/bench.mjs` and `node tools/sim/draw.mjs --against=<folder>`. The ratio holds on a busy machine; absolute numbers do not.
9. What the big events cost in the browser: `node tools/e2e/strain.mjs Faultline.html --only=quake,tornado,flood,boss`.
10. Random play without a browser, which finds crashes and freezes: `node tools/sim/soak.mjs`. Its head explains the options.

Frame times fall for about fifteen seconds after the start, until the browser has compiled the busy code: from 17 to 5 ms of script per picture in Chrome, in 0.12.0 as well as in 0.13.0. Standing still in a street, both versions cost the same after that. The first phases of the play test and of the rate tool lie inside this time, and the phases of the play test last only two to four seconds. So compare two builds with the same tool in the same minutes, and look at the later phases of the rate tool first.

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

**At the 0.13.0 handoff.**

- **Switch between far and near models.** Vehicles and other things that move have one fixed distance for it, with no margin (`closeTo()` in `render-scene.js`). Whoever stands right at that distance can see a model flicker between the two. Street furniture and members of steel structures have a margin of 2 m.
- **Collapse replay.** Its baseline was recorded again. The sightseeing boat, the tug, its barge and three street carts got finer collision boxes, and all other boxes of the island are the same as in 0.12.0. More boxes change the order in which the physics works, and a collapse magnifies that. The replay is one sample of a chaotic event, so compare averages when it differs. With one to eight spare boxes far outside the city, five runs of each version gave 57.0 and 57.4 impacts and 33.6 and 33.4 lost floors for 0.12.0 and 0.13.0.
- **Old graphics cards.** The picture atlas of the people is 5120 pixels wide. Very old cards stop at 4096 and refuse it.
- **Landing craft.** Its close-ups are the dearest of all, 228,000 triangles for one craft.
- **Do not bake `cabin` or `docks` again** before their generators are repaired. `cabin-people.mjs` reads `people.bin` as if it were not packed, which garbles the faces of the drivers. A new `docks.bin` loses the numbers on the containers.
- **Tests.** The budget checks in `test/apc-model.test.js` can never fail. They add up a field that the list of models does not have, so the sum is always 0.
- **Memory.** Firefox keeps more memory with every restart, as in 0.12.0: 146 MB at the start and 417 MB after six. Chrome stays at about 180 MB.
- **Boats.** The lettering on the wheelhouse of the cutter has a dirty rim. A tyre chain covers part of the name on the bow of the tug. The side windows of the wheelhouse of the sightseeing boat stay dark at night, and tiny bright specks show under the edge of its sun deck from about 5 m. The yellow edge of the stone barge looks dashed from about 90 m.
- **Damage.** Broken concrete on one column beside a shop looked dark green. Dented paint shows lines like those of a jigsaw (`vehicles.js`), and the roof and doors of a crushed car stay smooth.
- **Shops.** The windows beside a street door change at 12 m.

**From 0.12.0.** The street collapse in Firefox ran at 39 FPS instead of 50 in one comparison. Repeat comparable runs before drawing a conclusion.

The lists below are historical observations for future investigation. Reproduce them on the current build before treating them as bugs. Offscreen car interpolation, cleanup of vehicle references, rain rendering and helicopter takeoff all changed in [0.12.0](#what-changed-since-0111).

### Known limitations carried over from 0.11.0

- **Traffic recovery.** Flood towing protects wrecks and player vehicles. When the city reaches its general vehicle limit, the separate `forget()` routine in `newcomers.js` can still remove a distant stationary vehicle. Persistent debris or a closed bridge can keep individual lanes blocked.
- **Places.** A ship that sank at Ironside Docks is not replaced, and wreckage on the moored ship never comes to rest. The yard's floodlights do not light it at night, and nobody walks between the container stacks. The quay at Fort Calder is large and plain, its parade ground dark at night. House doors in Fernhill do not open. The lanterns of Lantern Quarter cast no light, and the back wall of a terrace house can stay up alone until it is hit again. At Brightwater Pier the square south of the big wheel is sparse, a trestle of the coaster stands in the deck of its station, the stands of the stadium overlap at the seams and the slope of the beach looks blue from the water. Three basketball hoops stand in the roofs of garages.
- **Heavy moments.** In Firefox a collapse runs about a fifth slower than in 0.10.1 and a fight with the police a tenth, see the results. While other programs keep the PC busy, single steps grow to 60 to 300 ms: when the flood wave reaches the middle of the city, or when a house blows up beside a crowd. On a quiet PC the longest picture of the four big events took 54 ms.
- **Traffic.** After 14 abandoned cars nobody leaves a car any more. In the airport a patrol can stand in a queue of cars, and at six stars units two to five arrive about ten seconds later than in 0.10.1. A wreck that a tank pushes sometimes jumps.
- **Gas and fire brigade.** Five meteors into a street opened no gas main in most runs. In one run no fire engine came to a burning tower within two minutes.
- **Labels and stars.** The cargo of a landing craft carries two names, APC and ARMORED CARRIER. Once a star was pending after a flood without any damage by the player. The cause is unknown.
- **Goliath** breaks the elevated railway where it crosses it, and the trains stop for the rest of the run. Called from the sandbox page at zero stars, it fights until it is destroyed or the player hides with **V**. When the deck under a planted foot breaks, the foot floats until its next step. Dust of falling houses hides it for moments. Whoever stands still at seven stars is knocked out after about 45 seconds and put back on their feet 66 m away.
- **Disasters.** An earthquake can bring down a house that the player enters after it began. The card of a tornado counts the distance from its edge, its mark counts from the middle. For 25 seconds after a disaster nobody is paid for cars that crash untouched, even when shots of the player scared the drivers. Rain makes no splashes on flood water, and drops fall through umbrellas.
- **Gravity.** With the gravity of the moon the drop ride and the swing chairs still fall as on earth, and plates of a cooling tower may burst in the air.
- **Forces.** The jet of a burst hydrant does not push the player. Handrails on the station stairs stop nobody. A charge on a window pane or on furniture may hang in the air when only that part breaks. A burnt-out tower can leave a stump when it was hit high up.
- **Numbers.** The prices of the upgrades rest on runs of a bot and the times for the medals are estimates. No person has tried them.
- **Gamepad.** Tested with a simulated one, never with a real one. It only vibrates in Chrome.
- **Fire and smoke.** Large flames close by show a grid of dots while the resolution is reduced, and black smoke comes as single balls.
- **Sound and music** were measured, not heard. With the map open, loops hold their last level.
- **Random play** (`tools/sim/soak.mjs`) found no freeze and no exception, but it only covers about 12 minutes of game time, 2 of them with all districts and full traffic. Lists that grow were not checked. After a restart the tool still finds one old city in memory. Memory did not grow over four cities.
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
- Nobody has listened to the sounds on speakers yet, neither those of 0.10.0 nor the jets and missiles of 0.9.0. They were measured, not heard.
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
| `npm test` | Full serial suite with a 512 MiB JavaScript heap limit per process. |
| `npm run replay` | Two-shot collapse and neighbouring damage against stored measurements. |
| `npm run check:collapse` and `npm run check:walkers` | Run separately: collapse trials and street activity. |
| `npm run stress` or `npm run stress -- --long` | Five or fifteen simulated minutes without rendering. |
| `npm run build` | Generate `dist/` and `Faultline.html`. |
| `npm run audit` | Rebuild `reports/Faultline-audit.html` from saved evidence. Does not remeasure. |

The earlier freeze coincided with a test failure that printed a huge cyclic physics object. Keep logs bounded and avoid running several heavy checks together. The long simulation is evidence about physics and memory only, not about frame rates. If the player reports a slowdown, check their renderer and live FPS before attributing a cause.
