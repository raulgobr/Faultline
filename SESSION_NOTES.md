# Faultline restart handoff

Saved 30 December 2026. The workspace is `~/Desktop/Destroyer`. This handoff covers version **0.8.0**, on the `main` line after the 0.7.5 release.

**Version 0.8.0 is the source of record; the portable file must be rebuilt for it.** Run `npm run build` in the main folder to write `Faultline.html` for 0.8.0. The worktree that wrote these notes was not built, browser-tested or measured. Clear daylight (A) is the default look. **G** cycles the three looks and **J** shows the frame-time panel. Keep the existing storage key `faultline.prefs.v1`, so saved settings and records carry over.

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
| [Faultline.html](Faultline.html) | Offline game. Rebuild it for 0.8.0 first. Check for **0.8.0** on the menu. |
| [README.md](README.md) | Owner guide: controls, gameplay, settings, tools, source guide, build and test commands. |
| [ARTWORK.md](ARTWORK.md) | Generated pictures, photographed skies and surfaces, with sources and licences. |
| [src/render/README.md](src/render/README.md) | Renderer passes, module shape, shader and material rules. |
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
- **Destruction and effects.** Dust rolls through streets and stays on the street. Fires and soot stay behind the collapse dust. Windscreens crack.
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
3. Run `npm run replay`, `npm run check:collapse`, `npm run check:walkers` and `npm run stress` one at a time. They need no browser.
4. Run `npm run build`, then open the new `Faultline.html` and check the menu reads 0.8.0.
5. Graphics and sound checks need a browser on a quiet machine. Use `node tools/gpu/run.mjs city`, `node tools/sky/run.mjs`, `node tools/audio/run.mjs` or `node tools/e2e/play.mjs Faultline.html --browser=both`. Save old and new e2e results and compare them with `tools/e2e/compare.mjs`.
6. CPU cost: `node tools/sim/bench.mjs` and `node tools/sim/draw.mjs --against=<folder>`. The ratio holds on a busy machine; absolute numbers do not.

Results for 0.8.0: [[NUMBERS]].

## Known weak spots

- **The building collapse is being rewritten on another branch.** Its look and timing will change. Compare collapse results only after that merge.
- No 0.8.0 measurements are recorded yet: frame times, graphics cost and memory are [[NUMBERS]].
- The lighting looks and photographed skies need WebGL 2. The simple renderer has neither.
- The lighting pass is at the sixteen-texture limit. A new sampler there needs a shader rework.
- Old renderer files in `src/game` (`renderer.js`, `shaders.js`, `facades.js`, `streets.js`, `water.js`, `skyline.js`, `planting.js`, `vehicle-finish.js`, `atmosphere.js`) are used only by each other. `particle-shader.js` is used only by them too. Remove them together.
- `src/render/stand-ins.js` is not imported by any file.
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
