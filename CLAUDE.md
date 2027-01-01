# Faultline

@AGENTS.md

## Start here

Read the opening of [SESSION_NOTES.md](SESSION_NOTES.md) for the latest handoff, then follow the owner's current request. Check `git status --short --branch` before editing. The [player guide](README.md#how-to-play) and [source guide](README.md#source-guide) cover the game and its implementation.

**Alpha v0.16.0** is in place and [released](https://github.com/raulgobr/Faultline/releases/tag/v0.16.0). Continue from `main`. The owner has ordered five steps and wants to play each before the next begins. Step 3 waits for their word, see the [next steps](SESSION_NOTES.md#next-steps). The two `idea/` branches are older experiments. The owner will post the [Reddit draft](reports/Reddit-v0.12.0/Reddit-post.txt).

The player opens the tracked **`Faultline.html`** directly in a desktop browser. Keep it self-contained and offline. Edit source, then generate the HTML with `npm run build`. Keep `Faultline-City.html` as a relative symlink to `Faultline.html`. Avoid cleaning ignored files wholesale because `archive/` and `reports/` contain local builds and evidence.

## Where to work

| Area | Entry points |
| --- | --- |
| Boot, controls and UI | `index.html`, `src/main.js`, `src/startup.js`, `src/ui.js`, `src/hud-news.js`, `src/help.js` |
| Simulation and damage | `src/game/arena.js`, `src/game/systems.js`, `src/game/physics.js`, `src/game/collapse.js`, `src/game/bridge-*.js` |
| Targeting and pursuit | `src/game/targets.js`, `src/game/threat.js`, `src/game/difficulty.js`, `src/game/response.js`, `src/game/lifelines.js`, `src/game/star-reasons.js`, `src/game/cloak.js` |
| Points, haul and first target | `src/game/score.js`, `src/game/pay.js`, `src/game/haul.js`, `src/game/upgrades.js`, `src/game/career.js`, `src/game/first-target.js` |
| Vehicles and map | `src/game/areas/fort.js`, `src/game/hangar.js`, `src/game/garage.js`, `src/game/pilot*.js`, `src/map-places.js`, `src/map-hearts.js` |
| Open country | `src/game/world.js`, `src/game/terrain*.js`, `tools/terrain/`, `src/game/flat-seam.js`, `src/game/footing-*.js`, `src/game/country-cover*.js` |
| Forest, fire and animals | `src/game/forest*.js`, `src/game/wildfire*.js`, `src/game/wildlife*.js`, `src/game/livestock*.js`, `src/game/birds*.js`, `src/game/sealife*.js` |
| Airport | `src/game/airfield-plan.js`, `src/game/airtraffic*.js`, `src/game/ramp*.js`, `src/game/areas/airfield*.js`, `src/game/areas/concourse*.js`, `src/game/areas/cargo*.js` |
| Power station, dam and cable cars | `src/game/reactor*.js`, `src/game/areas/reactor-*.js`, `src/game/reservoir*.js`, `src/game/cableway*.js` |
| Graphics, light and assets | `src/graphics.js`, `src/game/looks.js`, `src/game/daytime.js`, [renderer guide](src/render/README.md), `src/game/software.js`, [artwork and licences](ARTWORK.md) |
| Detailed models for close views | `tools/models/`, `src/assets/models/`, `src/game/close-ups.js`, `src/game/finishes.js`, `tools/gpu/model.mjs`, [guide](src/render/README.md#baked-models) |

Preserve the [0.12.0 gameplay rules](SESSION_NOTES.md#what-changed-since-0111). A fresh **X** press ranks incoming missiles by time to impact. Holding **X** keeps the existing lock. Difficulty caps include dispatched vehicles and exclude parked ones. In the west the wall behind Ironside Docks is the intentional map boundary. Elsewhere `ROOMS` in `src/game/world.js` says how far one may go. The owner declined an in-game collapse replay. The existing `npm run replay` is a physics regression test.

## Develop and verify

Use Node.js 22.12+ and npm. Run `npm ci` in a fresh clone, then `npm run dev` for Vite. Choose tests for the change. This focused check covers startup, the version and HUD, pursuit, target lock and helicopter takeoff on the owner's Linux PC.

```sh
nice -n 19 taskset -c 0-3,6-9 timeout -k 10s 120s npm test -- \
  test/startup.test.js test/hud-page.test.js test/difficulty.test.js \
  test/target-lock.test.js test/fly-liftoff.test.js
```

The CPU list is specific to this machine. Keep heavy jobs serial and bounded. Use the [verification guide](SESSION_NOTES.md#how-to-verify-a-change) for broader coverage. Investigate replay differences before replacing `scripts/replay-baseline.json`.

For game changes, run `npm run build`, then check the generated file through `file://`. A focused Chrome check on this PC uses a fresh temporary directory.

```sh
out=$(mktemp -d) || exit 1
nice -n 19 taskset -c 0-3,6-9 timeout -k 10s 180s \
  node tools/e2e/play.mjs Faultline.html --browser=chrome --seconds=20 --out="$out"
```

Check `$out/result.json` for failures and skipped browsers. See the [last results](SESSION_NOTES.md#results-of-0160) before comparing performance. The browser test needs installed Chrome or the `CHROME` override. Firefox uses Playwright separately.

## Shipping

For a version bump, archive the previous portable build first. Update `package.json`, both project version entries in `package-lock.json`, the menu in `index.html` and the assertion in `test/hud-page.test.js`. Refresh the README download links, test evidence and session notes. Check `readlink Faultline-City.html` and `sha256sum Faultline.html`.

The repository is public. Review staged paths before pushing. Keep personal settings and credentials local. The [release archives](README.md#folders) contain older builds, audit evidence and promotional media.
