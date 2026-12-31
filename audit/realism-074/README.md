# Faultline 0.7.4 realism audit

Open `reports/Faultline-Realism-Audit.html`. It was moved there from the project root and reads `audit/realism-074/` and `public/fonts/` through relative links, so keep the folders where they are. `build.py` still writes to the root. For a fully local copy, extract the complete ZIP first. The Markdown report and `findings.csv` are alternatives. The previous historical report in `Faultline-audit.html` is separate.

This was a read-only review of the game. The report's proposals and acceptance criteria are pending. Its replays are fresh fixed-camera renders of v0.7.4. The most recent local user captures found predate this build. No personal screenshots or saved preferences are in the report.

## Evidence map

- `findings/*.json` holds the review, grouped by system. `evidence/*.json` holds instrumented results. `index.json` combines the register with the dashboard data. Evidence field names follow each probe.
- `evidence/suite-1.log` through `suite-8.log` cover all 52 root test files exactly once. They test current game rules. A passing run can coexist with realism gaps.
- `frames/` holds 36 unedited 1024 × 576 screenshots from current game source. Each film log records camera position, aim, game tick and counters. Times count simulation seconds after the initial settling interval. Offset cameras allow observation from the side. Some scripted inputs change position between taps. Films do not record manual keyboard sessions or live frame rates.
- `grid.json` contains projected silhouette masks from bottom to top. Each character marks an aim sample. 0 means neither, 1 means model only, 2 means hit shape only and 3 means both.
- `launch*.json` and `quiet*.json` contain three matched pairs. The carPath columns are tick, x, y, z and dynamic status. Index 805 refers to the original fleet array. Times vary with machine load. The repeated scenarios use the same seed to test reproducibility. They do not measure rates across random play.
- The numbered priorities indicate the proposed order for investigation. The categories are independent of priority. A listed design gap may require a deliberate change to gameplay.

## Reproducing the tests

Use the original 0.7.4 workspace with its installed Node dependencies. Work from the project root. Probe output goes to standard output. Save new runs separately. Use one job at a time with a time limit and process memory monitoring. The original measurements used two Mesa threads, three assigned logical CPUs, a 512 MiB JS heap and a watchdog that stopped a job if available memory fell under 5.1 GB or its sampled RSS exceeded about 1.23 GiB. Headless browser layout checks were separate and bounded. The local watchdog is outside the project. Set a comparable limit on the test host.

Run individual probes with the following pattern. Substitute a script name from the list below.

```sh
timeout 90s node --max-old-space-size=512 audit/realism-074/probes/bridge.mjs
```

The independent probes are bridge, span, people, hazards, evacuation, traffic, towers, ground, player and response. Use `people.mjs --outcomes` for direct contacts and `people.mjs --grid` for the diagrams. Use `launch.mjs --quiet` and `launch.mjs` for the car trajectory and timing pair. Use `npm test` for serial project tests. The optional batched script `probes/regression.sh` writes into the suite logs, so run it only in a copy.

Recreating the images requires the existing Linux Mesa GLES adapter and game art. Point FAULTLINE_GL to the local adapter if it differs from /tmp/faultline-gl/index.cjs. It is not required for reading the report. Choose one of shoulder, bridge, pedestrian or tower and use an empty output folder.

```sh
OUT="$(mktemp -d)" LP_NUM_THREADS=2 OMP_NUM_THREADS=2 timeout 90s node --max-old-space-size=512 audit/realism-074/probes/film.mjs shoulder
```

Run `python3 audit/realism-074/build.py` from the root to validate the saved results and regenerate the HTML, Markdown, index and CSV. This does not start the game or run a benchmark. The ZIP is documentation and test evidence. The game source, dependencies and machine-specific graphics adapter stay in the project environment.
