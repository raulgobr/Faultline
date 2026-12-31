# Faultline 0.7.5 verification

Open `reports/Faultline-Realism-Results.html` for the offline comparison. It was moved there from the project root, `build.py` still writes to the root. The new report uses the earlier findings in `audit/realism-074/index.json` and pairs them by ID with the 12 files in `results/`. The prior release is preserved in `archive/v0.7.4/`. The compiled game is `Faultline.html`. The shortcut `Faultline-City.html` points to the same file.

## What was measured

- The findings refer to reproducible in-game cases. The tests do not establish structural engineering accuracy, medical validity, or photographic realism.
- The unmodified 0.7.4 scripts were used on revised source for matching fixtures. Some contain a literal 0.7.4 label in their JSON. The new evidence directory, release digest and result records identify the actual release. The evidence includes checks from integration as well as a final full test pass. All 42 PNG files and the five scene records matched a second capture on the release source, recorded in `evidence/rerender.json`. All measurements used a single queue, one process group per check and a memory watchdog.
- `probes/launch.mjs` extends the earlier launch trace with the first free-body step and nearby panel state. `evidence/isolated-launch.json` is an intermediate experiment on otherwise old code, with early vehicle release alone. It is not a release benchmark. `vehicle-impacts.mjs` compares the undamaged car, failing support, deliberate blast and a falling beam. `span-rotated.mjs` covers all three bridge orientations.
- `probes/launch-context.mjs` measures rebound after any earlier low, looks at persistent contacts and measures panel motion at wheel positions. Its 11.2 cm and 80.1 cm results supersede the older metric that considered only the overall highest point.
- `probes/outcomes.mjs` aimed at a single actor through the normal weapon paths, with the simulation viewer near and far. The standing subject is deliberately held still during the input until the weapon finishes its stroke. The crowd then runs at 60 simulation ticks per second. `response-states.json` contains the results. `outcomes.json` contains the earlier center and facing-away checks. `people.json` includes the triangle-mask comparisons.
- `ground.mjs` adds a hull survey and permits zero misses. The existing ground probe assumes that at least one overlap is missed. `evacuation-series.mjs`, `towers-integration.mjs` and `traffic-drivers.mjs` exercise interactions between systems.
- `frames/` holds 42 real renderer outputs at 1024 × 576 with the HUD hidden. `film.mjs` uses the project's local GLES adapter (set FAULTLINE_GL to its path) and software rendering. It follows the original 36 camera samples and adds six frames tracking one survivor. This produces actual game geometry and materials, with scripted input. It measures no hardware frame rates.
- Firefox tested the portable file in offline compatibility mode through the shortcut. A separate Firefox recorder exercised graphics commands and simulated a lost WebGL context using the direct file. That browser check does not draw the WebGL scene on a physical GPU. Both tests disabled audio and used temporary profiles. No user settings were changed.
- `probes/memory.mjs` needs Node's `--expose-gc` flag. Its heap figures concern a retained disposed arena, an artificial reference held by the test. The browser, physical graphics memory, and extended play are separate measurements.

## Repeating the checks

Use a terminal in the project root. Run the scripts individually. Close extra game tabs before replaying the heavy checks. The GUARD environment variable can point to a local wrapper providing resource limits. The recorded Linux checks used one lock, a 512 MiB V8 old-space cap per process, a timeout and a separate sampled process-group memory safeguard. The optional wrapper is host specific.

```sh
bash audit/realism-075/probes/regression.sh
bash audit/realism-075/probes/measure.sh
node --max-old-space-size=512 audit/realism-075/probes/launch.mjs
node --max-old-space-size=512 audit/realism-075/probes/outcomes.mjs
node --expose-gc --max-old-space-size=512 audit/realism-075/probes/memory.mjs
python3 audit/realism-075/build.py
```

The two shell commands overwrite the corresponding saved logs and timings. The Node commands above print the new measurements to the terminal. The Python script checks the stored records and packages HTML, Markdown and ZIP. It does not rerun gameplay. The ZIP is a report and evidence bundle. Re-running the checks also requires the project and its dependencies.
