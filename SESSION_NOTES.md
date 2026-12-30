# Faultline restart handoff

Saved 30 December 2026. The workspace is `~/Desktop/Destroyer`. This handoff covers version **0.8.0**, on the `main` line after the 0.7.5 release.

**`Faultline.html` in the main folder is version 0.8.0.** Run `npm run build` there after a change to the source. Clear daylight (A) is the default look. **G** cycles the three looks and **J** shows the frame-time panel. Keep the existing storage key `faultline.prefs.v1`, so saved settings and records carry over.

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
| [Faultline.html](Faultline.html) | Offline game. The menu shows **0.8.0**. |
| [README.md](README.md) | Owner guide: controls, gameplay, settings, tools, source guide, build and test commands. |
| [ARTWORK.md](ARTWORK.md) | Generated pictures, photographed skies and surfaces, with sources and licences. |
| [src/render/README.md](src/render/README.md) | Renderer passes, module shape, shader and material rules. |
| [Faultline-Report-0.8.0.html](Faultline-Report-0.8.0.html) | Audit of 0.7.5, results of 0.8.0 and the engine verdict. Its measurements are in `audit/results-080/`. |
| [Faultline-Realism-Results.html](Faultline-Realism-Results.html) | 0.7.5 before-and-after report. Its evidence is in `audit/realism-075/`. |
| [Faultline-audit.html](Faultline-audit.html) and [Faultline-Realism-Audit.html](Faultline-Realism-Audit.html) | Earlier audits. Keep their measurements separate from 0.8.0. |
| [audit/study.json](audit/study.json) and [audit/findings.json](audit/findings.json) | Saved measurements and the finding register. |

Older builds are in `archive/` (0.7.5, 0.7.4, 0.7.3 and 0.2.0). `Faultline-City.html` is a relative symlink to `Faultline.html`. Keep it working.

## What changed since 0.7.5

- **Renderer** (`src/render/`). A deferred HDR renderer replaces the old one in `src/game`. It adds ambient occlusion, contact shadows, screen-space reflections, a city light volume, a temporal filter, auto exposure, bloom and a tone curve. Smoke, fire, sparks and glass shards are lit volumes. The standing city stays on the graphics card between frames.
- **Light and sky.** Each look now uses a photographed sky from Poly Haven (CC0), packed by `tools/art/build-sky.py`. The game draws the sun disc itself. Streets get bounced sun and a strip of sky.
- **Surfaces.** Sixteen photographed PBR materials (`public/art/pbr/`) cover roads, pavements, walls, brick, roofs, rubble, soil, bark and planks. Trees come from six species with a leaf atlas.
- **People.** Sculpted bodies, clothes and a natural gait. People react to what they see, and crews arrive with duties. The crowd simulation is split into `crowd-*.js` and costs less per tick.
- **Traffic and harbour.** Road cars use lofted bodies. Guided cars were added. Distant traffic runs at a quarter rate. The harbour has ferries, a launch and a tug.
- **Collapse.** A tower breaks where it is hit. The part above leans, shatters into irregular blocks and crushes the storeys below bay by bay (`collapse.js`, `front.js`, `crush-front.js`, `block.js`, `snap.js`, `crumple.js`). What is crushed becomes loose slabs and a pile that grows with the masonry in it and buries what lies there (`spoil.js`, `debris.js`, `burial.js`, `ruins.js`). A stump can stay behind with open floors.
- **Credit for damage.** Whoever moved a piece last answers for what it hits (`unpaid` in `arena.js`). Shells of responders earn the player neither points nor stars.
- **Effects.** Dust rolls through streets and stays on the street. Fires and soot stay behind the collapse dust. Windscreens crack.
- **Sound.** Rebuilt around distance, what a sound hits and mass (`src/game/audio*.js`).
- **Loading and recovery** (`startup.js`, `graphics.js`, `capture.js`). The city is built in small steps behind the menu. Pictures load in the background. A lost graphics context is rebuilt during play. **K** saves a screenshot without pausing.
- **Settings.** **Quality** (Auto, High, Medium, Low) replaces the old adaptive switch. New settings: **Render scale** and **Sharpen image**.
- **Tools.** GPU lab, sky lab, simulation benches, audio lab, shell timing, an acceptance tester (`tools/e2e`) and the art builders. Each is listed in README.md.

## How the frame is drawn

1. Shadow maps are drawn for the sun and for each flash, then the room interiors.
2. The geometry pass fills albedo, normal, emission and depth, using the photographed surfaces.
3. Occlusion, city light, reflections and per-pixel sunlight are computed from those buffers.
4. Lighting adds sun, sky and bounced light to one HDR image. Ground light, haze, dust and particles are blended into it.
5. The temporal filter, exposure, bloom, tone curve and finish turn that image into the canvas.

The pass table with file names is in `src/render/README.md`.

## How to verify a change

1. Run the test files nearest to the change first, for example `npm test -- test/render-renderer.test.js` or `npm test -- test/render-glsl.test.js`. Compare IDs or booleans, never whole physics worlds.
2. Run `npm test` (serial, one file at a time).
3. Run `npm run replay` (compares with `scripts/replay-baseline.json`; after an intended change of the collapse, record a new one with `npm run replay -- --record`), `npm run check:collapse`, `npm run check:walkers` and `npm run stress` one at a time. They need no browser.
4. Run `npm run build`, then open the new `Faultline.html` and check the menu reads 0.8.0.
5. Graphics and sound checks need a browser on a quiet machine. Use `node tools/gpu/run.mjs city`, `node tools/sky/run.mjs`, `node tools/audio/run.mjs` or `node tools/e2e/play.mjs Faultline.html --browser=both`. Save old and new e2e results and compare them with `tools/e2e/compare.mjs`.
6. CPU cost: `node tools/sim/bench.mjs` and `node tools/sim/draw.mjs --against=<folder>`. The ratio holds on a busy machine; absolute numbers do not.

Results for 0.8.0 on 30 December 2026: the full suite passes with 886 of 886 tests, and the play test passes 34 of 34 checks in Firefox and in Chrome without a page, console or WebGL error.

## Known weak spots

- A collapse costs the processor about a fifth more than the simple one it replaced. During the heaviest seconds the processor, not the graphics card, sets the frame rate.
- Nobody has listened to the new sound mix on speakers yet. It was measured, not heard.
- With **Quality** set to High instead of Auto nothing is eased, so Firefox can fall to about 30 FPS for some seconds after a large collapse.
- A roof spire that stays on a small falling remnant can swing much too fast and throw its pieces (`splitCrown()` in `block.js`, `shedRoof()` in `roof-support.js`).
- People are the weakest models up close. Their limbs swing without motion data for the temporal filter.
- `arena.js` and `response.js` are longer than the 800 lines the project aims for.
- The lighting looks and photographed skies need WebGL 2. The simple renderer has neither.
- The lighting pass is at the sixteen-texture limit. A new sampler there needs a shader rework.
- `public/art/harbor.webp` is loaded by the WebGL build but not sampled there. The simple renderer uses it for the sky.
- Tile sizes in `public/art/pbr/manifest.json` are not marked as measured or estimated.
- Carried over from 0.7.5, not rechecked for 0.8.0: joint seams, a patterned pedestrian fade, the shoreline limit on sliding bodies, simple spray plumes, approximate rubble cover and prescribed initial pier motion.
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
| `npm run audit` | Rebuild `Faultline-audit.html` from saved evidence. Does not remeasure. |

The earlier freeze coincided with a test failure that printed a huge cyclic physics object. Keep logs bounded and avoid running several heavy checks together. The long simulation is evidence about physics and memory only, not about frame rates. If the player reports a slowdown, check their renderer and live FPS before attributing a cause.
