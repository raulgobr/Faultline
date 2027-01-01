# Find the code and a test

Paths start at the project root. Find a symptom with `rg -i 'radar' docs/areas.md`. Pick the matching test. The [source guide](source.md#source-guide) lists related modules.

## From the menu to a new run

| Problem | Start here | Example tests |
| --- | --- | --- |
| Loading stalls or restart reuses the city | `src/startup.js`, `src/game/next-run.js` | `test/startup.test.js`, `test/next-run.test.js` |
| Menu version or HUD | `index.html`, `src/main.js`, `src/ui.js` | `test/hud-page.test.js` |
| Title, pause, settings and the page after the end | `src/pages.js`, `src/result.js`, `src/pages.css`, `src/main.js` (`begin`, `finish`) | `test/pages.test.js` |
| Switches of the free sandbox | `src/game/rules.js`, `src/console-sandbox.js` | `test/pad-rules.test.js`, `test/pad-sandbox.test.js` |
| Key bindings and screenshot shortcuts | `src/game/input.js`, `src/capture.js`, `src/help.js` | `test/interface-060.test.js` |
| First target, or an operation: offer, goals, medal | `src/game/first-target.js`, `src/game/missions.js`, `src/game/missions-offers.js` | `test/first-target.test.js`, `test/operations.test.js`, `test/missions-goals.test.js` |
| The window on Tab: map, career, statistics | `src/window-tabs.js`, `src/console.js` | `test/window.test.js` |
| Map destinations, landing and the list of districts | `src/map-places.js`, `src/map-districts.js`, `src/game/navigation.js` | `test/map-travel.test.js`, `test/window.test.js` |
| Goal card, or too much on the screen | `src/game/goal.js`, `src/hud-goal.js`, `src/hud-count.js` | `test/screen-count.test.js` |
| Keys 1 to 7 and the row of tools | `src/game/slots.js`, `src/hud-tools.js` | `test/tools-seven.test.js` |
| Gifts, and where a run starts | `src/game/gifts.js`, `src/game/gifts-places.js`, `src/game/gifts-starts.js` | `test/gifts.test.js` |
| The end of a run, Goliath and the next city | `src/game/ending.js`, `src/game/boss-blows.js`, `src/game/difficulty.js` | `test/ending.test.js`, `test/boss-fight.test.js` |
| Take a parked vehicle or lift off | `src/game/garage.js`, `src/game/hangar.js`, `src/game/pilot-air.js` | `test/garage-shores.test.js`, `test/fly-liftoff.test.js` |
| What E does, the line under the crosshair, mask or slow motion | `src/game/prompt.js`, `src/game/player.js`, `src/game/mask.js` | `test/keys.test.js`, `test/mask.test.js` |
| Double pay for an empty building | `src/game/vacancy.js`, `src/game/score.js` | `test/upgrades-seven.test.js` |
| Points earned and haul at risk | `src/game/pay.js`, `src/game/score.js`, `src/game/haul.js` | `test/pay.test.js`, `test/haul.test.js` |
| Settings or upgrades lost on reload | `src/game/settings.js`, `src/game/career.js` | `test/settings.test.js`, `test/upgrades-career.test.js` |
| The seven upgrades, their deeds and the refund | `src/game/upgrades.js`, `src/game/deeds.js`, `src/game/refund.js` | `test/upgrades-seven.test.js`, `test/upgrades.test.js` |

## Pursuit and Lifelines

| Problem | Start here | Example tests |
| --- | --- | --- |
| X missile priority or held target lock | `src/game/targets.js` (`focus`), `src/game/threat.js` | `test/target-lock.test.js` |
| Screen shake or crosshair moves | `src/game/player.js` (`view`) | `test/response-priority.test.js` |
| Player armor or distant accuracy | `src/game/response-fire.js`, `src/game/response.js` | `test/difficulty.test.js`, `test/air-strike.test.js` |
| Star timing, last act, tour and difficulty caps | `src/game/response-stars.js`, `src/game/difficulty.js` | `test/star-pace.test.js`, `test/hunt-districts.test.js` |
| V, R or map travel costs a charge | `src/main.js` (`exposed`, `vanish`), `src/game/cloak.js` | `test/cloak.test.js`, `test/vanish.test.js` |
| Sight lost in a blackout, smoke or a stolen car | `src/game/visibility.js`, `src/game/response-sight.js` | `test/links-visibility.test.js`, `test/pursuit.test.js` |
| [Supply losses](player.md#what-the-hunt-lives-on) and wave sizes | `src/game/lifelines.js` (`HEARTS`, `left`) → `src/game/response.js` | `test/lifelines.test.js` |
| Fort Calder radar and air support | `src/game/areas/fort-steel.js`, `src/game/command.js` | `test/area-fort.test.js`, `test/links-command.test.js` |
| A district falls, its lines and its dark blocks | `src/game/districts-lines.js` (what cuts what), `src/game/districts-causes.js`, `src/game/districts.js` | `test/districts-lines.test.js`, `test/districts.test.js` |
| Repair vans, posts with lamps, people who leave | `src/game/repairs.js`, `src/game/repairs-crew.js`, `src/game/district-lamps.js`, `src/game/district-exodus.js` | `test/repairs.test.js` |
| Runways, police radio, control tower and supply posts | `src/game/command.js`, `src/game/sortie.js` | `test/town-links.test.js` |
| Roads and the power line of the open country, cable car, quarry | `src/game/country.js`, `src/game/north-line.js`, `src/game/cableway-rescue.js`, `src/game/areas/quarry-load.js` | `test/country-links.test.js` |
| Cinder Point fuel and Dynamo Flats power | `src/game/areas/refinery.js`, `src/game/areas/power.js`, `src/game/power.js` | `test/links-fuel.test.js`, `test/links-city.test.js` |
| News and reasons under the stars | `src/hud-news.js`, `src/game/star-reasons.js`, `src/game/lifelines.js` (`cause`) | `test/hud-news.test.js`, `test/star-reasons.test.js` |
| Map rings for the hearts of the lines | `src/map-hearts.js`, `src/map-marks.js` | `test/map-hearts.test.js` |

## City and simulation

| Problem | Start here | Example tests |
| --- | --- | --- |
| Frame timing or system update order | `src/game/clock.js`, `src/game/arena.js`, `src/game/systems.js` | `test/clock.test.js`, `test/arena.test.js` |
| Ironside Docks west wall or district limits | `src/game/world.js` (`ROOMS`, `AREAS`), `src/game/areas/index.js` | `test/map-world.test.js`, `test/area-docks.test.js` |
| Weapons, structural cuts and blasts | `src/game/arena-tools.js`, `src/game/arena-blast.js`, `src/game/cutter.js` | `test/tools-seven.test.js`, `test/demolition-score.test.js` |
| Shots miss columns or rooftop equipment | `src/game/column-impact.js`, `src/game/meteor-roof.js` | `test/column-impact.test.js`, `test/meteor-roof.test.js` |
| Falling floors and debris in craters | `src/game/physics.js`, `src/game/collapse.js`, `src/game/craters.js` | `test/collapse.test.js`, `test/excavated-debris.test.js` |
| Traffic after road or bridge damage | `src/game/traffic.js`, `src/game/bridge-collapse.js` | `test/crater-routing.test.js`, `test/links-bridges.test.js` |
| Evacuation and emergency response | `src/game/crowd-exodus.js`, `src/game/dispatch.js` | `test/crowd-exodus.test.js`, `test/dispatch.test.js` |
| Breakwater International flights and stands | `src/game/airfield-plan.js`, `src/game/airtraffic.js`, `src/game/ramp.js` | `test/airtraffic.test.js`, `test/ramp-stands.test.js` |
| Forest fire or fleeing animals | `src/game/wildfire.js`, `src/game/wildlife-herd.js` | `test/wildfire-world.test.js`, `test/animals-herd.test.js` |
| Slopes and cable cars | `src/game/terrain.js`, `src/game/footing-walk.js`, `src/game/cableway.js` | `test/footing-walk.test.js`, `test/cableway-break.test.js` |
| Reactor blast or dam breach | `src/game/reactor-front.js`, `src/game/reservoir-breach.js` | `test/meltdown-blast.test.js`, `test/reservoir-wave.test.js` |

## Rendering and generated files

| Problem | Start here | Example tests |
| --- | --- | --- |
| WebGL [frame](../src/render/README.md#frame) or CPU fallback | `src/graphics.js`, `src/render/renderer.js`, `src/game/software.js` | `test/render-renderer.test.js`, `test/software-collapse.test.js` |
| FPS, detail and draw distance | `src/game/performance.js`, `src/game/render-scene.js` | `test/performance.test.js` |
| Day, night and [light changes](../src/render/README.md#changes-of-light) | `src/game/daytime.js`, `src/game/looks.js` | `test/daytime.test.js`, `test/light-change.test.js` |
| Close-up models or people | `src/game/close-ups.js`, `src/render/people-file.js` | `test/models-file.test.js`, `test/people-file.test.js` |

Edit the generators in `tools/models/`, `tools/people/` or `tools/terrain/`. For changed assets, follow the [model](../src/render/README.md#baked-models) or [terrain](../src/render/README.md#the-open-country) instructions to regenerate binary assets or height data before building `Faultline.html`. Keep the existing `cabin` and `docks` binaries until their generators are fixed.

## Files that change together

These relationships are easy to miss in a search for imports. Paths here start in `src/`.

- **Run cleanup**. Creation and disposal follow `game/systems.js`’s `makers` order. Keep upgrades before haul so the last payment settles. Check `upgrades.test.js` and `haul.test.js`.
- **Supply sites**. `startup.js` creates the response before the city systems. `game/lifelines.js` discovers sites on a later step. Each new `HEARTS` ID needs an icon in `map-marks.js`’s `organs`. Keep `AERIALS` and `game/command.js`’s `POSTS` aligned with structure names and part IDs in `game/areas/fort-steel.js`.
- **Words of a loss**. Several things break at once and the player gets one line. `game/districts-news.js` picks it, and the [history](history.md#what-changed-since-0160) says who writes which sentence.
- **Blackouts**. Use `Power.cut` and `restore` in `game/power.js`, and `hold` and `relight` for a whole district, so overlapping faults and the revision stay correct. Renaming a structure can take the last thing from a line of its district: `game/districts-causes.js` finds them by name. `map-layers.js` and `render/power-bits.js` cache by revision and share the grid dimensions.
- **Weapon order**. Moving a slot in `game/common.js`’s `TOOLS` affects `slots.js`, `arena-tools.js`, `device.js`, `autocannon.js`, `shotgun.js`, `charges.js` and `upgrades.js` in `game/`. Check `tools-seven.test.js` and `upgrades-seven.test.js`.
- **Model packing**. Register new sets in `render/art.js`. The loader and `../scripts/standalone.mjs` share this list. Missing binaries can be skipped. The [renderer guide](../src/render/README.md#baked-models) documents the optional `airfield` set, which warns in Firefox and uses plain shapes. Run `models-file.test.js`.
- **Source-based tests**. Before moving or reformatting `main.js` functions, check `vanish.test.js` and `soak-guide.test.js`. They extract function text including indentation.
