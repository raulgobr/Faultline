# Faultline 0.7.5 · Realism verification

The release addresses all 37 findings from the previous audit. All 64 test files passed. These checks cover specific scenes. The game still approximates structural failure, injury and recovery.

The original Northbank car rose 42.42 m in the previous replay. Its largest rebound measured across all steps is now 0.112 m. A taxi rebounded 0.801 m. All three crossings passed the hinge and shoulder checks. Direct blasts and falling beams still transfer real momentum in the simulation.

All five tools can produce a recoverable limb hit. All five original centered contacts still produce one fatality each. Confirmed fatalities, evacuated people and unresolved occupants are tracked separately. Fatalities earn zero points.

Open Faultline.html and select Play sandbox. Use M to visit Northbank, T for slow motion, B for stats, J for frame times and K for a screenshot. Finish your current run before reloading.

## Simulation cost

| Scene | Build | Median | 95th percentile | Worst | Above 16.67 ms | Peak RSS |
|---|---|---:|---:|---:|---:|---:|
| No shots | 0.7.4 | 5.89 ms | 9.72 ms | 46.73 ms | 19 / 1,440 | 352.1 MiB |
| No shots | 0.7.5 | 4.08 ms | 7.04 ms | 22.44 ms | 2 / 1,440 | 364.0 MiB |
| Bridge collapse | 0.7.4 | 7.98 ms | 14.65 ms | 58.60 ms | 59 / 1,440 | 383.6 MiB |
| Bridge collapse | 0.7.5 | 5.62 ms | 10.22 ms | 25.35 ms | 13 / 1,440 | 365.4 MiB |

Three 480-step trials per row after 16 initial ticks. Median and 95th percentile values are medians of the three run summaries. Worst step and process RSS are maxima. Time covers the CPU simulation and probe overhead. The old and new captures used the same workload on separate runs. Machine load and the number of pieces falling can change the results.

A retained disposed city held 88.3 MiB of JavaScript heap before dispatch cleanup and 19.7 MiB afterward. Retaining only the score used 19.7 MiB in both cases. This specific saving does not imply a matching decrease in process or graphics memory.

Keep the offline browser build for now. Enable automatic detail adjustment and try Medium if the frame meter shows persistent slowdowns. A desktop wrapper alone would still run the same simulation. Benchmark live GPU time and memory on the target PC before considering an engine migration.

## Remaining limits

- Bridge contact uses simplified deck cells, a short hinge phase and rigid fragments. Loose cables check standing roadway. Smoke and repeated spray can obscure the break.
- The city and people remain visibly stylized. Joint seams, a patterned fade and occasional limb overlap are visible. Fallen people can stop short of the waterline. Pedestrians steer around fire, but prolonged heat exposure is not modeled for them.
- The simulator tracks displacement separately. In the 720-step multi-hit series, 1,012 residents lacked a confirmed outcome. A damaged driver without a safe exit can remain trapped offshore.
- Thin decorative bars can extend outside the solid rubble. Aiming at those details can miss. Large slabs and terrain contacts remain approximations.
- The measurements exclude physical GPU rendering, audio and long play sessions. A simulated context loss preserved the run but produced six frames longer than 100 ms in the recorder. Hardware FPS and freedom from freezes are unverified.

## Comparison frames

- **Shoulder** Eight seconds after the last cable breaks, the isolated road section still hangs over the water in 0.7.4. In 0.7.5 it falls away, both collision probes clear and the through lanes stay open.
- **Pier** At 2.57 seconds the two replays have lost 11 and 9 panels respectively. A brace and taxi are airborne in the earlier run. The revised pier cap still supports a short section of road.
- **Recovery** One nonfatal hit in 0.7.5. The same pedestrian kneels, walks with a guarded stride and escapes. The camera follows from a constant offset. No points or deaths were recorded.
- **Pedestrian** At 11 seconds, the earlier figure has shrunk in place. The revised figure holds its full size before fading out. Both runs remove the model at 12 seconds.
- **Tower** The opening collapse still reaches its neighbor. Both runs lose 17 floors by nine seconds. The updated run records 21 civilian deaths and five evacuations, compared with 14 and three before. This view checks the chain reaction. A separate simulation tests isolated corners.

See Faultline-Realism-Results.html for embedded comparisons and ../audit/realism-075/frames for all 42 screenshots.

## Findings from 0.7.4 and verification in 0.7.5

### BRI-01 · An isolated lane hangs in the air after its last cable snaps

Trace shared deck edges to cable sockets, pier caps and abutments. Release isolated pieces as separate bodies and rebuild the surviving surface. Refresh the slope when a neighboring span falls.

The 3.75 × 7.5 m shoulder stayed up with its cable intact. Eight seconds after the cable broke, both collision rays cleared and both surface checks returned no road. All 30 panels remained standing and the through lanes stayed open.

**Limit**  The support search follows the edges of eight cells per deck panel. Whole panels still fail progressively.

### BRI-02 · A broken tower leg rotates around a point 6.75 m above its stump

Cut the stump and shaft on one plane. Pivot at the contact edge, yield to trapped braces and release the shaft if its bearing disappears. Eject chips clear of the cut face.

The 6.75 m gap at the 15.75 m shot disappeared. Both the stump top and shaft base were at 15.65 m. The 9.25, 15.75 and 16.25 m trials all had zero clearance at release and after half a second. Cutting away the footing freed both shafts immediately.

**Limit**  The brief hinge models contact and resistance with a prescribed rotation. The released pieces use rigid body physics.

### BRI-03 · A corner contact counts as a drivable crossing

Check lane continuity across each half-panel and require two rows of connected paving for lateral movement.

The staggered cuts left zero of 271 sampled centers usable across the joint. The map closed the bridge and counted one loss with all 30 panels standing. Moving one cut restored 43 usable centers, Damaged status and zero losses.

**Limit**  The crossing check approximates lane changes on a grid. Individual drivers can still encounter obstacles on the road.

### LAU-01 · Deck contact launches a slow car over 42 metres upward

Switch vehicles to rigid-body motion when a failing deck reaches their chassis, carry existing descent into the release, and ease changes of slope as the neighboring deck falls away. Split crossbeams and move loose chips away from fresh cuts so trapped pieces do not force each other apart.

The original car entered physics on tick 57, with vertical speed changing from zero to −0.163 m/s. It had been launched by contact on tick 199. The 42.42 m rise did not recur. Looking for the largest rebound after any earlier low, the car rose 11.2 cm. The largest rebound among 18 vehicles was 80.1 cm. This taxi rose as its tyre contacts on the rolling deck moved upward at 2.44 to 3.94 m/s. In separate trials, a car on an intact deck stayed level. The falling deck lifted the test car 3 mm. A direct blast raised it 3.514 m, and a 37 tonne crossbeam dented the roof.

**Limit**  The earlier peak metric misses smaller later bounces. The additional wheel trace follows every tick of this shot sequence. Other vehicles can rebound under changing deck angles and direct impacts.

### SPA-01 · The roadway sinks into an intact pier footing

The pier cap carries a thin road surface flush with the suspended lanes. A failed surface splits into solid pieces that settle on the cap. A later loss of support lets them fall.

Four cuts across panel 7 left the other lane surfaces at 0.12 m above datum until release. The diagnostic ray hit the road first. Four dynamic pieces totalling 22.208 t remained on the pier at three seconds. The previous build lost all four cells and left just two chips. The matching cut over open water still released a 67.5 t slab.

**Limit**  The broken pieces use simplified rectangular collision shapes with clearance around the pier columns. They share the existing cap of 32 dynamic pieces per crossing.

### SPA-02 · Cut cables pass through intact roadway

The cable solver checks each link against surviving tilted road strips, lets the ends drop through holes and generates a small splash on the first fast water entry.

Each Northbank midpoint cut went from 41 steps of cable penetration to zero and generated one splash. Tests also sampled whole links over the thin pier surface and on both side bridges. A socket fell through the missing shoulder.

**Limit**  Loose cables use a lightweight solver against standing roadway. They can still cross other cables or vehicles and retire after about seven simulated seconds.

### SPA-03 · Falling girders enter the harbor before the splash

Spray starts at the first submerged corner of a bridge fragment. Water drag accounts for the immersed share of each collision box. Removal waits until the highest box clears the surface.

The two Impulse fragments splashed at 0.683 s and the cutter slab at 0.817 s. All three splashed on their first wet step, down from seven or eight steps of delay. Their highest collision surfaces were at least 0.83 m underwater on removal. Each fragment generated one primary splash.

**Limit**  Immersion uses the vertical extent of each rotated box as a volume estimate. The replay uses the unchanged 0.7.4 probe, whose version field is hardcoded.

### PEO-01 · The hit area extends into empty space and misses moving limbs

The spatial index now includes extended limbs. Nearby ray candidates use the current walking or recovery pose, oriented bounds and the same triangles as the detailed figure. The closest exposed body region determines the contact.

The standing and running grids each tested 8,910 rays. Empty hits fell from 980 and 1,576 to zero, and missed silhouette points fell from 35 and 471 to zero. A pulse beside the head missed. A shoe contact registered without a fatality. Four additional running phases passed the coarser regression grid.

**Limit**  The grids cover selected poses at 4 m. Distant and compatibility graphics simplify silhouettes. Contact uses the detailed pose on the simulation clock.

### PEO-02 · A runner snaps into a new pose on a ranged hit

The ranged fall and overflow path blend the last limb, torso and head pose into the fall over 0.24 seconds. The eight-solver cap for close strikes remains.

At 5.85 m/s the hand and face moved zero distance at the transition. The boot moved 2.02 cm and the coat center moved 2.75 cm. The previous hand jump was 94.75 cm. Standing, running, turning and full-pool tests passed.

**Limit**  Ranged falls still use an animated skeleton and a separate moving root. They do not simulate independent rigid bodies for every limb.

### PEO-03 · A solid barrier stops the round but lets a fallen pedestrian slide through

A padded torso trace stops sliding into nearby obstacles and preserves tangential movement. The close-strike solver also samples a blocking surface for its joint constraints.

The 12 cm rear barrier stopped the root at z = 19.696 m on the near side of the face at 19.41 m. In open space it still reached 18.995 m. The front barrier blocked the round. Both fall paths kept the torso center clear over 145 ticks.

**Limit**  This is a directional obstacle check. Extremities can still overlap small or moving objects.

### PEO-04 · Fallen pedestrians shrink in place before removal

Both fall poses retain their dimensions and reduce pixel coverage during the last 0.75 seconds. The same 12-second removal limit remains.

The open-road coat stayed 45.45 cm wide at 10, 11 and 11.5 seconds, then the actor left the list at tick 720. The two-pose test verified decreasing coverage, released slots and exactly one recorded fatality.

**Limit**  A visible figure still fades when the cleanup deadline arrives. Tests measured part dimensions and coverage values.

### OUT-01 · Five different direct hits all jump straight to a fatality

Resolve the region hit and the force of the contact before recording a fatality. Glancing hits interrupt a stride. A harder limb hit can make someone kneel, then walk guardedly and run. Injured officers and firefighters pause their work. A follow-up hit can worsen the outcome.

All five tools produced a survivor on the separate limb trials with the camera near and far. At 0.75 seconds, two actors were walking guardedly and three remained incapacitated in each group. All five escaped by 7.5 seconds, without fatalities or points. The five original centered attacks were still fatal and the five shots or swings facing away still missed. Repeated fatality calls counted once.

**Limit**  The game uses timed reactions and broad hit regions. Centered head and torso contacts and a direct explosive bolt are still immediately fatal. There is no medical treatment simulation.

### HAZ-01 · A falling concrete block passes through a living pedestrian

Test downward movement against the upper torso for heavy rubble and gradually reduce the impact speed threshold as mass rises.

Both 2 m drops resolved on tick 21. The lighter block went from 35 live torso overlaps to zero. Each drop counted one fatality, gave zero points and spared the person 2 m away. On the populated sidewalk, 29 overlap ticks fell to zero. A second pedestrian at the edge of the same block was also struck.

**Limit**  A capsule and a torso sample approximate body contact. All 1,040 walkers survived a separate 60 s unprovoked run.

### HAZ-02 · Pedestrians walk through debris that blocks the player

Index substantial settled pieces in nearby crowd cells. Follow the box edges and constrain the final stride. Ignore removed, lifted and fast-moving pieces.

The walker took a 1.54 m detour, crossed to the far side and spent zero ticks inside concrete, down from 60 ticks. Turning the block, removing it and scattering small chips passed separate checks.

**Limit**  The local steering grid targets a refresh every 0.10 seconds or 0.146 seconds on Low. It approximates tilted pieces with horizontal footprints.

### HAZ-03 · New rubble piles move bystanders several metres in one tick

Support feet on the actual tread as each rubble layer grows and limit sideways corrections at steep edges. Route approaching walkers around the mound.

Deposits of 5, 60 and 150 m³ caused zero lateral movement, down from 2.60, 4.97 and 6.61 m. Through 90 ticks of growth the walker remained on top, rising less than 0.33 m per tick. The distant walker stayed put.

**Limit**  This applies to ground piles. Elevated rubble uses separate building support rules.

### HAZ-04 · Late arrivals walk straight through active street fires

Steer arriving civilians around nearby live flames at their height. Check for intervening cover and clear the steering adjustment when the fire goes out.

The late arrival panicked and came no closer than 3.0073 m to a fire of radius 2.88 m. Exposure fell from 3.50 s to zero. Wall and upper floor controls kept their heading. The walker passed through after extinction.

**Limit**  Steering considers the nearest flame on the same level. Continuous burn damage is outside this change.

### EVA-01 · Moving away can erase an airborne resident before landing

The crowd keeps falling residents active through landing. A roof lost after takeoff now leads to the next surviving slab. Landing also cancels downward momentum so a fallen body stays on that surface.

The support-loss test records two deaths at both viewpoints and zero removals in flight. A 4 m fall was safe even with an expired actor timer. Further breaks during 12 m and 36 m indoor falls each produced one death on the correct slab. The jumper survived a roof tile breaking in flight and landed one floor lower.

**Limit**  The support-loss fixture removes all storeys at once to isolate the fall from debris impacts.

### EVA-02 · Detached floors leave most resident records without an outcome

The run counter tracks unresolved residents when their storey or the slab directly under their room disappears. Confirmed outcomes, active residents and people in a surviving lobby stay separate. A second collapse closes pending departures from a lost lobby on the next step.

All 37,172 records survived the two-shot replay. The 513 residents on 14 lost storeys included 502 unresolved, three active and eight dead. No record lacked an outcome or active state, down from 503. Local slab losses added 27 unresolved for 529 total. A 720-step series with 155 wall openings ended with 901 unresolved on lost storeys and 111 on missing slabs, 17 confirmed resident deaths and four resident evacuations. It found no duplicate outcomes or invalid exits.

**Limit**  The supplemental evacuation-counts.json and evacuation-series.json measure resident states. Both are scripted replays. Unknown outcomes can stay unresolved. The game does not simulate a separate body for every closed-room resident.

### EVA-03 · A one-tick blockage discards a pending evacuation

Residents wait for a temporarily blocked door and retry the available routes up to eight times at increasing intervals. A permanently blocked exit leaves a shelter record if its floor survives.

One tick of blocked exits now yields one evacuation after the obstruction clears, up from zero. The same resident kept their clothing. A permanently blocked fixture released the queue slot after eight retries with zero deaths and zero evacuations.

**Limit**  The fixture simulates debris at all four doors. Residents sheltered after the retry window have no guaranteed later exit.

### EVA-04 · The first blast activates distant residents ahead of those nearest to it

The five available activation slots now prioritize residents within the blast radius and then those who lost support. Only newly activated residents receive the opening blast check after the walls and debris update.

The first Impulse activated five people inside its 8.009 m radius, up from zero. The closest was 1.294 m away. Reversing the broken tile order preserved the selected people. A separate obstruction test protected the shielded resident and excluded the earlier actor from the second check.

**Limit**  The model checks line of sight after breakage and keeps the existing activation cap. The unchanged 0.7.4 probe has a fixed version label. Its transferredInRange field includes newly displaced people because it reads the away flag. The subjects list measures actual activations.

### TRA-01 · Ordinary traffic can drive through a pedestrian

Guided and released vehicles check their moving hulls against pedestrians. Closing speed and the contact face distinguish a bump from a direct strike. Guided drivers brake after a fatal contact and can resume after three seconds.

At 10 m/s with 0.45 m of warning, all three close cases registered one loss each on the first step. Live torso overlap dropped from 35 and 36 steps to zero. Both guided cars stopped at 1.15 s. The 17 m control kept 3.109 m clear and the 2.4 m/s bump pushed the pedestrian clear without a death.

**Limit**  The response uses a pedestrian capsule and vehicle hulls. The unchanged replay script still labels traffic.json as 0.7.4.

### TRA-02 · Bridge wrecks leave driver outcomes unrecorded

Each moving vehicle carries a driver record. A clear exit promotes the same person to the street crowd. Cabin crush, detonation, sustained fire and immersion can cause a loss. Trapped occupants remain visible in the tally. Empty cars have no driver.

With fire and response enabled, one Northbank hit left three wrecks. Drivers 793, 794 and 811 died in sustained fire once each. Two wrecks later sank without a second loss. Driver 812 remained trapped at seven seconds. The original two-hit run without fire recorded three immersion deaths among four wrecks. Tests also verified blocked exits, identity after escape, safe arrival, empty cars and unchanged destruction points.

**Limit**  The single-hit replay is recorded in traffic-drivers.json. Drivers wait for crowd capacity and a clear street exit on either main island. They can stay trapped offshore.

### TRA-03 · A hole in one lane stops traffic in the intact lane

When a ferry route is obstructed, drivers follow the nearest vehicle in their lane on the straight. They rejoin one queue where the paths converge at each turnaround.

In 18 seconds on the isolated East Harbor deck, outer-lane crossings after the cut rose from one to five, matching the intact route. Four inner-lane cars stopped and none crossed the gap. A 60-second regression found no releases or sampled overlaps.

**Limit**  This isolates following behavior. Debris and impacts can still block both lanes. The full city recorded no East Harbor crossings in the first seven seconds after the cut.

### TOW-01 · One extra isolated bay pulls down five floors

Trace connected bays back to the foundation. Release isolated corners as falling debris, recompute the remaining loads and cancel a pending shear if losing the corner restores support.

The 12-, 13- and 16-bay corners left all 68 supported upper bays and ten floors standing. Previously the last two removed five floors. A second test unloaded a weakened lower joint during its 293 ms warning and prevented a stale collapse. In a 600-step simulation with residents and responders, the corner displaced 25 occupants and earned zero floor credit. Two later failures scored three floors apiece and one building. Totals matched the entire 109-tower city at every step. Only the target was alarmed, and every elevated rubble pile retained a live support.

**Limit**  Detached groups use representative rigid slabs carrying the group's masonry volume, capped at twelve extra bodies per fracture. Isolated single bays use the small debris path. The corner and secondary damage tests select exact bays by script.

### TOW-02 · Seven 50 mm hits shatter a section with both supports intact

Accumulate autocannon hits on each struck bay in the rotated section. After a break, recompute the connected pieces, remaining hulls and reactions at both supports. Remove the hit-count trigger for a whole-section shatter.

Seven 50 mm seam hits previously shattered all seven storeys into 29 sections. The same burst now breaks two of 158 bays. Both supports hold with 99.7% and 99.8% reserve. A full through-cut detached 75 bays from a supported 25-bay piece in a separate test. A direct support blast still freed the lodged section. The 890-step opening replay matched all reference measurements.

**Limit**  Impact damage is tracked per structural bay. Small cracks within a bay and individual reinforcing bars are not simulated.

### TOW-03 · A two-centimetre change switches off blast damage

Check the blast radius against the surviving collision boxes in the section's rotated coordinates. Use distance for spin attenuation and the existing per-bay strength test for local damage.

A 9.65 m blast at 1.01 m from the lodged section now breaks 13 bays, up from zero. Repeating at 0.99 m leaves the same 145 bays intact. Independent fresh tilted sections lost identical bays at the two offsets. Blasts beyond the radius or wholly inside a cleared opening miss.

**Limit**  The collision boxes follow surviving bay outlines. Blast damage still samples each bay at its centre.

### GRO-01 · Large slabs on a rubble pile extend above the solid cover

Fit large slabs, girders and panels to the solid steps when building each pile. Rotate long pieces along the slope and constrain the exposed edges without adding colliders.

The largest measured slab gap fell from 1.98 m to 0.301 m. All 556 slab samples stayed within a climbing step. Cover and grapple checks passed for four pile sizes, and the 120-pile persistence test still passed.

**Limit**  Thin decorative bars and small fragments remain outside the collision model. The probe still found 13 non-slab samples more than 50 cm above solid cover.

### GRO-02 · Undercutting a rubble pile pulls the grapple beneath the surface

Anchor the grapple to the individual rubble step it touched. Follow the moving face and release the hook when another step buries it.

The hook tracked all three excavations within 0.001 mm of the measured crest, replacing a 4.73 m gap after the third cut. The nearby street hook released and the distant hook held.

### GRO-03 · The round sculpture base has invisible square corners

Use the visible twelve-sided plinth footprint for collision and terrain height. Clip the remaining solid surface at excavation boundaries.

All four exterior probes and Street destinations now land on the 0.22 m paving. The two walks ended within 0.02 mm of each other. The interior stayed at 0.61 m, including after a cut along one edge.

**Limit**  Excavated portions use the existing one-metre terrain grid.

### GRO-04 · A four-centimetre aim shift switches wall excavation on or off

When a merged crater has reached its limit, allow a local cut if a direct strike can still excavate the wall. Keep the existing depth, site and terrain cell limits.

The 14.24 m and 14.28 m wall strikes each cut more than 1 m into equivalent mature craters. Their final heights differed by less than 5 cm. Striking the capped floor left it at −12 m with no new patches or sites.

### PLA-01 · An approaching SUV passes through the player

Drivers brake for a visible player in their path. When braking distance runs out, the vehicle moves the player clear with the same step limit used for walking. A player blocked by a wall can ride up onto the vehicle when there is headroom.

The original 90-step SUV probe recorded zero steps with the camera or torso inside the vehicle, down from 17 and 27. The SUV braked from 10.64 m/s to rest and pushed the player 2.11 m without reducing armor. Further tests kept the player on the road during uphill and downhill impacts. Losing the road after a push from shore triggered one water rescue and allowed a new grapple.

**Limit**  Nearby road vehicles use an oriented box around their collision shapes. The player can contact that box a little before the visible bodywork. If solid obstacles block both the push and the lift, there is no forced teleport.

### PLA-02 · Grabbing a rooftop mast duplicates the shaft

The grab removes the chosen fitting from the roof before the broken supporting bay releases nearby debris.

All three antennas stayed intact in the player’s grip. The replay found zero duplicate shaft pieces, down from three per antenna. Other detached roof fittings still fell.

### PLA-03 · Releasing the Arc cutter bypasses its pulse interval

The Arc cutter retains its previous pulse delay across releases, weapon changes and vanishing.

Held fire and alternating taps both made 15 contacts per simulated second against the same wall. Tapping previously produced 30. The first tap still landed immediately.

**Limit**  The check counts contact pulses. Damage also depends on the material and whether the target remains in the beam.

### RES-01 · An unstaffed patrol still locates the player

After both officers dismount, sight checks follow the officers, including the head position of a kneeling or recovering officer. If both die, the car leaves the active patrol roster and a ten-second replacement delay begins.

The original test detected the player 2.616 seconds after returning with no officers alive. The same test now regains contact after 10.883 seconds through a new patrol. Two replacement officers dismounted before the test ended. The control still dispatched at 15 seconds and fired 24 times after the player returned. In another test both injured officers kept their place in the patrol and regained sight over a 1.42 m wall only as they rose.

**Limit**  The dispatch replay uses empty streets. Traffic and blocked routes can delay a replacement.

### RES-02 · An earlier fire can block help even after both firefighters die

Dispatch checks the 41 m hose reach of surviving firefighters and the planned parking spot for incoming trucks. Blocked doors get a short unloading allowance. A truck that lost its entire crew releases its slot.

The fire 39 m from a previous call and the fire at a truck that lost both firefighters each went out after 8.7 seconds. Both previously burned for the full 12 seconds. With the original crew alive and in range, the second fire lasted 1.717 seconds and needed no extra truck. An injured crew stopped both hoses, retained the call and resumed suppression on recovery.

**Limit**  Two active engines remain the limit. The replay uses fixed fire lifetimes and clear roads. Structures can still block the water stream.

### RES-03 · Patrol cars cycle out of the same bridge assignment

Ground dispatch and retirement now use the same accessible quay for offshore incidents. Sight, search and weapon checks retain the player's true reported location.

One midspan closure sent one patrol over 36 seconds, down from three. The near-shore control retained one patrol and 18 shots. A separate district-change test confirmed that the previous unit can still give way to a new one.

**Limit**  Ground vehicles still stage at the shore for an offshore incident.

### RES-04 · A nearby stopped patrol vanishes when the final star clears

Nearby ground vehicles leave active service with their emergency lights off and remain physical obstacles after the final star clears. Cleanup checks distance and camera direction.

The patrol previously removed at 27.062 m remained in the bridge replay. At 27 m the focused test retained its model in the draw list and its collision body in physics, traffic and pedestrian checks. Turning away released it. Destroying a parked car transferred it to the wreck pool once.

**Limit**  Up to eight off-duty ground vehicles remain nearby. The farthest can be recycled on overflow. The rendering check inspected scene geometry without drawing a browser frame.

## Reproduction

The full evidence directory is audit/realism-075. See its README for input sequences, compatibility checks and provenance. The original probes sometimes identify themselves as 0.7.4 in their output.

Portable game SHA-256 `7c5a021f9df723457d130a56984ae7ad76f74364f0c958dec853a8a1aa702241`
