# Faultline · Alpha v0.16.0

**[Download Faultline.html · 84.0 MB](https://github.com/raulgobr/Faultline/releases/download/v0.16.0/Faultline.html)** · [30-second trailer of 0.12.0](https://github.com/raulgobr/Faultline/releases/download/v0.12.0/Faultline-v0.12.0-Trailer.mp4) · [Controls](#controls) · [Weapons](#weapons-and-powers) · [Troubleshooting](#graphics-saves-and-recovery) · [Build from source](#development)

Faultline is a first-person destruction sandbox set in Breakwater City. Fly between towers, cut through their supports and follow the falling floors into the next building. Burn the refinery, and half as many tanks come after you. Take out all four bridges, and the army has to come by boat. Around the city lie an airport with planes that come and go, forests that catch fire, mountain villages, a dam and a nuclear power station.

## How to play

1. **Download [Faultline.html](https://github.com/raulgobr/Faultline/releases/download/v0.16.0/Faultline.html)** or choose it under **Assets** on the [release page](https://github.com/raulgobr/Faultline/releases/tag/v0.16.0). This one file contains the entire game and works offline.
2. **Open the downloaded file** in a recent desktop version of Chrome or Firefox. Double-click it in Downloads or drag it into a browser window. A keyboard, mouse and hardware acceleration give the best experience.
3. **Choose Play sandbox** for a city with no time limit. You start hovering above the plaza with **1 · Impulse** equipped. Aim at the orange ring low on the tower to your right and **left-click** twice. The tower falls across the street onto the next one. Press **T** to watch in slow motion, and **T** again to return to full speed.

[![An Impulse blast tears through a glass tower in Breakwater City. Download the 30-second gameplay trailer.](reports/preview-0.12.0.jpg)](https://github.com/raulgobr/Faultline/releases/download/v0.12.0/Faultline-v0.12.0-Trailer.mp4)

### Your first minute

| Try this | How |
| --- | --- |
| Fly over the city | Move with **WASD**, aim with the **mouse**, hold **Shift** to boost, **Space** to rise and **C** to descend. Press **L** if you lose mouse control. |
| Get away with it | Once the first star appears, what you earn goes into the **haul** under the stars. It is yours when the last star is gone. So get out of sight, behind buildings or in the dust. If they see you, press **V**: it makes you invisible for 8 seconds. Fly around a corner or two and press **V** again. The stars only fade once you are back. |
| Make a crater | Press **4**, aim at the street and **left-click**. Use **1–0** or the mouse wheel to change tools. |
| Fly a helicopter | Press **M**. Open **Vehicles & landmarks** and choose **Helicopter · Fort Calder** under **Vehicles to drive**. Select **Street → Reappear**, press **Z** to board and hold **Space** while the rotor spins up. |
| Ride up the mountain | Press **M**, choose **Highmoor** and double-click the street in front of the cable car. Walk into a cabin and it takes you to the summit. Run over the end of the glider ramp there to sail back down. |
| Drive a tank | Follow the same map steps with **Battle tank · Fort Calder**. Press **Z** to board, **WASD** to drive and **left-click** to fire. **Z** gets you out. |
| Change the rules | Press **U** to trigger a tornado, flood or earthquake. For uninterrupted demolition, set **Police stars → None** before the first star appears. Later it costs half of your haul. Choose **Back to normal** to restore the default rules. |
| Reset or pause | **R** returns you to the plaza with all the damage intact. While the police see you it needs a full [charge](docs/player.md#getting-away). **Esc** opens the pause menu. Choose **Controls** for help or **Restart** for a fresh city. |

For a challenge, choose **Missions** or try to beat your best score in a two-minute **Time attack**. **Settings → Pursuit → Difficulty** offers Easy, Medium and Hard. Easy is the default.

[More things to try](docs/player.md#first-flight) · [Vehicles](#vehicle-controls) · [Aircraft](#aircraft-controls) · [Districts and bridges](docs/player.md#districts-bridges-and-terrain) · [Pursuit and scoring](docs/player.md#pursuit-and-scoring)

## What is new in 0.16.0

The hunt lives on the same lines as the city. Three places feed it, and what you destroy there is missing from everything that comes after you, for the rest of the run. Weapons, vehicles and missions are those of 0.15.0.

| What | How it works |
| --- | --- |
| Three hearts of the hunt | **Fort Calder** commands it, **Cinder Point** gives it fuel and **Dynamo Flats** the power for its cameras. Destroy one and it stays dead until you restart. Without the fort no tank and no helicopter comes. [What each of them costs the hunt](docs/player.md#what-the-hunt-lives-on). |
| One line of news | News, hints and the names of the districts stand in one place in the upper middle, one at a time. The news says what happened and what follows from it, such as **Cinder Point burns · Half as many tanks come, and late**. News stands until you have had time to read it. Only a danger or the answer to a key interrupts it. |
| Vanishing has a price | While somebody sees you, **V** hides you for 8 seconds at most. A jump on the map takes the whole charge, and so does **R**, the way back to the plaza. A small bar under the stars shows it. It fills up again in 40 seconds. Out of their sight all of this is free, and without stars there is no limit. |
| Day, night and weather | They change by themselves. In the dark and in a thunderstorm they see you from about half as far, and in the storm no helicopter takes off. **G** holds the light that you like. **Changes by itself** is the sixth choice. |
| Water and power | At Brightwater Pier the big wheel runs out and the coaster stops when the power fails, and they go on when it is back. The people in the gondolas wave for help, and one of the two fire engines of the city is tied up there for about three minutes, until its crew has brought them down. A car that ends up in a flooded crater stalls for good. Trucks and tanks drive on. |
| Less on the screen | Five places for messages are one now. The reports **House on fire**, **Track broken**, **Train derailed** and **Petrol station destroyed** are gone, because you can see all that. |

[Earlier versions from 0.8.0 to 0.15.0](docs/releases.md)

**Upgrading?** Finish your current run before reloading. The city resets on reload. Reopen `Faultline.html` and check for **v0.16.0** on the menu. The [previous release](https://github.com/raulgobr/Faultline/releases/tag/v0.14.0) has the 0.14.0 game, and the [0.11.1 release](https://github.com/raulgobr/Faultline/releases/tag/v0.11.1) an [archive of earlier builds](https://github.com/raulgobr/Faultline/releases/download/v0.11.1/Faultline-archive.zip).

## First flight

[Try a chain collapse, a refinery fire or a bridge collision](docs/player.md#first-flight). Press **M** to pick a destination. To explore on foot, select **Street** and choose **Reappear**.

## Controls

| Action | Keyboard and mouse |
| --- | --- |
| Move and boost | WASD and Shift |
| Aim | Mouse or arrow keys |
| Fire, strike or throw a held object | Left click or Enter |
| Equip a weapon or power | 1–0, or mouse wheel |
| Set off the charges | Y, one after the other. Hold it for all at once |
| Missions, upgrades, sandbox | O, I, U. The same key or Esc goes back to the game |
| Grab a vehicle, loose object or building panel, then throw it | Right click or E, then repeat |
| Pull yourself toward a surface | Hold Q |
| Launch or rise | Space |
| Descend in flight | C, including C + W |
| Toggle flight | F |
| Return to the plaza. While somebody sees you, with a full charge only | R |
| Get in or out of a vehicle | Z |
| Put the mask on or take it off | N |
| Vanish or reappear. While somebody sees you, for 8 seconds at most | V |
| Open or dismiss the teleport map | M |
| Move the map marker | Click, arrows for 1 m or Shift + arrows for 10 m |
| Reappear at the marker | Reappear button, Enter on the map or double-click |
| Lock the most dangerous enemy | Tap X to pick the highest threat again. Hold X to keep tracking |
| Toggle quarter-speed simulation | T |
| Show or hide run stats | B |
| Change the light: daylight, golden hour, after rain, night, thunderstorm, or one that changes by itself | G |
| Show or hide the frame-time panel | J |
| Save a PNG without the HUD during play | K or the camera button |
| Save a PNG without the HUD or weapon | Shift + K |
| Hide or show the display. The weapon stays | H |
| Recapture the mouse | L or click the game |
| Pause or resume | Esc or P |

### Vehicle controls

| In a vehicle | Keyboard and mouse |
| --- | --- |
| Drive and steer | WASD |
| Full speed | Shift. In a car it also lets the rear slide |
| Look and aim | Mouse |
| Fire | Left click. A tank, an armored carrier and the coast guard cutter have a gun of their own. Anywhere else you fire your ranged weapons. Blades stay stowed |
| Machine gun of a tank | E |
| Horn of a car. Siren of a police car, fire engine or ambulance, on and off | E |
| Handbrake of a car, horn of a ship | Space |
| Get out | Z |

When a vehicle is shot to pieces, you are thrown clear.

Almost everything with wheels can be driven. New places to look:

| Vehicle | Where |
| --- | --- |
| Haul truck and bulldozer | Greyrock Quarry, in the pit |
| Tractors and harvester | Goldfield, in the fields and beside the barns |
| Loaded hay truck | Goldfield, beside the straw stack. A spark or a shot sets its bales on fire. They burn for a minute and light whatever you drive it into. Get out in time: halfway the tank goes up |
| Baggage tractor, aircraft fueller, apron bus, push-back tug and more | At the gates of Breakwater International, while an airliner stands there |
| Airfield fire tender | In front of the fire station at Breakwater Field |
| Timber harvester | At the edge of the wood above the sawmill in Pinewood. It saws off every tree that its head reaches |
| School bus | Near the shops of Pinewood |
| Snow groomer | Beside the ski jump in Highmoor |
| City bus, box truck, log truck, dump truck, hay truck and camper | On the roads to Meridian, Pinewood, Highmoor, Goldfield and the quarry |

In the airfield fire tender the left mouse button works the foam cannon.

### Aircraft controls

| In the air | Helicopter | Jet |
| --- | --- | --- |
| Move | W and S forward and back, A and D sideways | W more speed, S less speed and brake, A and D roll |
| Steer | Mouse turns the nose | Mouse |
| Up and down | Space and C | Space takes off from 225 km/h |
| Faster | Shift | Shift |
| Left click | Rockets | Cannon, and a missile once the enemy in the crosshair is locked |
| E | Nose gun | Bombs |
| Flares against missiles | F | F |
| Aim at the most dangerous enemy | Hold X | Hold X |
| Get out, also in the air | Z | Z |

The **hang glider** on Highmoor Summit needs no key. Run over the end of its ramp, and it flies where you look. **W** makes it faster, **S** slower, and **Space** lets go. Wind that rises along a slope and the hot air over a fire carry it.

Helicopters wait at Fort Calder, at the mountain rescue in Highmoor and beside the business jets in Cargo City. The two fighter jets are at Fort Calder and point east over the water. Hold **W** and **Shift**, then press **Space** at 225 km/h. To land, hold **S** and come in low over one of the two runways south of the airport. Below 70 m the wheels come out once you are slow enough, and a mark shows the start of the nearest runway. If you get out in the air, you glide down, and Space lets you fly on.

### Gamepad and touch

| Gamepad | |
| --- | --- |
| Move, push for full speed | Left stick |
| Look, push to lock on | Right stick |
| Fire | RT |
| Grab, or second gun of a vehicle | LT |
| Up and down | A and B |
| Get in or out | X |
| Next tool, hold for the tool wheel | Y |
| Tool back or forward | LB and RB |
| Flares in an aircraft | LB or RB |
| Slow motion, charges, mask, lighting | Cross up, down, left, right |
| Map and pause | Back and Start |

Press any button once and the game finds the gamepad. The prompts then name its buttons.

On touchscreens, drag on the left to move and the right to aim. Tap a slot to equip it. The large button fires, swings, saws or throws according to what you're holding. Tap the map, stats or pause button for those views. The mask has its own button, and a steering wheel appears when a vehicle is in reach. Landscape gives the widest view.

Use **C** to descend. Browsers can reserve **Ctrl + W** for closing the tab. Faultline requests protection for W during fullscreen play and a close warning during a run. Browser and system settings determine whether those protections work.

## Weapons and powers

| Key | Equipment | How to use it |
| --- | --- | --- |
| 1 | Impulse | Fire explosive bolts. Aim low on a tower to take support away from more floors. |
| 2 | Arc cutter | Tap for a local cut. Hold on the opening to hit the next exposed support. |
| 3 | Gravity well | Pull loose objects and parts of nearby structures inward over several pulses before the final blast. |
| 4 | Meteor strike | Call down six rocks. The marker predicts where the first one will hit. **Intercept** means something lies in its path. |
| 5 | 50 mm machine gun | Use short bursts to chip a column or damage a vehicle. Heat widens the sight and an overheated barrel needs time to cool. |
| 6 | Katana | Slash across the target within 2.25 m. Hold to alternate cuts from right and left. |
| 7 | Chainsaw | Tap for one cut or hold to keep sawing within 1.8 m. Keep contact to cut through a tree. |
| 8 | Axe | Swing down from overhead within 2 m. Repeated blows can fell a tree or dent a car. |
| 9 | Pump shotgun | Nine heavy pellets per shell. Get close: within 7 m they hit with full strength, and past 70 m they do nothing. |
| 0 | Demolition charges | Click a column to stick a charge on it. The card on the right says which way the building will fall. **Y** sets them off. |

**The boats in the harbour** can be hit with everything that reaches them. A ferry takes two or three Impulse bolts or about 25 machine-gun rounds, the small launch about 9 rounds. First come holes and torn deckhouses, then fire, then the engine stops, and in the end the hull lists and goes under. A meteor breaks a ferry in two. Survivors swim to life rafts. The boat counts as destroyed when it starts to sink. Some minutes later another one takes over its route.

The melee brackets close when a target is within reach. Keep moving with a walking target until contact, especially during the slower axe swing. A flash confirms contact. The swing stops at the first person or solid surface it strikes. Metal, wood, glass and concrete give different feedback. Use the ranged tools for structural damage to buildings and bridges.

A grabbed object follows the aim point with its own inertia. Watch for **Pulling in**, **Throw clear** or **Throw blocked** before releasing it. A wheel or corner can catch a nearby wall. Grapples follow moving surfaces and release when the attachment breaks.

## Districts, bridges and terrain

Use the [district guide](docs/player.md#districts-bridges-and-terrain) to find the docks, the airport, the reactor, the forests and the roads between them.

## Pursuit and scoring

With no stars, points are safe at once. With stars, earnings go into your haul. Lose the last star to bank it. See [what pays and how difficulty changes the hunt](docs/player.md#pursuit-and-scoring).

### What the hunt lives on

Destroying command, fuel or power changes the response for the rest of the run. [See the three sites and what each one supplies](docs/player.md#what-the-hunt-lives-on).

### Getting away

Check the charge bar before using **V**, jumping on the map or returning to the plaza. [Learn when a disappearance costs a charge](docs/player.md#getting-away).

### Enemies and targets

Press **X** for the most dangerous visible threat. Hold it to keep your lock. [Identify enemies and incoming missiles](docs/player.md#enemies-and-targets).

## Graphics, saves and recovery

- **Lighting.** The light changes by itself. A run begins in clear daylight. After five minutes comes the golden hour, then night, a morning after rain and the next day, one after the other within about fourteen minutes. In more than half of these rounds a thunderstorm moves in for two minutes. Each change takes 45 seconds. To hold one of the five looks, choose it under **Settings → Lighting** or on the sandbox page (**U**), or press **G** until it comes. **Changes by itself** lets the time go on from where it stood. The game remembers your choice when browser storage is available. A look other than daylight that you had chosen in an older version stays. WebGL 2 enables the full lighting effects.
- **Frame times.** Press **J** to see the lighting look, rendering resolution and quality in use. Every two seconds the panel shows FPS, the longest frame, how many frames took more than 100 ms, and how long simulation and drawing took.
- **Slow frames.** A desktop browser with WebGL 2 and hardware acceleration gives the full lighting, reflections, shadows and smoke. Keep **Quality** on **Auto**, which lowers the resolution first and the effects second. You can also choose **Medium** or **Low**. Both also draw the detailed models only from closer by. **Render scale** sets the resolution and **Sharpen image** turns the final sharpening on or off. **Settings** also controls field of view, look sensitivity, enemy markers, audio and the FPS display.
- **Compatibility graphics.** If WebGL 2 is unavailable, the game starts with simpler CPU graphics at Low detail and muted audio. Use the speaker button to enable sound. Press **G** to change the sky and colors in this mode. If the graphics context fails during play, the game tries to switch renderers while keeping the run alive.
- **Lost mouse aim.** Press **L** after a screenshot or focus change to request capture without firing. Ordinary cursor movement and the arrow keys still work without capture.
- **Stuck or falling.** Use **Space** to launch, **R** to return to the plaza, or **M** to select a clear arrival. While police or army see you, **R** and a jump on the map wait for a full [charge](docs/player.md#getting-away). Falling through a broken span engages flight over the water. Release **C** before descending again.
- **Run interrupted.** If a message appears, record the displayed version and error. Close it and start a fresh run. If the portable file is missing or damaged, download [a fresh copy](https://github.com/raulgobr/Faultline/releases/download/v0.16.0/Faultline.html).
- **Saved records.** Restarting, reloading or returning to the main menu ends the current city. All-time totals, settings and the Time attack best use local browser storage when permitted. A different browser, profile or file location can show different records. Private browsing and clearing site data can remove saved records.

## How the simulation works

[Explore the physics of a collapse, bridge joints and the renderer](docs/source.md#how-the-simulation-works).

## Development

Start with the [current handoff](SESSION_NOTES.md) and [shared working rules](AGENTS.md). Use the [area guide](docs/areas.md) to trace a symptom to its implementation and tests. The [source guide](docs/source.md#source-guide) describes the larger systems.

Use Node.js 22.12 or later and npm in this folder. Install the locked dependencies and launch the development server.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. The development entry point is `index.html`. Run `npm run build` to write the static site to `dist/` and rebuild `Faultline.html` in this folder. The portable build puts the scripts, pictures, fonts and notices into one file, then replaces the previous file once assembly succeeds. Use `npm run preview` to serve the built site locally.

### Find the relevant files

```sh
npm run -s focus -- "Fort Calder"
npm run -s focus -- HEARTS
npm run -s focus -- src/game/targets.js
npm run -s focus -- --changed
```

`focus` reads local code, the area guide and static imports. It shows a few matches, direct dependencies and suggested tests, up to two import steps away. It runs no tests and writes no index. `--changed` includes staged, unstaged and untracked code. Dynamic imports, generated data, runtime wiring and some source-reading tests need manual inspection. Check [files that change together](docs/areas.md#files-that-change-together).

Default `rg` searches skip packed data, media and large generated reports through `.ignore`. To inspect one, pass its path directly or use `rg --no-ignore-dot`. Use `git diff --text -- path` for a packed terrain file.

### Verification

Start with the checks closest to the change. For example, the following commands test first-person poses, ferry traffic and repeated hits on a column.

```sh
npm run -s check -- test/melee-models.test.js
npm run -s check -- test/quay-traffic.test.js
npm test -- --test-name-pattern=R028 test/column-impact.test.js
```

Before delivering a game build, run the full suite once, play the finished `Faultline.html` once in Firefox and compare stars, points and frame rate with the previous build. See [How to verify a change](docs/handbook.md#how-to-verify-a-change). Run additional checks only as needed, one at a time.

| Command | What it checks |
| --- | --- |
| `npm run -s check -- test/target-lock.test.js` | Prints totals and at most five failures. Supply individual test files or explicitly use `--all` for the serial suite. |
| `npm run -s compare -- reports/Faultline-0.16.0.json /path/to/result.json` | Runs one seeded novice on current source. Compares stars and career points plus FPS from an existing Firefox play. See [game delivery](docs/handbook.md#game-delivery). |
| `npm test` | Runs test files one at a time with a limit of 1.5 GB of JavaScript memory per process. |
| `npm run replay` | Replays two Impulse shots over 890 steps and checks fragment motion and neighboring impacts against `scripts/replay-baseline.json`. `npm run replay -- --record` stores a new baseline. |
| `npm run check:collapse` | Tries several aim directions and burst lengths in fresh cities without responders, crowds or effects. |
| `npm run check:walkers` | Follows the street population in both districts for a minute. Checks walking distance and survival, vehicle motion and traffic on each bridge. |
| `npm run stress` | Simulates five minutes of damage in the two core districts. Checks that all four bridges close and score once each, tests craters, debris and crowds, and reaches six stars. Use `npm run stress -- --long` for 15 simulated minutes. |
| `node --max-old-space-size=512 --expose-gc tools/sim/restart.mjs` | Loads Dynamo Flats, draws one frame and closes the city while keeping the renderer alive. Reports heap use and any tracked objects still held after four collections. Pass a checkout directory to compare an older build in a separate process. |
| `npm run audit` | Validates the findings and rebuilds `reports/Faultline-audit.html` from the saved frames, templates and measurements in `audit/`. Rebuilding does not remeasure anything. |

See the [0.16.0 test results](docs/history.md#results-of-0160) and their [recorded measurements](reports/Faultline-0.16.0.json) for the strength of the hunt, stars, points, frame rates and gameplay checks. See the [0.15.0 results](docs/history.md#results-of-0150) with their [recorded measurements](reports/Faultline-0.15.0.json), the [0.14.0 results](docs/history.md#results-of-0140) with their [recorded measurements](reports/Faultline-0.14.0.json) and the [0.13.0 results](docs/history.md#results-of-0130) with their [recorded measurements](reports/Faultline-0.13.0.json) to compare. The [0.7.5 realism results](reports/Faultline-Realism-Results.md) describe the earlier [audit evidence](audit/realism-075/README.md). For the interactive report or to run `npm run audit` in a fresh clone, extract [Faultline-reports.zip](https://github.com/raulgobr/Faultline/releases/download/v0.11.1/Faultline-reports.zip) into the project folder first. It contains the saved images and video used by the audit.

### Folders

The [0.16.0 release](https://github.com/raulgobr/Faultline/releases/tag/v0.16.0) has the offline game and its [SHA-256 checksum](https://github.com/raulgobr/Faultline/releases/download/v0.16.0/SHA256SUMS.txt). The [0.14.0 release](https://github.com/raulgobr/Faultline/releases/tag/v0.14.0) has the previous game and the [0.13.0 release](https://github.com/raulgobr/Faultline/releases/tag/v0.13.0) the one before. 0.15.0 and 0.15.1 had no release of their own. What they brought is part of 0.16.0.

The [0.12.0 release](https://github.com/raulgobr/Faultline/releases/tag/v0.12.0) has that game, the trailer and a [media pack with ten screenshots](https://github.com/raulgobr/Faultline/releases/download/v0.12.0/Faultline-v0.12.0-Reddit.zip). Extract the media pack into `reports/` to restore the promotional files.

The [0.11.1 release](https://github.com/raulgobr/Faultline/releases/tag/v0.11.1) has that game and three optional ZIP files. To restore the older files in a fresh clone, save the games of these releases as `archive/v0.14.0/Faultline.html`, `archive/v0.13.0/Faultline.html`, `archive/v0.12.0/Faultline.html` and `archive/v0.11.1/Faultline.html` and extract the ZIP files into the project folder. `Faultline-archive.zip` contains earlier games, `Faultline-reports.zip` contains reports and audit evidence, and `Faultline-captures.zip` contains early screenshots and graphics tests.

| Name | What is in it |
| --- | --- |
| `Faultline.html` | The game. `Faultline-City.html` is a shortcut to it. |
| `archive/` | Every older version, playable. `older-builds/` holds the two files from before the version numbers, `test-screenshots/` the pictures of early checks. |
| `docs/` | [Player guide](docs/player.md), [area guide](docs/areas.md), [source and tools](docs/source.md), [handbook](docs/handbook.md), [earlier versions](docs/releases.md) and [test results](docs/history.md). |
| `reports/` | Audits, comparisons and results, with pictures and the video in `media/`. |
| `src/`, `public/`, `index.html` | The game's code, pictures, sounds and fonts. |
| `src/assets/models/` | The detailed models for close views, one file per subject. A script writes them, nobody edits them by hand. |
| `tools/models/` | The code those models are made from. It is not part of the game. |
| `tools/terrain/` | The code that shapes the mountains. It writes the files `src/game/terrain-*.js` with data in them. |
| `test/`, `tools/`, `scripts/` | Tests, measuring tools and the build. |
| `audit/` | Measurements behind the reports. |
| `dist/`, `node_modules/` | Made by `npm`. Nothing in there is edited by hand. |

### Tools

See [tool commands](docs/source.md#tools) for model and terrain generation, screenshots, browser sessions and performance measurements.

### Source guide

Start with the [area guide](docs/areas.md) for a specific fix. The [module reference](docs/source.md#source-guide) covers boot, UI, rendering and simulation. The [renderer guide](src/render/README.md) explains the drawing passes and baked models.

The [0.12.0 trailer](https://github.com/raulgobr/Faultline/releases/download/v0.12.0/Faultline-v0.12.0-Trailer.mp4) uses in-engine footage with the HUD hidden, staged camera angles and a separate mix of the game's music and sound effects. The earlier preview, made before 0.8.0, is in `reports/media/` after extracting the reports archive.

[Artwork sources, prompts and licences](ARTWORK.md) cover the original images, the photographed skies and the surface photographs. Sound effects are synthesized locally by the `audio*.js` files. Third-party notices for Three.js, Rapier, Ubuntu Sans and Ubuntu Sans Mono are in `dist/NOTICES.txt` and embedded in the portable file.
