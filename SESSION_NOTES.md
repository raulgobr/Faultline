# Faultline restart handoff

Saved 30 December 2026. The workspace is `~/Desktop/Destroyer`.

**Ready to play · Alpha 0.7.5.** The player chose **A · Clear daylight**. It ships in the main game as the default. **G** cycles the three looks, **J** shows frame times and stalls. The game remembers manual changes. Keep the existing main game storage keys. The comparison build has its own settings.

The renderer, materials and adaptive quality changes from `graphics-lab/` now live in `src/`. Continue development in the root. The prior playable file and source archive are in `archive/v0.7.4/`. Keep the older audit and its evidence separate from current results.

## Restart

From a terminal, start a fresh session in this folder.

```sh
cd ~/Desktop/Destroyer && ./codex-10
```

The local executable passes `agents.max_concurrent_threads_per_session=10` to Codex. The graphics audit used ten subagents. Check the new session's actual capacity and instructions before delegating. The launcher does not start agents automatically. Plain `codex` does not use this local override.

Restarting Codex requires no game reload. Reloading the game resets the current city. Settings and all-time records use browser storage when available.

## Files to open

| File in Desktop → Destroyer | Purpose |
| --- | --- |
| [Faultline.html](Faultline.html) | Current offline game. Check for **0.7.5** on the menu and choose **Play sandbox**. |
| [Faultline-Realism-Results.html](Faultline-Realism-Results.html) | Current before-and-after report covering 37 cases. The MD and ZIP files contain text and evidence. The 42 fresh renderer screenshots are in `audit/realism-075/frames/`. |
| [Faultline-Realism-Audit.html](Faultline-Realism-Audit.html) | Unmodified 0.7.4 audit, with matching evidence in `audit/realism-074/`. |
| [Faultline-Compare.html](Faultline-Compare.html) | Graphics comparison with 28 screenshots in `graphics-lab/frames/`. `Faultline-Graphics.html` is the separate preview. |
| [Faultline-audit.html](Faultline-audit.html) | Offline report with 24 visual comparisons, 134 findings, checks, measurements and CSV export. |
| [Faultline-preview.mp4](Faultline-preview.mp4) | 30 seconds, 720p, 900 frames, stereo. The audit embeds a silent 540p copy under **Play here without sound**. |
| [README.md](README.md) | Controls, gameplay, limitations, development commands and source guide. |
| [ARTWORK.md](ARTWORK.md) | Original artwork and generation notes. |
| [audit/study.json](audit/study.json) and [audit/findings.json](audit/findings.json) | Saved measurements, comparisons, evidence and the finding register. |

The old 0.2.0 city build is preserved in `archive/v0.2.0/`. The current `Faultline-City.html` shortcut targets `Faultline.html`. The workspace had no active Git history at handoff.

## Current game

- Central Breakwater has 79 destructible buildings. Northbank adds 30 across 24 blocks, with parks, two hospitals, markets and a waterfront. Northbank Bridge connects the districts. West and East Harbor bridges lead to waterfront turnarounds. All three have destructible decks and supports.
- There are 800 pedestrians in central Breakwater, five times the earlier count, and 240 in Northbank. The model tracks 37,172 indoor residents with limited active simulation. Closed-room figures and seated drivers have lightweight records. A driver can leave the car, be trapped or die, and missing support can displace an indoor resident. The starting fleet has 702 drivers and 180 parked cars. Northbank Bridge starts with 32 on the deck. Each side crossing starts with 28 on the deck and two on the approaches.
- **1–5** select Impulse, Arc cutter, Gravity well, Meteor strike and the 50 mm machine gun. **6** is katana, **7** chainsaw and **8** axe. Click or press Enter. Hold for repeated attacks. Keep a moving target inside the reticle through contact. Reach is 2.25 m, 1.8 m and 2 m respectively. A solid surface blocks a strike.
- **M** opens the map. Choose Street, Roof or Air and double-click to reappear. **V** vanishes. Wanted stars persist and responders search for the player. **X** focuses the strongest visible threat, using remaining health to break ties. **B** shows destruction, evacuation and casualty totals, plus current injured, trapped and displaced counts.
- **K** captures a screenshot without pausing. **Shift+K** also hides the weapon. **L** recaptures aim. **C** descends while flying. Browsers can reserve **Ctrl+W** to close the tab. **Space** rises, **F** toggles flight, **R** returns to the plaza, and **Esc** or **P** pauses or resumes.

## 0.7.5 verification

- All ten agents worked on the 37 realism findings. All 64 test files passed on the release source. One legacy test caught an exit route blocked by flames during integration. The resident now takes a side route and gets credit only once the destination is safe. The original interface test is unchanged.
- The full city Northbank replay originally launched car 805 upward by 42.42 m. It now changes to a dynamic body on tick 57 and has a largest rebound of 0.112 m. Taxi 788 has the largest of all 18 rebounds at 0.801 m due to the outer edge of the deck rolling upward. For correct low-to-peak rises use `audit/realism-075/evidence/launch-context.json`. The older high-point probe misses later bounces.
- A dropped shoulder lost both collision surfaces. The deck, hinges, cable, pillar, ride and water checks cover all three crossings. The opening tower sequence still lost 17 floors. Airborne residents survive camera culling. Direct limb hits can stagger, temporarily incapacitate or allow escape. Centered direct hits can still be immediately fatal. The driver and resident simulation remains simplified. Unresolved residents count separately.
- The headless three-run bridge median step was 5.616 ms, p95 10.222 ms, worst 25.351 ms with 13 of 1,440 steps above 16.67 ms and 365.4 MiB peak process RSS. Under a deliberately retained disposed arena, clearing dispatch references reduced JS heap from 88.3 MiB to 19.7 MiB. This is not a GPU or live FPS result.
- Firefox tested the direct file with a graphics command recorder, the symlink in CPU mode, saved settings, A/B/C, stats, screenshots, pause and simulated graphics loss. Context switching caused stalls but kept the game running. Native GLES software rendering produced 42 scripted frames. The offline result viewer passed its 11 embedded image checks, filtering, CSV, enlargement and narrow viewport checks.
- Rebuild only the 0.7.5 report with `python3 audit/realism-075/build.py`. The report checks a pinned release digest and saved measurements. Keep the separately versioned reports and evidence, including the small street-fixture module used by `test/outcomes-075.test.js`. For future source archives include `audit/realism-075/probes/scenario.mjs`.
- Visible limits include joint seams, a patterned pedestrian fade, the shoreline constraint on sliding bodies, simple spray plumes, approximate rubble cover and prescribed initial pier motion. The development environment did not measure hardware graphics performance.

## 0.7.4 verification

- Ten targeted test files passed in the main project before the build. The preview previously passed 52 test files in serial batches. Fresh 1600 × 900 renders from the main source matched the original A captures byte for byte for street, pier, play and impact.
- Firefox verified the portable game and shortcut. The WebGL command recorder checked the A default with older settings, G, J, saved preferences, the time attack record and simulated graphics loss. Compatibility mode ran directly in Firefox. PNG download and pausing worked in both checks. No hardware FPS measurement is available.

## Earlier results through 0.7.3

- All **373 checks across 50 test files** passed, including 24 melee checks. A second serial run passed all 50 files. Firefox testing covered all three weapons against a moving street character, map travel, score updates, touch layouts, screenshots and recovery from simulated graphics loss.
- The original audit closed **104 realism and 30 gameplay findings**, including 50 critical items. Of 134 findings, 92 have named automated tests and 42 have manual checks. Newer 0.7 updates are documented separately.
- The 15-minute stress run completed **54,000 physics steps** with all three crossings cut, six stars, up to 12 response vehicles, 120 lasting rubble piles, 126 craters and 8,530 colliders at the end. Simulation memory at 5, 10 and 15 minutes was **611, 630 and 632 MiB**. This excludes browser and GPU memory. Measured frame costs in the CPU-rendered comparison increased from 0.5. Actual GPU performance on the player's machine remains unmeasured.
- The two-tower replay matched the stored results. Debris caused 104 damaging contacts across four neighboring buildings, including 15 breaks. The highest rise seen across 24 collapse trials was 7 cm.
- The audit's **10 Rooftop** compares the user's burning water tank screenshot with an approximate camera match. Two Impulse shots in the replay removed the tank and three of ten floors. **11 Spire** checks the metal roof. **12 Craters** and **13 Basin** show repeated meteor damage and a floor 8.57 m below street level after three barrages.
- Firefox verified the audit at widths from 320 to 1,440 px, including all 24 comparisons, CSV export and silent playback. The full stereo MP4 decoded successfully with FFmpeg. Headless Firefox stalled on sound in this environment. The silent preview worked, including seeking and resuming.

## Engineering context

The project uses Node.js 22.12+, Vite, Three.js and Rapier. Dependencies were installed. See the [source guide](README.md#source-guide) before editing. The portable game, audit and video are separate deliverables.

| Command | Use |
| --- | --- |
| `npm run dev` | Development server on loopback. |
| `npm test -- test/melee.test.js` | Example targeted test. |
| `npm test` | Full serial suite with a 512 MiB JavaScript heap limit per process. |
| `npm run replay` | Check two-shot collapse and neighboring damage against stored measurements. |
| `npm run check:collapse` and `npm run check:walkers` | Run separately to check 24 collapse trials and one minute of street activity. |
| `npm run stress` or `npm run stress -- --long` | Five or fifteen simulated minutes without rendering. |
| `npm run build` | Generate `dist/` and the portable game. |
| `npm run audit` | Rebuild the standalone audit from the saved evidence, including `audit/preview.mp4`. |

The earlier freeze coincided with a test failure printing a huge cyclic physics object. Keep logs bounded and avoid running several heavy checks together. The game has adaptive detail and a simpler fallback renderer. A simulated graphics failure preserved score, altitude and equipped weapon. The long simulation is evidence about physics and memory only. If the player reports another slowdown, check their build, renderer and live FPS before attributing a cause.
