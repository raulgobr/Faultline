# Faultline · Realism audit

Alpha 0.7.4 · 30 December 2026 · Breakwater City

**37 findings · 12 P1 · 21 P2 · 4 P3**

21 bugs, 11 approximations and 5 design gaps. The game has not been changed.

A road fragment stayed solid in midair after every connection was cut. A slow car shot upward over 42 m. Moving the camera changed a fatality count. The first fixes should make the visible scene, collision checks and recorded outcomes agree.

[Open the interactive field report](Faultline-Realism-Audit.html) · [Download the register](../audit/realism-074/findings.csv)

## Most important evidence

**8 seconds** — An isolated bridge shoulder still stopped both collision probes eight seconds after the last cable snapped. The result held in a full city with traffic.

**42.42 m** — A slow car gained 26.62 m/s of upward speed during one deck contact step. It rose 42.42 m from its first dynamic sample. All three damage runs reproduced the trajectory.

**1,576 of 2,470** — These accepted rays crossed empty space around one fixed running pose. Another 471 crossed the visible model but missed its hit shape. The samples measure this pose only.

**2 deaths or 1** — Only the viewpoint changed between two staged falls. Distance cleanup removed a resident at 27.47 m before landing in the farther run.

**503 of 513** — At four seconds, 503 residents assigned to lost floors had no trip or departure flag. Their outcomes were unresolved. The seven recorded civilian deaths were citywide.

**19 cars** — The bridge replay recorded 19 civilian cars destroyed and no civilian deaths. Visible drivers have no individual outcome records. A separate one-shot replay confirmed three occupied wrecks.

![Unsupported shoulder](../audit/realism-074/frames/day-shoulder-661.png)

Unsupported shoulder · 11.02 s. Full city with traffic. Four downward Arc cutter taps at the adjoining asphalt cells and a horizontal tap at the stay. Scripted aim and flight positions, normal game weapon and collision code.

![Northbank failure](../audit/realism-074/frames/day-bridge-154.png)

Northbank failure · 2.57 s. 16 settling ticks. Fire Impulse for ticks 1–74 toward the near pier of Northbank Bridge. Camera stays fixed.

![Street-level cleanup](../audit/realism-074/frames/day-pedestrian-660.png)

Street-level cleanup · 11.00 s. Northbank at street level. A single Arc cutter pulse at tick 1 after 16 settling steps. The camera, NPC and player are not repositioned after contact.

![Lost floors](../audit/realism-074/frames/day-tower-240.png)

Lost floors · 4.00 s. From the opening position with pitch −0.35 and yaw −0.335. Hold Impulse for the first 36 ticks and release.

## Recommended order

### 1. Repair support and contact first

Trace support for each connected deck fragment. Use a single break plane on tower legs. Release vehicles from the last safe wheel pose. Test both a quiet crossing and a falling one.

BRI-01 BRI-02 BRI-03 LAU-01 SPA-01

### 2. Make pedestrians part of the same physical world

Check nearby poses against the visible body. Resolve traffic and debris contact at every speed, then choose a reaction. Blend the current pose into the fall. Keep solid objects solid for pedestrians and the player.

PEO-01 PEO-02 PEO-03 HAZ-01 HAZ-02 TRA-01 PLA-01

### 3. Keep a record until the outcome is known

Separate a hit, an injury, an evacuation and a confirmed death. Keep falling people active through landing. Track drivers and residents cheaply while distant. A lost vehicle or floor alone cannot establish a death.

OUT-01 EVA-01 EVA-02 EVA-03 TRA-02

### 4. Retest secondary destruction and response

Separate a local corner failure from a whole-floor collapse. Check debris against its visible surface. Dispatch services by reachable crews and update their status at the shore.

TOW-01 GRO-01 RES-01 RES-02 RES-03

## Simulation cost

Three quiet and three damaged runs each covered 480 timed steps after 16 initial ticks. The table shows the median of the three run medians and 95th percentiles, plus the single worst step, total steps over 16.67 ms and largest process high-water mark. The measurements include the simulation and probe overhead. They exclude browser rendering, GPU work and audio. They cannot establish live FPS, a leak or the cause of a previous freeze.

|Run|Median ms|P95 ms|Worst ms|Over budget / 1,440|Peak RSS MiB|
|---|---:|---:|---:|---:|---:|
|No shots|5.889|9.719|46.725|19|352.1|
|Bridge collapse|7.982|14.651|58.601|59|383.6|

Keep spatial queries local. Run detailed contacts near a hit or moving obstacle and store distant occupants as compact records. Recheck the same replays after every change, then use J during real play to measure frame stalls. Keep adaptive detail on. A desktop wrapper alone would keep these rules and their errors.

## Scope and evidence

The 52 existing test files passed serially in eight bounded groups. The audit added controlled probes, full-city replays, fixed-camera captures and source review. Tests used local v0.7.4 modules, a 60 Hz simulation and the original city assets. Captures used Clear daylight on High via the offline Mesa CPU renderer, with scripted cameras and HUD hidden. They are fresh game renders. No user screenshot was used as replay evidence. Small signs may differ in a browser.

These tests measure consistency in the fictional game world. No engineering or medical prediction is implied. Deliberate flight, powers, protective armor, zero screen shake and delayed escalation were preserved. One seed or a constructed fixture cannot establish how often a fault occurs during unscripted play.

P1 means a major contradiction or a central missing outcome. P2 means a localized break in the simulation. P3 covers polish or tuning. A bug contradicts other game behavior. An approximation loses accuracy to a simplified model. A design gap needs a gameplay decision. Priorities and proposed thresholds are audit recommendations.

File fingerprint for Faultline.html (SHA-256) `060b13dcbe6bedde2ffe9591f2ac30c15d971fa916508c65de704d3ad426410c`

## Findings

### Bridge supports and failure sequence

Seven Northbank Bridge trials used the game’s physics rays, Arc cutter hit handling, structural solver, contacts, map status and score at 60 steps per second. The fixture omitted traffic and nearby buildings to isolate the cuts. Coordinates and panel IDs are in the probe, with IDs starting at zero.

**Control** — One cut cable produced 9 cm of sag after 0.25 seconds. The first three cuts on the same side left all 30 panels standing. Cutting a fourth neighboring cable queued two failures. Both panels fell, the map closed the crossing and the score counted it once. Two equal hits to one tower leg also released its 14 cables and the upper brace while the lower brace survived the initial break.

[Raw evidence](../audit/realism-074/evidence/bridge.json)

#### BRI-01 · P1 · bug · An isolated lane hangs in the air after its last cable snaps

Four cuts isolated a 3.75 × 7.5 m strip of roadway and railing. After its sole cable was severed, it sagged with the rest of the panel and stopped. Eight seconds later both halves still blocked downward rays and supported the game’s surface check. No neighboring deck cells touched its edges and no failure was pending.

**Reproduce** — In the fixture, cut cells 1 on panel 11, 2 and 3 on panel 12, then 0 on panel 13. Cut the cable on the left of panel 12 and inspect both remaining shoulder cells eight seconds later.

**Evidence** — isolatedShoulder.cableOn, isolatedShoulder.cableOffAfter8s and isolatedShoulder.shoulderSizeXZ. src/game/bridge-collapse.js:161–207 evaluates the whole panel. Lines 215–241 and 272–279 separate disconnected pieces only after the whole panel releases.

**Proposed change** — When a patch, joint or cable breaks, follow shared edges from each surviving deck piece to its actual anchors and neighboring supports. Release disconnected pieces and rebuild the remaining surface and collision shapes without dropping intact lanes.

**Pass condition** — With the cable attached, verify that the cut strip still has a support path. After severing it, require the unsupported strip to fall, both old deck rays to clear and the other through lanes to remain usable.

#### BRI-02 · P1 · bug · A broken tower leg rotates around a point 6.75 m above its stump

Two cuts at 15.75 m left a 9 m stump. The 35.25 m upper shaft pivoted in midair for 0.85 seconds. After half a second its lowest corner was still 6.62 m above the stump and a ray through the gap hit nothing. Moving the same two shots just 0.5 m higher reduced the initial gap from 6.75 m to 0.5 m.

**Reproduce** — In fresh fixtures, fire two Arc cutter pulses 0.2 seconds apart into the same outer face of the first right tower leg at 15.75 m, then repeat at 16.25 m. Inspect the stump and upper shaft during the first half second.

**Evidence** — pierHigh.second, pierHigh.halfSecond and pierHigh.hingeDuration against pierNext.second and pierLow.second. src/game/bridge-model.js:173–176 divides the shaft into height bands. src/game/bridge-collapse.js:63–83 and 107–119 place the stump at a band boundary and the pivot near the shot.

**Proposed change** — Use one fracture plane for the stump and the upper shaft, including both collision shapes. Keep a hinge only while the surfaces still touch. Release an unsupported shaft immediately if a section is blown away.

**Pass condition** — Repeat both heights and sweep shots across the other height boundaries. Every hinged shaft must touch its stump at the pivot within the modeled fracture tolerance. A shaft separated by open air must begin falling on the next step.

#### BRI-03 · P2 · bug · A corner contact counts as a drivable crossing

Four staggered cuts left only the right two lanes on one side of a joint and the left two on the other. The sides shared no lane. None of 271 sampled positions supported a 1.6 m footprint on both sides, yet the bridge stayed open internally, the map showed Damaged and the score counted zero bridges lost. Moving one cut restored a shared lane and 43 valid positions.

**Reproduce** — At the joint near z = −333.75 in the fixture, cut cells 1 and 3 on panel 12, then 6 and 4 on panel 13. For the connected control, move the last cut to cell 2. Wait four seconds and compare the map and score.

**Evidence** — diagonal and connected, including cuts, integerLaneMasks, commonLaneMask, commonCenters, map and bridgesLost. src/game/bridge-model.js:85–90 reduces each panel to whole lanes. src/game/bridge-collapse.js:145–157 allows a diagonal change across the joint. src/map.js:166–169 reads that result.

**Proposed change** — Track passable half-lanes across each seam. Require a shared strip wide enough for a vehicle. Allow lateral moves where neighboring lanes have enough continuous paving for a lane change.

**Pass condition** — The staggered cuts must change the map to Closed and award one bridge loss, even with 30 panels still standing. The control must stay Damaged with a route through and zero losses.

### Bridge traffic and falling decks

Eight seconds in the full city at High detail after 16 initial ticks. The same seed, player position and direction were used in an undamaged control and a three-shot Northbank replay. The probe tracks original vehicle identities and samples velocities immediately before and after the physics step.

**Control** — In the quiet run, the same car stayed at y = 0.965 m at every sample. No bridge or car was destroyed. The damage run reproduced the rendered sequence’s final tally of one closed crossing, 19 cars and 105,241 points.

[Raw evidence](../audit/realism-074/evidence/launch.json)

#### LAU-01 · P1 · bug · Deck contact launches a slow car over 42 metres upward

Car 805 entered dynamic motion on step 199. In a single physics step its vertical speed changed from +0.059 to +26.676 m/s. The only reported contacts were two deck contacts. No blast occurred that step. The car rose 42.42 m from its first post-step position and reached y = 42.581 m at 6.2 seconds. A taxi in the same run climbed 21.11 m.

**Reproduce** — Use the bridge replay at (100, 21, −344) facing (64, 12, −292). Hold Impulse for 74 ticks, then release. Follow the car at initial fleet index 805 through the first eight seconds. Repeat with no shots.

**Evidence** — launch.json topRises[0–1], blasts and carPath. Compare quiet.json carPath. src/game/road-course.js:117–136, src/game/traffic.js:774–784, src/game/arena.js:1109–1117 and 1149–1165. The jump occurs inside the contact step. The precise source of the impulse needs further isolation.

**Proposed change** — Measure contact penetration and deck velocity at each wheel on the transition tick. Transfer the last non-overlapping pose, release the car as support diverges and separate it from the deck without turning an overlap correction into launch speed.

**Pass condition** — On the recorded transition, verify that contact no longer creates the large upward impulse. Log the approaching surface speed and explanation for every rebound. Test an intact lane, a sinking deck, a real blast and a direct hit from a falling beam.

### Falling bridge sections and cables

Six isolated Northbank Bridge runs used the 0.7.4 Arena.step loop, weapon rays and rigid bodies at 60 Hz. The fixture omitted traffic, crowds and buildings. Measurements cover collision shapes, cable points and splash events. These are simulation results without rendered footage. Panel and cell numbers start at zero.

**Control** — One Arc cut left seven of eight road cells intact and all 30 panels standing for 3 seconds. A midspan Impulse caused 1.00 m of sag and released two 34.875 t pieces at 0.633 s. Both sank and lost their colliders at 1.517 s, with their highest collision surfaces at least 0.14 m underwater. The bridge counted once.

[Raw evidence](../audit/realism-074/evidence/span.json)

#### SPA-01 · P2 · bug · The roadway sinks into an intact pier footing

After four cross-lane cuts, 60 m² of road remained on the pier. At 0.817 s a surviving lane surface lay 0.561 m below the solid footing's top. A downward ray hit the footing first. At 0.833 s the game removed all four remaining cells and produced just two chips weighing 1.85 t in total. Over open water the same cuts released a 67.5 t slab plus the chips.

**Reproduce** — In the fixture, fire the Arc cutter straight down at cells 0, 2, 4 and 6 of panel 7 at 0.1 s intervals. Check the surviving second lane from above. Repeat on panel 12 over water.

**Evidence** — span.json aboveFooting.lastStanding, aboveFooting.release and overWater.release. src/game/bridge-model.js:161–167, src/game/bridge-collapse.js:269–306.

**Proposed change** — Give the deck its own bearing surface above the footing. Stop sag when the underside reaches it, then settle the surviving road as a broken slab or a few solid remnants on top. Keep the existing limit on moving pieces.

**Pass condition** — Before and after failure, a ray toward surviving roadway over the footing should meet road or deposited rubble before the footing. The open-water control should still fall freely.

#### SPA-02 · P2 · approximation · Cut cables pass through intact roadway

In separate tests on both sides, a severed 71.8 m cable had a simulated point more than 5 cm inside road concrete on 41 physics steps. The deepest point reached 0.691 m into a 1.4 m slab at 3.483 s. The road stayed open. Both cables disappeared at 5.65 s without a splash event.

**Reproduce** — With a fresh fixture for each side, cut the midpoint of the stay attached to panel 14. Check free cable points against the actual standing road boxes. Ignore railings, sockets and contacts within 5 cm of a surface.

**Evidence** — span.json cables[0] and cables[1], especially stepsInsideDeck, deepestM and panelIndex. src/game/bridge-stays.js:33–37, 60–79, 82–111. src/game/bridge-model.js:71–84.

**Proposed change** — During the existing cable length solver, check moving points and long segments against nearby surviving deck boxes. Allow them to slide over the edge or drop through an actual hole. Trigger one small water effect on a fast crossing.

**Pass condition** — Repeat both cuts. No free point should penetrate an intact slab by more than 5 cm. A cut made above an opening should still let the cable fall through.

#### SPA-03 · P3 · approximation · Falling girders enter the harbor before the splash

The first two Impulse fragments touched water at 0.683 s. Their splash flags arrived at 0.817 s, eight steps later. In the cutter run, a girder reached 1.019 m below the waterline before the slab triggered a splash. The immersion calculation uses the slab dimensions and misses the steel beneath it.

**Reproduce** — Use the fixture's single Impulse above panel 14 or four cuts on panel 12. Compare the lowest rotated collision box with the water level at −3.6 m on each step. Track that specific fragment's splash flag to exclude spray from smaller chips.

**Evidence** — span.json midpoint.deckFragments and overWater.deckFragments, especially firstHullWet, lagSteps and maxUnsplashedDepth. src/game/bridge-model.js:105–112, src/game/bridge-collapse.js:242–261 and 336–360.

**Proposed change** — Use the lowest submerged girder or slab corner for first contact and spray position. Scale drag as the larger slab enters, with one primary splash per fragment.

**Pass condition** — The first splash should fall within one physics step of contact in both runs. Keep the retirement check below the highest surviving collision surface and prevent repeat splashes.

### Pedestrian hits and falls

A single street actor in a level-road fixture. Compared the game's detailed pose triangles against 8,910 aim rays per pose from 4 m. Tested Arc cutter and 50 mm contact, a moving pedestrian, solid cover and 12 seconds of cleanup. These are geometry and simulation measurements. The two fixed poses do not estimate the frequency of misses during play.

**Control** — A centered Arc cutter hit caused one civilian fatality, zero damage points and a patrol scheduled for 15 seconds. A wider miss caused no fatality. Solid cover 2.98 m from the camera stopped the round. The open-road casualty left the target list immediately, rejected a repeat hit and was counted once through cleanup.

[Raw evidence](../audit/realism-074/evidence/people.json)

#### PEO-01 · P1 · approximation · The hit area extends into empty space and misses moving limbs

The upright hit capsule accepted 2,470 rays in each pose. Of these, 980 missed the standing model and 1,576 missed the side-on running model. It also rejected 471 of 1,365 rays crossing the runner. An Arc cutter pulse 14 cm from the nearest standing silhouette sample registered a fatality. A pulse through the runner's forward shoe missed.

**Reproduce** — Use the people probe's 2 cm aim grid and fixed front and side poses. Compare contact against the perspective projection of every triangle. Repeat the four individual Arc cutter pulses.

**Evidence** — people.json grid, arc.center, arc.besideHead, arc.wideMiss and arc.runningShoe. src/game/crowd.js:41–62, 275–298. src/game/arena.js:207–220. src/game/crowd-model.js:395–449.

**Proposed change** — Keep the spatial index. For close candidates, check a small set of pose-aligned shapes for head, torso and limbs. Expand the coarse query to include outstretched limbs and keep the nearest solid as the distance limit.

**Pass condition** — The center pulse connects, the two pulses through empty space miss and the shoe pulse connects. Neither pose registers contact through cover. Repeat the grid over several stride phases and report both error counts.

#### PEO-02 · P2 · bug · A runner snaps into a new pose on a ranged hit

At 5.85 m/s a hand jumped 95 cm and a boot jumped 49 cm between the final running pose and the first fall pose, before simulation time advanced. After one tick the hand had moved 87 cm from its original location, compared with 17 cm during uninterrupted running. The melee solver preserved the hand position at contact.

**Reproduce** — Run the fixture's alarmed walker for 34 ticks, fire one cold round, then sample the hand and boot centers immediately and after one tick. The melee control enters at the contact method without a swing.

**Evidence** — people.json liveGait.coldRound, liveGait.noHit and liveGait.meleeContact. src/game/crowd.js:309–344. src/game/crowd-model.js:100–181, 190–233.

**Proposed change** — Preserve the visible pose on nearby ranged hits and blend it into the fall. Reuse the capped melee solver where available and a short pose blend when the pool is full.

**Pass condition** — At the same timestamp each hand and foot center moves less than 5 cm when changing states. Test running, turning and standing, including the fallback when the solver pool is full.

#### PEO-03 · P2 · bug · A solid barrier stops the round but lets a fallen pedestrian slide through

A 12 cm thick static barrier placed 65 cm behind the pedestrian had no effect on the fall. The actor crossed the far face within 0.25 seconds and settled 30 cm beyond it, at the same position as the open-road control. The same barrier in front blocked the shot. This fixture uses a standalone collider. Building footprints have separate handling.

**Reproduce** — Use the probe's standing actor at z = 20. Compare the unobstructed shot against a static barrier at z = 21 and z = 19.35. Track the actor center through tick 90.

**Evidence** — people.json coldRound.inFront, coldRound.behind.samples and coldRound.open.samples. src/game/crowd.js:873–886, 1090–1134. src/game/physics.js:103–109, 389–397.

**Proposed change** — Sweep a small torso shape against nearby solids while a fallen actor is moving. Remove the velocity into the obstruction and retain tangential slide. Stop querying when settled.

**Pass condition** — The front barrier still prevents the hit. In the rear test the torso stays on the near side of the face at z = 19.41. Open-road settling and the one-fatality count remain unchanged.

#### PEO-04 · P3 · design · Fallen pedestrians shrink in place before removal

With the camera still facing the settled figure, its coat width fell from 45.45 cm at 10 seconds to 22.72 cm at 11 seconds and 7.1 cm at 11.5 seconds. All 25 parts disappeared by 12 seconds. The animation scales the figure even when it remains close and unobstructed.

**Reproduce** — Keep the open-road casualty in view and compare the dimensions at 10, 11, 11.5 and 12 seconds of simulation time.

**Evidence** — people.json coldRound.open.samples, ticks 600–720. src/game/crowd-model.js:100–107, 183–194. src/game/crowd.js:1157–1162.

**Proposed change** — Keep the cleanup budget and preserve body dimensions. Prefer removal when hidden and use a short coverage fade when a visible figure must be recycled.

**Pass condition** — Visible clothing dimensions stay within 2% of their settled size through cleanup. Removed actors release their simulation slots and retain one recorded fatality.

### Pedestrian outcomes

Five weapon paths with a stationary pedestrian in a level-road fixture. Each used a single tap and up to 40 weapon ticks, stopping at first registered death. Each was repeated facing away. This measures the game’s state transitions, without making medical predictions.

**Control** — All five facing-away controls missed. All five contacts recorded one fatality and zero damage points. The striking tools applied their distinct wind-up times.

[Raw evidence](../audit/realism-074/evidence/outcomes.json)

#### OUT-01 · P1 · design · Five different direct hits all jump straight to a fatality

The Arc cutter and 50 mm round set the fatal flag on the first tick. Chainsaw, katana and axe did so on ticks 10, 14 and 23 respectively, at the first contact. The attack paths call the same death routine without a recoverable contact state. The animation can differ, but these paths cannot produce a flinch, injury, escape or assisted recovery instead.

**Reproduce** — Run people.mjs with --outcomes. Compare the first contact tick and fatality count in each pair. The test isolates weapon timing and leaves the target stationary.

**Evidence** — outcomes.json taps and people.json arc. src/game/arena.js:209–220 and 270–276, src/game/autocannon.js:83–95, src/game/melee.js:29–45, src/game/crowd.js:309–345.

**Proposed change** — Separate registering a contact from resolving its consequences. Let a glancing contact interrupt movement, a stronger one cause a fall or incapacity, and a confirmed fatal outcome update the tally once. Preserve zero damage points for casualties.

**Pass condition** — Demonstrate an unobstructed miss, a glancing reaction followed by recovery, an incapacitated person and an independently confirmed fatality. Only the last changes the fatality count. Repeat in and out of view.

### Pedestrians around debris, falls and fire

Paired flat-ground fixtures ran the real 60 Hz arena, crowd and effects steps with a physics floor and no traffic or buildings. A separate drop used the populated city with one scripted bystander and block. Torso overlap means a point 1 m above the pedestrian’s feet lay inside the oriented collider. These tests read simulation state without rendering.

**Control** — Dropping the same 4.88 t block from 4 m produced exactly one civilian fatality, zero points and no harm to the bystander 2 m away. A 4 m pedestrian fall ended in recovery while a 12 m fall recorded one fatality. Both landed at the road surface. See drops and falls.

[Raw evidence](../audit/realism-074/evidence/hazards.json)

#### HAZ-01 · P1 · bug · A falling concrete block passes through a living pedestrian

On a populated city sidewalk, a 4.8825 t block fell 2 m and passed through a surviving pedestrian. Their torso was inside the block for 29 ticks (0.48 s). A responder’s line-of-sight test hit the block on every one of those ticks. On empty ground the overlap lasted 35 ticks. Making the block 4 cm taller raised its mass to 5.022 t and caused a fatality at tick 26. Both peaked at 6.27 m/s. At 5 t the code abruptly lowers its contact threshold from 7 to 4 m/s.

**Reproduce** — In the probe, drop a 1.5 × 1.4 × 1.5 m concrete block from rest onto a waiting civilian. Repeat with a 1.44 m tall block, then repeat the original from twice the height.

**Evidence** — drops[0–2], citySidewalk. src/game/hazards.js:59–90, 100–106. src/game/arena.js:1126–1187. src/game/physics.js:16–38. src/game/physics.js:398–413

**Proposed change** — Test substantial downward contact independently of the fast-hit cutoff. Use closing speed and remaining clearance to decide whether the person can move aside or is pinned. Keep the existing cheap rejection for tiny chips.

**Pass condition** — Neither block can pass through an upright survivor. Both 2 m drops resolve contact without a sharp outcome change from the 4 cm difference. The offset bystander stays safe and each fatality counts once.

#### HAZ-02 · P1 · bug · Pedestrians walk through debris that blocks the player

With or without a settled concrete block, a walker went straight from x = −3 m to +2.85 m. Their torso was inside the solid block for 60 ticks, one full second. The block stopped the player at −1.14 m and blocked responder sight. Steering collects fallen city props but skips new loose rubble.

**Reproduce** — Let a 1.4 m tall block settle for three seconds on the probe’s flat road. Start a walker at x = −3 m with a destination beyond it. Compare against an empty road and a player controller following the same line.

**Evidence** — resting[0–1]. src/game/crowd.js:783–818, 873–886. src/game/physics.js:398–413, 423–443

**Proposed change** — Index settled loose debris large enough to obstruct a walker in the existing local obstacle grid. Remove or refresh those entries when the piece moves, breaks or gets recycled.

**Pass condition** — The walker waits or detours without any torso overlap. Removing the block restores the straight route. Small scattered fragments leave the route open.

#### HAZ-03 · P2 · bug · New rubble piles move bystanders several metres in one tick

Three deposits moved a waiting bystander 2.60, 4.97 and 6.61 m sideways in 1/60 s at a reported speed of zero. Each first layer was just 0.312 m high. The same layers lifted the player 0.317 m without moving them sideways. A bystander 15 m away stayed put.

**Reproduce** — Use deposit directly under a stationary civilian with 5, 60 and 150 cubic metres of material. Advance one fixed step. This isolates pile growth from any blast or falling debris.

**Evidence** — piles[0–3]. src/game/ruins.js:89–126, 249–285. src/game/crowd.js:109–122, 722–727, 873–879. src/game/physics.js:423–434

**Proposed change** — Lift feet onto a shallow new layer when clear. For greater obstructions, resolve actual overlap with each step and limit sideways corrections. Preserve blocked paths around a steep mound.

**Pass condition** — A shallow deposit underfoot gives bounded vertical movement and no sudden sideways jump. A remote control stays still. Subsequent growth cannot trap an upright walker inside the mound.

#### HAZ-04 · P2 · approximation · Late arrivals walk straight through active street fires

A walker arriving one tick after a blast spent 3.50 s inside the fire’s 2.88 m radius and 1.73 s inside half that radius. The walker never panicked and finished at the same position as on an empty road. A walker already present at the blast died. The evacuation check recognises fire, but ordinary movement has no persistent fire avoidance.

**Reproduce** — Trigger a ground blast with a 12 m radius on the fixture road. Add a pedestrian 3 m from its centre one tick later and give them a destination on the far side. Compare with no blast and with a pedestrian already present.

**Evidence** — fire[0–2]. src/game/effects.js:362–365, 514–573, 830. src/game/crowd.js:394–424, 887–936. src/game/arena.js:406–410

**Proposed change** — Add persistent, height-aware fire avoidance to local steering. Account for walls and extinguished flames. If sustained exposure is intended to affect survival, model duration separately from the initial explosion.

**Pass condition** — An arriving walker reacts before traversing the active core. A fire behind cover or on another floor leaves the route open, and extinguishing the fire restores normal movement.

### Indoor residents and evacuation

Four seconds of the seeded two-Impulse replay with 109 towers, 37,172 registered residents and 1,040 street walkers. Two additional tests used one 14-storey tower without traffic, other walkers or falling rubble. The door test simulated temporary obstacles. The support test removed all storeys together. No rendering.

**Control** — The clear-door resident left the window at 2.057 s and appeared outside at 2.917 s with matching clothing. Blocking one exit sent that same resident to the opposite door. Both runs credited one evacuation and zero deaths.

[Raw evidence](../audit/realism-074/evidence/evacuation.json)

#### EVA-01 · P1 · bug · Moving away can erase an airborne resident before landing

Two active residents lost support at 11.233 s. Keeping the viewpoint close produced two recorded deaths. Moving the viewpoint 80 m farther away produced one. The game dropped the other resident from the simulation at a height of 27.468 m while they were still falling at 3.76 m/s. The 48 m distance rule ran before the landing check.

**Reproduce** — In the isolated tower, breach the seventh level above the lobby. Remove support 0.4 s before the earliest resident expiry. Repeat from camera z positions 47 and 127.

**Evidence** — singleTower.supportLoss.near and .far, first.resolved and end. src/game/crowd.js:523–539, 576–590, 1032–1067, 1169–1183. src/game/score.js:90–98.

**Proposed change** — Keep airborne residents active until landing or impact resolves. Defer recycling their slots or use a lightweight fall calculation for distant actors.

**Pass condition** — The paired runs should both record two deaths and zero unresolved airborne removals. Check that safe low falls also agree from both viewpoints.

#### EVA-02 · P1 · approximation · Detached floors leave most resident records without an outcome

The two-shot replay removed 14 floors containing 513 resident records. Ten were marked away. The other 503 remained assigned to missing floors with no trip and no departure flag. Both window display and new evacuation assignments now skip those floors. The city recorded seven civilian deaths and zero evacuations by 4 s. The actual fate of the 503 is unknown.

**Reproduce** — Use the seeded replay from (3, 66, 96) with yaw −0.335 and pitch −0.35. Hold Impulse for 36 steps, then release. Compare the room records with the surviving floors after 240 steps.

**Evidence** — replay.detachments and replay.end. src/game/structure.js:182–207, src/game/arena.js:554–572, src/game/occupants.js:103–120 and 234–243, src/game/crowd.js:543–558.

**Proposed change** — Track aggregate outcomes for detached rooms, including people in transit, trapped or unresolved. Keep the active character limit. Distinguish confirmed deaths from unresolved occupants in run stats.

**Pass condition** — Every original resident should remain assigned to an intact floor or have one traceable state after a shear. Repeated damage should preserve the total without duplicate outcomes.

#### EVA-03 · P2 · bug · A one-tick blockage discards a pending evacuation

When all four door checks failed at 2.917 s, the resident was marked away and the trip was cleared. A route was immediately available after the blockage lifted. Ten seconds later there was still no actor, queued departure, evacuation or death.

**Reproduce** — In the isolated tower, return an obstruction for each of the four door probes at release time. Clear the obstruction and advance the crowd for another 600 steps.

**Evidence** — singleTower.doors.allBlockedForOneTick, clear and oneBlocked. src/game/evacuation.js:76–99, src/game/crowd.js:488–505 and 1148–1154, src/game/occupants.js:119–121.

**Proposed change** — Keep a waiting state for a temporarily blocked door. Retry at bounded intervals while the floor remains safe. Hand the resident to shelter or a tracked outcome if the route closes permanently.

**Pass condition** — After a single blocked tick the original resident should reach a clear exit once and earn one evacuation. Permanent obstruction should produce no evacuation and retain a traceable state.

#### EVA-04 · P2 · approximation · The first blast activates distant residents ahead of those nearest to it

The first Impulse exposed 48 eligible room poses. Of these, 25 were within the 8.009 m crowd radius, the nearest at 1.294 m. All five activated residents were 9.193–12.598 m away. The blast checks active actors first, then activates residents in tile order. Of the 25 closer poses, 23 had clear sight lines after the break. This does not establish exposure through the intact wall.

**Reproduce** — In the same two-shot replay, inspect the first hit at 0.4 s. Compare the room positions eligible for transfer with the five people who become active. These are model positions, not screen visibility measurements.

**Evidence** — replay.shots[0].eligible and subjects. src/game/arena.js:406–421 and 502–511, src/game/crowd.js:361–374 and 543–558, src/game/interior.js:66–74, src/game/structure.js:60–82.

**Proposed change** — Rank exposed residents by local hazards, damage and proximity before filling the five slots. Evaluate the opening impact once with an explicit rule for shielding by the wall.

**Pass condition** — Reordering the same list of broken tiles should give the same selected residents. A nearby exposed room should take priority over a distant one of equal risk. A protected room should remain shielded.

### Traffic and driver outcomes

A seven-second, 60 Hz replay used the full starting city, traffic and crowd. It included one Northbank Impulse and a separate East Harbor cut. Dispatch and rendering were off. A reduced road fixture used seven real cars and four civilians in isolated lanes for 2.5 seconds. A separate driver-only test froze East Harbor with and without the missing patch.

**Control** — At 10 m/s with 17 m of warning the sedan slowed to 0.334 m/s and kept 3.109 m clear. A 13 m/s rear impact released both cars in one tick, pushed the lead car to 7.03 m/s and dented both. An empty parked car dropped into a crater. Three wrecks counted exactly once each, including two that later sank. All 30 West Harbor cars were moving at seven seconds.

[Raw evidence](../audit/realism-074/evidence/traffic.json)

#### TRA-01 · P1 · bug · Ordinary traffic can drive through a pedestrian

With only 0.45 m to brake, a sedan travelling at 10 m/s passed through a civilian. A point 0.925 m above the feet stayed inside the car hull for 35 simulation steps during landing recovery and 36 steps when upright, about 0.6 seconds. Both people survived without an impact reaction. A sedan released into rigid-body motion at the same starting speed registered a fatal impact on the first step. Guided cars skip contact checks below 12 m/s.

**Reproduce** — Run the reduced road fixture. Place a civilian in the lane 0.45 m beyond the bumper. Compare the guided, upright and released cases against the 17 m braking control.

**Evidence** — traffic.json road.tests and road.counters. src/game/traffic.js:818–848, src/game/hazards.js:74–89 and 100–112, src/game/arena.js:1110–1117 and 1185–1187.

**Proposed change** — When braking cannot prevent a collision, test the swept hull against nearby pedestrians in either driving state. Use relative speed to choose a physical reaction and separate people from the vehicle even below the fatality threshold.

**Pass condition** — The close cases must produce a consistent response without a living torso crossing the chassis. The 17 m control must still brake safely. Each person can count at most once.

#### TRA-02 · P2 · design · Bridge wrecks leave driver outcomes unrecorded

Three occupied cars were destroyed after one Northbank hit. Two sank and were removed. The score recorded three cars, zero civilian deaths and zero evacuations. Each car had a driver model but no tracked person. The game documents this simplification, so the counters cannot establish what happened to any of those drivers.

**Reproduce** — In the seeded full-city replay, fire Impulse straight down from (56, 8, −345.125) into Northbank deck 14. Follow cars 793, 794 and 811 for seven seconds.

**Evidence** — traffic.json bridge.before, bridge.lost and bridge.counters. README.md:127, src/game/traffic.js:18–48 and 273–295, src/game/render-scene.js:441–443, src/game/arena.js:914–942 and 1168–1182.

**Proposed change** — Keep a lightweight occupant record per occupied car. Resolve escape, entrapment or loss from cabin damage and submersion. Spawn a pedestrian only when a clear exit exists. Keep destruction scoring separate.

**Pass condition** — Account for each of the three drivers exactly once across explosion and later immersion. Empty parked cars produce no driver event. A driver who escapes retains the same identity.

#### TRA-03 · P2 · approximation · A hole in one lane stops traffic in the intact lane

The East Harbor driver model treats alternating lanes as a single queue. A single missing inner-lane patch reduced passing cars in the outer lane from five to one in 18 seconds. Five cars stopped in each lane. The outer track remained continuous across the sampled 140 m, and the isolated test excluded debris, collisions and pedestrians.

**Reproduce** — Compare the same 30 seeded East Harbor drivers on a stationary deck before and after a cutter hit on panel 17, cell 4. Count outward crossings at x = 366.125 m. The fixture uses the production driver code with no moving physics bodies.

**Evidence** — traffic.json bridge.eastCut, bridge.driverOnlyEast and bridge.openLaneMasks. src/game/quay-traffic.js:90–117 and 166–186. The full replay includes debris and separate physical impacts.

**Proposed change** — Choose the leader in the same lane on straight stretches. Keep a shared queue near turnarounds and merges where the two paths converge.

**Pass condition** — The inner lane must stop short of the gap. Over 18 seconds at least four of the original five outer-lane crossings should still occur without collisions or cars crossing a missing patch.

### Tower collapse and rubble

Six fresh v0.7.4 cities at 60 physics steps per second. Three fixtures staged matching corner cuts in one ten-storey tower. Three replays fired two Impulse shots from the opening view, then tested 50 mm rounds, nearby blasts or support loss. Weapon input and scripted positions used the game simulation. Rendering, crowd events and responders were excluded.

**Control** — The opening collapse damaged seven bays in the neighboring tower. Seven storeys lodged between two supports with no measured drift over 20 steps. A blast at the bearing released the section on the next step. Five seconds later, ten of the 13 solid piles contained material from the original tower. The physics world had 3,942 tracked colliders and one player capsule.

[Raw evidence](../audit/realism-074/evidence/towers.json)

#### TOW-01 · P1 · bug · One extra isolated bay pulls down five floors

A separated 12-bay corner broke away locally. Leaving one more bay on that corner made the game remove five of ten floors within 0.4 seconds. All 81 surviving bays in the upper four floors fell together, including 68 with direct support. Both cases retained 17 uninterrupted vertical paths and 79.6% of the damaged floor’s capacity. The solver treats any disconnected group larger than half a floor as failure of the whole floor beneath it.

**Reproduce** — Use the staged fixture at X 84, Z −140. Isolate a 2 × 2 corner on the top four storeys. Trim either four or three roof bays, then cut the final connection beneath the corner. The probe targets the exact bays directly.

**Evidence** — towers.json island12, island13 and island16, especially intactPaths, retainedLoadFraction, fallingBays and standingFloors. src/game/structure.js:111–129, 156–168 and 182–198. src/game/arena.js:502–525 and 554–570.

**Proposed change** — Track which bays belong to the isolated group. Release that group as its own section and recompute loads on the remaining structure before scheduling a full-floor collapse.

**Pass condition** — The 12-, 13- and 16-bay fixtures each detach only their own corner and leave the 68 supported bays attached. A separate complete cut across the floor must still release the whole upper section.

#### TOW-02 · P2 · design · Seven 50 mm hits shatter a section with both supports intact

At a corner seam, six rounds left the lodged section in place. The seventh broke all seven storeys into 29 loose sections, 0.8 seconds after the first hit. All 158 remaining bays were still intact and both support reserves read 100%. Each hit adds 0.76 to a shared damage counter even when the local damage check removes nothing. Crossing 5 forces the entire section to shatter.

**Reproduce** — Replay two opening Impulse shots. After the section lodges, hold weapon 5 from 2 m away at the outer corner where two floors meet. The rounds probe uses the actual weapon and scripted aim.

**Evidence** — towers.json rounds.hits, rounds.live and rounds.looseSections. src/game/autocannon.js:60–64. src/game/arena.js:594–605 and 711–754. src/game/bearings.js:43–71.

**Proposed change** — Accumulate impact damage on the struck member. Recalculate bearings and remaining connections after a local break. Reserve full breakup for a loss of support, enough material failure or a substantial impact.

**Pass condition** — Seven hits on the same seam may damage that area. They must leave the supported section in place while all 158 bays and both bearing reserves remain unchanged. The support blast must still release it.

#### TOW-03 · P2 · approximation · A two-centimetre change switches off blast damage

A blast with a 9.65 m radius placed 1.01 m outside the lodged section’s side removed zero bays. At 0.99 m it removed 13. The moving-section check ignores blast radius and skips every blast beyond 1 m horizontally or 2.5 m vertically in local coordinates.

**Reproduce** — Use the blasts fixture on the lodged opening section. Place two radial explosions along the same surface normal, farther one first, with no simulation step between them.

**Evidence** — towers.json blasts.at1.01 and blasts.at0.99. src/game/arena.js:406–434. src/game/structure.js:60–85 and 250–265.

**Proposed change** — Test blast radius against the surviving collision shapes. Pass the remaining blast strength into local damage and keep the safeguard against instant breakup from a secondary shock.

**Pass condition** — At both offsets, the blast reaches the same nearby bays within rounding tolerance. A control outside the blast radius causes no damage. Neither nearby blast should force the whole section apart on its own.

### Craters, rubble and ground contact

An intact 0.7.4 city for plaza walks and Street destinations. Separate flat-ground fixtures use the production physics, crater, rubble, grapple and falling-section code. Lead meteor tests omit the secondary rocks. Geometry comparisons use game models without rendering.

**Control** — The first lead rock cut 3.23 m into the road. At maximum depth the collision surface and terrain sampler agreed within 0.01 mm at 441 positions. The first of 120 permanent piles kept all nine solid steps and its original 2.77 m height after extra deposits.

[Raw evidence](../audit/realism-074/evidence/ground.json)

#### GRO-01 · P2 · approximation · Large slabs on a rubble pile extend above the solid cover

In one settled nine-step pile, 711 downward rays crossed at least 10 cm of a modeled floor slab. Of those rays, 376 met solid cover more than 50 cm below the slab’s top and 108 traveled over a metre farther. The largest slab discrepancy was 1.98 m on a 5.02 m plate. Aiming at that surface would hit a much lower step.

**Reproduce** — In the empty-ground fixture, settle 120 m³ at the origin. Cast a vertical ray every 25 cm across a 15 m square. Compare each ray with the six oriented plate models and the actual solid terraces. The thin decorative rods are excluded from these counts.

**Evidence** — ground.json rubble.plateHits, plateHalf, plateOne and worstPlate. src/game/ruin-model.js:152–168, 231–240, src/game/physics.js:128–135, 389–397.

**Proposed change** — Constrain each large slab’s tilt and overhang against several tread samples when the pile is built. Give the few remaining high projections simple solid shapes. Keep the small decorative pieces outside the physics budget.

**Pass condition** — Repeat the plate survey across several pile sizes. Keep exposed floor plates within one 0.38 m climbing step of the collision surface. Check the same positions with cover and grapple rays.

#### GRO-02 · P2 · bug · Undercutting a rubble pile pulls the grapple beneath the surface

The hook initially matched the solid crest at 2.77 m. One excavation beside the heap lowered the crest to 2.43 m but pulled the attached hook down to −0.33 m. After three edits the hook was 4.73 m below the crest. A separate hook on the excavated street released on the first edit. A distant hook stayed in place.

**Reproduce** — In the fixture, deposit 120 m³ of masonry at x = 8.5, z = 0. Settle it, hook its top with Q and apply the lead impact at the origin. Run settlement and refresh the attachment after each edit.

**Evidence** — ground.json grapple.rows. src/game/ruins.js:20–58, src/game/grapple.js:12–16, 26–42 and src/game/player.js:35–49.

**Proposed change** — Anchor to the actual tread under the hook. When the pile changes, follow the tread’s exposed face or release the cable if another layer covers it. The base can drop several metres while the top moves very little.

**Pass condition** — During each of the three edits the hook either releases or stays within 5 cm of the exposed tread. Keep the two road controls unchanged.

#### GRO-03 · P2 · bug · The round sculpture base has invisible square corners

All four probes 7.78 m from the plaza center hit the 0.61 m plinth, whose visible radius is only 6 m. The pavement is at 0.22 m. Street relocation accepted all four positions at the higher level. A walk that stayed at least 6.99 m from the center ended 39 cm above the adjoining control walk.

**Reproduce** — In the intact plaza walk west from x = 35.9 at z = 89.5, then at z = 90.9. The probe also selects Street at each corner, including x = 33.5, z = 89.5.

**Evidence** — ground.json plaza.corners, outside, walk and controlWalk. src/game/district.js:369–384, src/game/geometry.js:55–58, src/game/arena.js:80–88, src/game/physics.js:103–108 and src/game/craters.js:162–167.

**Proposed change** — Use the plinth’s twelve-sided outline for its walkable surface and for the height contributed to the crater mesh. Keep the surrounding paving separate.

**Pass condition** — The four exterior samples and both walks stay on the 0.22 m paving. The interior probe at x = 28, z = 89.5 still hits the plinth. Repeat after excavating one edge.

#### GRO-04 · P2 · approximation · A four-centimetre aim shift switches wall excavation on or off

At the 23 m radius limit a direct lead impact 14.24 m from center struck a wall only 1.82 m below the street. It changed nothing. Moving the aim outward to 14.28 m cut another 1.41 m. The merge rule sends the first hit to the already capped center. Only 1,539 of 65,536 terrain cells were in use.

**Reproduce** — In the isolated terrain probe deepen the origin with repeated lead impacts until the depth is 12 m. Trace the next lead rocks to the two offsets on the positive x-axis and pass each actual collision point into excavation.

**Evidence** — ground.json craters.inside, outside, cells and centerAfter. src/game/craters.js:180–204, src/game/arena.js:282–294 and src/game/sighting.js:41–45.

**Proposed change** — When merging would do nothing, check whether a local cut at the hit point could still remove material. Retain the depth and cell limits and blend the new cut into the existing basin.

**Pass condition** — Both wall samples respond to a direct strike on equivalent mature terrain. The center stays at −12 m and hits on the capped bottom do not allocate more patches.

### Player collisions, grabbing and weapon timing

The probe uses the 0.7.4 city, vehicle and crowd simulation, response system and player controller. It measures collisions and weapon events at 60 simulation steps per second without drawing frames. It adds two temporary walls high above town for controlled tests.

**Control** — Boosting for half a second covered 20.63 m in open air. An 8 cm wall at 4 m stopped the player at 3.56 m. Removing it let the player reach 11.57 m before the next wall. Machine gun rounds hit the front faces at 3.96 and 11.96 m respectively.

[Raw evidence](../audit/realism-074/evidence/player.json)

#### PLA-01 · P1 · bug · An approaching SUV passes through the player

An SUV crossed the player at 10.64 m/s. The camera point was inside the vehicle’s collision shapes for 17 steps (0.28 s) and the torso center for 27 (0.45 s). The player shifted only 1.02 m. A parked SUV correctly stopped a sprinting player 2.68 m from its center.

**Reproduce** — The probe places the player on the road 7 m ahead and 20 cm off the centerline of the first SUV in the starting fleet, disables arrival protection and supplies no movement for 90 steps. In play, stand in a busy lane facing oncoming traffic.

**Evidence** — player.json → traffic, parked. src/main.js:352–362, src/game/player.js:150–165, src/game/physics.js:89–92 and 423–443, src/game/arena.js:1108–1116.

**Proposed change** — Include the visible player in drivers’ obstacle checks. Sweep the vehicle’s travel against the player after each physics step and move the player to a clear position on contact. Preserve the existing armor and camera settings.

**Pass condition** — Repeat centered and offset approaches with the SUV moving and with it parked. The camera must never enter a solid vehicle. A moving car must stop or displace the player to a clear spot.

#### PLA-02 · P2 · bug · Grabbing a rooftop mast duplicates the shaft

Each of three grabs removed the mounted shaft but produced both an intact held shaft and three separate pieces with collision bodies. The pieces alone accounted for the full original lengths of 10.70, 13.19 and 12.24 m.

**Reproduce** — Fly level with the middle of a rooftop antenna and press E on its metal shaft. The first probe starts at (25.40, 87.27, −128.88) and aims along negative Z at the tower centered on (28, −140).

**Evidence** — player.json → masts. src/game/arena.js:128–144 and 502–528, src/game/roof-support.js:68–105 and 110–138.

**Proposed change** — Reserve the grabbed fitting before the roof releases debris. Hand that piece to the player and only split material left behind.

**Pass condition** — Across all three towers the mounted, held and loose lengths should add up to one original shaft. Unrelated detached fittings should still fall.

#### PLA-03 · P3 · design · Releasing the Arc cutter bypasses its pulse interval

Holding fire for one simulated second produced 15 contact sparks. Alternating one step on and one off produced 30 at the same spot. Each release clears the delay. The alternating sequence would require 7.5 taps per real second in quarter-speed mode.

**Reproduce** — The probe aims at a fixed wall for two 60-step runs. One holds fire continuously. The other taps on every second step. It counts contact events, without assuming twice the structural damage.

**Evidence** — player.json → cutter. src/game/arena.js:185–189, 209–221, 319–322 and 1099–1101. src/main.js:349–362.

**Proposed change** — Keep the next allowed pulse time across releases. If rapid tapping is an intentional bonus, document the mechanic.

**Pass condition** — If the intent is a common pulse limit, both input patterns should produce at most 15 pulses in 60 steps and preserve the first tap.

### Pursuit and emergency dispatch

Eight deterministic 60 Hz fixtures used the game’s response, crowd, routing and scoring logic on empty roads with clear sight lines. The cutter hit real crowd capsules in the patrol cases. The bridge cases applied four direct cutter hits across Northbank deck 14. Fire cases used 12-second fires with the game’s hose logic. These tests omit ambient traffic, rigid-body motion, debris and graphics.

**Control** — One civilian casualty from the cutter gave zero damage points and sent the first patrol at 15 seconds. The two officers fired 24 times after the player returned. Each bridge test registered one closure. Changing the second fire’s separation to 44 m allowed another engine to deploy.

[Raw evidence](../audit/realism-074/evidence/response.json)

#### RES-01 · P2 · bug · An unstaffed patrol still locates the player

After both officers died, the vehicle still reported the player 2.616 seconds after reappearance, almost exactly as fast as the staffed control. The fatality tally correctly showed two officers. At 39.867 seconds no armed officer remained, yet the parked car held the sole one-star slot. No replacement came and no shots followed.

**Reproduce** — In the patrol fixture, wait for both officers to leave the car. Hit both with separate cutter pulses, keep the car intact, vanish and return in the same spot. Compare with the same sequence leaving the officers alive.

**Evidence** — patrol[0..1].lastIncident, reappeared, reacquired, survivingOfficers, carsSent and shotsAfterReturn. src/game/crowd.js:323–327, 618–649 and src/game/response.js:195–213, 339–350, 464–467.

**Proposed change** — Track living, assigned crew separately from vehicle health. Once all patrol officers have dismounted and died, retire the car’s sight and active patrol slot. Allow a replacement after a bounded delay while retaining the parked vehicle.

**Pass condition** — At one star, a fully deployed patrol with no surviving crew cannot reacquire the player by sight or indefinitely hold a response slot. One surviving officer with a clear view can still reacquire after the intended delay.

#### RES-02 · P2 · bug · An earlier fire can block help even after both firefighters die

A fire 39 m from a finished call burned for 12 seconds without help. A second engine had a clear route, but the nearest firefighter remained 52.185 m away, beyond the 41 m hose limit. Moving the fire 5 m farther away brought a second engine. The same 42 m exclusion zone blocked help at the original site after both firefighters died. With both alive the new fire lasted only 1.717 seconds.

**Reproduce** — In the fire fixture, start a street fire at the origin. After nine seconds start another at x = 39 m along the same road. Repeat at x = 44 m, leaving the staging point and first crew unchanged. Repeat at the original site with both firefighters alive and then with both removed by the casualty handler.

**Evidence** — fires[0..3].firefightersLost, secondRouteAvailable, nearestFirstCrew, mostEngines, firstSprayAtSecondFire and observedLifetime. src/game/response.js:320–337, src/game/fire-access.js:1–4, src/game/crowd.js:323–327, 618–649, 943–966 and src/game/dispatch.js:213–223.

**Proposed change** — For a stopped engine, check living firefighters and actual hose reach before declaring a call covered. For crews still driving, use the planned parking spot and keep the existing two-engine cap.

**Pass condition** — When a second reachable call has no crew within range and a vehicle slot is free, assign another engine. A nearby crew already able to reach the new fire should suppress redundant dispatch.

#### RES-03 · P2 · bug · Patrol cars cycle out of the same bridge assignment

A single midspan closure sent patrol cars at 15, 24 and 33 seconds. Both earlier cars had already stopped at shore. They disappeared at age nine seconds, 127.859 m and 140.930 m from the player, and were replaced immediately. The same closure reported from the approach sent only one car. The dispatcher directs cars to a quay, then dismisses them for being too far from the original offshore point.

**Reproduce** — In the bridge fixture, close Northbank deck 14 with the player fixed at x = 56, z = −349 m. Watch the shore staging location over 36 seconds. Repeat at z = −244 m.

**Evidence** — bridge[0..1].report, dispatches and retired. src/game/bridge-collapse.js:145–157, src/game/dispatch.js:15–20, 183–186, 252–259 and src/game/response.js:339–365, 729–740, 764.

**Proposed change** — Use the assigned accessible staging point for distance-based retirement while the incident remains offshore. Preserve the player’s actual last-known position for search, weapon range and visibility.

**Pass condition** — An on-station patrol at the correct quay stays assigned through one uninterrupted bridge search. Moving the reported incident to another district can still release or redirect the old unit. Search and range limits remain intact.

#### RES-04 · P3 · approximation · A nearby stopped patrol vanishes when the final star clears

At 32.017 seconds the near-shore case removed a stopped patrol just 27.062 m away. Its officers had fired 18 shots. Clearing the wanted level skips the 67 m distance guard and removes the car without checking the camera or driving away. The probe recorded the removal request, with no rendered view.

**Reproduce** — Use the near-shore bridge fixture at x = 56, z = −244 m. Make no further reports and inspect the removal callback as the last star expires.

**Evidence** — bridge[0].retired[0], shots and level. src/game/response.js:267–279, 729–738, src/game/arena.js:883–894 and src/game/crowd.js:996–1001.

**Proposed change** — End combat immediately when the star clears. Keep nearby visible vehicles parked or have them leave. Recycle a car after it is hidden or safely distant, within a fixed vehicle budget.

**Pass condition** — With the patrol in sight at 27 m, losing the final star stops attacks without deleting the car that frame. Turning away or leaving the area permits bounded cleanup.
