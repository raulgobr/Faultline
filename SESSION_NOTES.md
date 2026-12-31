# Faultline restart handoff

Saved 31 December 2026. The workspace is `~/Desktop/Destroyer`. This handoff covers version **0.10.1**: the nine wishes that the owner sent on the evening of 30 December (0.10.0), and a new lock for **X** (0.10.1).

**`Faultline.html` in the main folder is version 0.10.1.** Run `npm run build` there after a change to the source. Clear daylight (A) is the default look. **G** cycles the three looks and **J** shows the frame-time panel. Keep the existing storage key `faultline.prefs.v1`, so saved settings and records carry over.

## Restart

From a terminal, start a fresh session in this folder.

```sh
cd ~/Desktop/Destroyer && ./codex-10
```

The local executable passes `agents.max_concurrent_threads_per_session=10` to Codex. The launcher does not start agents automatically. Check the new session's capacity and instructions before delegating. Plain `codex` does not use this override.

Restarting Codex needs no game reload. Reloading the game resets the current city.

## Files to open

| File in Desktop → Destroyer | Purpose |
| --- | --- |
| [Faultline.html](Faultline.html) | Offline game. The menu shows **0.10.1**. |
| [README.md](README.md) | Owner guide: controls, gameplay, settings, tools, source guide, build and test commands. |
| [ARTWORK.md](ARTWORK.md) | Generated pictures, photographed skies and surfaces, the human bodies and their clothes, with sources and licences. |
| [src/render/README.md](src/render/README.md) | Renderer passes, module shape, shader and material rules. |
| [reports/Faultline-Report-0.8.0.html](reports/Faultline-Report-0.8.0.html) | Audit of 0.7.5, results of 0.8.0 and the engine verdict. Its measurements are in `audit/results-080/`. |
| [reports/Faultline-Realism-Results.html](reports/Faultline-Realism-Results.html) | 0.7.5 before-and-after report. Its evidence is in `audit/realism-075/`. |
| [reports/Faultline-audit.html](reports/Faultline-audit.html) and [reports/Faultline-Realism-Audit.html](reports/Faultline-Realism-Audit.html) | Earlier audits. Keep their measurements separate from 0.8.0. |
| [audit/study.json](audit/study.json) and [audit/findings.json](audit/findings.json) | Saved measurements and the finding register. |

Older builds are in `archive/` (0.10.0, 0.9.0, 0.8.0, 0.7.5, 0.7.4, 0.7.3 and 0.2.0). `Faultline-City.html` is a relative symlink to `Faultline.html`. Keep it working. The root folder was tidied on 31 December 2026: reports, pictures and the video moved to `reports/`, the two builds without a version number to `archive/older-builds/`, early test pictures to `archive/test-screenshots/`. See [Folders](README.md#folders).

## What changed since 0.10.0

The owner's words: "change the way X works on locking on target. it should lock on the most dangerous target first until its gone and then switch to the next one".

- **The lock** (`focus()` and `keep()` in `targets.js`). Up to 0.10.0 every picture chose anew, and the healthiest unit of a class came first. So X left whatever was damaged, and any car that drove through the line cost the lock. Now `held` remembers the target. It ends when the target is destroyed, falls, flies past or stays hidden for 1.5 seconds. Nothing that turns up later takes it away. A new press within 5 seconds goes on with the same target, unless a missile is in reach.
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

1. Shadow maps are drawn for the sun and for each flash, then the room interiors.
2. The geometry pass fills albedo, normal, emission and depth, using the photographed surfaces. People are bent in the vertex shader from a texture with their bones, for this picture and the one before.
3. Occlusion, city light, reflections and per-pixel sunlight are computed from those buffers.
4. Lighting adds sun, sky, bounced light and the lamps of open storeys to one HDR image. Ground light, haze, dust and particles are blended into it. With the mask on, `post-mask.js` replaces this by heat.
5. The temporal filter, exposure, bloom, tone curve and finish turn that image into the canvas.

The pass table with file names is in `src/render/README.md`.

## How to verify a change

1. Run the test files nearest to the change first, for example `npm test -- test/render-renderer.test.js` or `npm test -- test/render-glsl.test.js`. Compare IDs or booleans, never whole physics worlds.
2. Run `npm test` (serial, one file at a time).
3. Run `npm run replay` (compares with `scripts/replay-baseline.json`; after an intended change of the collapse, record a new one with `npm run replay -- --record`), `npm run check:collapse`, `npm run check:walkers` and `npm run stress` one at a time. They need no browser.
4. Run `npm run build`, then open the new `Faultline.html` and check the menu reads 0.10.1.
5. Graphics and sound checks need a browser on a quiet machine. Use `node tools/gpu/run.mjs city` (the groups are listed in `tools/gpu/scenes.mjs`), `node tools/sky/run.mjs`, `node tools/audio/run.mjs` or `node tools/e2e/play.mjs Faultline.html --browser=both`.
6. The tour plays every feature of 0.10.0 with keys and mouse: `node tools/e2e/tour.mjs Faultline.html --browser=firefox`, or single chapters with `--only=tank,ship`.
7. Frame rate against an older build, in turns within the same minutes: `node tools/e2e/rate.mjs archive/v0.10.0/Faultline.html Faultline.html --browser=firefox`.
8. CPU cost without a browser: `node tools/sim/bench.mjs` and `node tools/sim/draw.mjs --against=<folder>`. The ratio holds on a busy machine; absolute numbers do not.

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
