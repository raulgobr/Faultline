# Renderer

New in 0.8.0, and since 0.14.0 made for a land of 3 x 3.9 km with mountains, forests and animals. Deferred, linear HDR, WebGL 2. `gl.js` holds the WebGL helpers, `glsl.js` the shared shader code.
The game runs from one offline file in Firefox and Chrome. `EXT_color_buffer_float` is required.
`OES_texture_float_linear` is used when the browser has it. Browsers without WebGL 2 get the canvas
renderer in `src/game/software.js` instead.

## Frame

`renderer.js` runs these passes in this order.

| # | Pass | Module | Output |
|---|---|---|---|
| 1 | Sun shadow maps, flash shadow atlas | `shadows.js` | depth textures |
| 1a | View of all roofs from above, only while it rains, a few times a second | `rain-cover.js` | depth texture that keeps rooms, tunnels and bridges dry |
| 2 | Room interiors and their occupants | `geometry-pass.js` (`renderRooms`) | `officeView` RGBA8 |
| 3 | Geometry | `geometry-pass.js`, `materials/*` | `gAlbedo` srgb8a8, `gNormal` rgba16f, `gEmit` r11g11b10f, `gTrack` r8 (number of the moving body), `gDepth` depth24 |
| 3+ | The open country in the north and the land behind it, two calls | `country.js`, `country-sheet.js`, `country-maps.js`, `materials/country.js`, `materials/country-ground.js` | same buffers, and a map of the shadow that the mountains throw on the land behind |
| 3+ | The water of a flood, and that of the valley of Stillwater Dam in one call | `flood-pass.js`, `reservoir-pass.js`, `materials/reservoir.js`, `materials/reservoir-wave.js` | same buffers |
| 3a | People as smooth bodies, one instanced draw per model and level of detail | `people.js`, `people-shaders.js`, `people-model.js` | same buffers. Their `gEmit` holds how many pixels the body moved since the last picture, for pass 12 |
| 3a | Wild animals in the same way, the near ones with layers of hair | `beasts.js`, `beast-shaders.js`, `materials/fur.js` | same buffers |
| 3b | Glass shards into the geometry buffers | `particles.js`, `particles-shards.js` | same buffers |
| 3c | Loose paper and leaves, only in a storm | `rain-litter.js` | same buffers |
| 4 | Ambient occlusion, contact shadows | `occlusion.js` | half-size `rgba16f`: r = ambient occlusion, g = contact shadow, b = distance |
| 5 | City light volume, city proxy reflection | `city-light.js` | light volume textures, block map |
| 6 | Screen-space reflections | `reflections.js` | half-size `rgba16f`: rgb = radiance, a = confidence |
| 7 | Shadows per pixel | `shade.js` | `rg16f`: r = sunlight, g = light of the strongest flash |
| 8 | Lighting and sky | `lighting.js`, `environment.js` | lit image, `rgba16f` |
| 9 | Light pools and contact shade on the ground | `ground-pass.js` | blended into the lit image |
| 10 | Haze, dust volume, light shafts | `volume.js`, `dust.js` | blended into the lit image |
| 10b | Heat picture of the vision mask, only while it is worn | `post-mask.js` | an image of its own, which passes 11 and 12 use in place of the lit one |
| 10a | Street lamps, then the lamps of the airport, one call each | `lamp-glow.js`, `airfield-lights.js` | blended into the lit image |
| 10c | The blast of a reactor and its cloud, only while there is one | `nuke.js` and `nuke-*.js`, see [The great explosion](#the-great-explosion) | a lit image of its own, which the passes after it use |
| 11 | Particles, fire, tracers, glass shards | `particles.js` | blended into the lit image |
| 11a | Channel of a lightning bolt while it glows | `rain-bolt.js` | blended into the lit image. Its light on city, clouds and haze is part of passes 8 and 10 |
| 11b | Drops, splashes, spray and far rain, only while it rains | `rain.js`, `rain-shaders.js`, `rain-spray.js` | an `rgba16f` layer that the last step of pass 12 lays over the filtered picture, because the filter would wash the drops out |
| 12 | Temporal filter, exposure, bloom, tone map, finish | `post.js` and `post-*.js` | canvas |

## A large world

The land measures 3 x 3.9 km. What nobody can see from where the player stands costs no draw call and no work on lists.

- **Static sectors** (`src/game/static-sectors.js`): a wood, a hillside or a dam comes as batches with a ball around each. Those out of view or beyond their `reach` are left out. A system offers them with `sectors(scene)`, a district with `kit.sector()`.
- **Distance bands**: towers have four levels (`tower-parts.js`; the last one begins at 820 m on high), structures three (`steelwork-view.js`), street furniture keeps its large parts only (`street-props.js`). `afar.js` decides what is left of any list of parts. Markings, kerbs and gratings are in the lists only around the player (`ground-cells.js`).
- **Light between the houses** (`block-map.js`, `city-light*.js`): a window of 1664 x 2048 m at one metre per texel that moves with the player in steps of 384 and 512 m (`block-frame.js`). Its store wraps around, so a place keeps its texel and only the new strip is drawn, spread over some dozen pictures. Over the island it lies where it always did. Outside it the light is that of an open field.
- **Shadows** (`shadows.js`): the near map, the wide one (522 x 446 m around the player, as high as the slope he stands on) and one of the whole land with two metres per texel (`src/game/land-casters.js`). That one is drawn once for a place of the sun and again three seconds after something large has come down.
- **Shadow of the mountains** (`ridge-shade.js`): the shadow maps hold what stands on the ground, but not the ground. One sweep for each look works out the height below which a ridge keeps the sun out, every 16 m. `ridgeLight(p)` in `shade.js` reads it once per pixel.
- **Lamps** (`lamp-field.js`): the table reaches over the whole land, and its strip of lamps holds 8,192 of them. A cell keeps the twelve that light it most.
- **Horizon**: the sea ends where `hazeDepth` in `volume-haze.js` has hidden it, 13 km away. Sky pixels fade into the same haze.

`tools/gpu/lab.html` with `lab.steady()` gives draw calls, triangles and milliseconds for a place. One draw call costs Firefox about eight microseconds.

## Files

- Core: `renderer.js` (the `Renderer` class), `frame.js` (per-frame uniform block), `gl.js` (`RenderContext`, `Program`, `Target`), `glsl.js` (shared shader chunks), `modules.js` (the one list of implementations), `textures.js` (GPU copies of the pictures and PBR arrays), `art.js` (loads the pictures), `lights.js` (up to 32 point lights).
- Geometry and shadows: `geometry-pass.js`, `materials/` (one file per family of surfaces), `shadows.js`, `shade.js`. `furnish()` in the geometry pass uploads the [baked models](#baked-models).
- Open country: `country.js`, `country-sheet.js`, `country-maps.js` (the ground), `cover-map.js` (plants trodden down or blown flat by a rotor), `nursery.js` (grows the near shapes of the trees), `reservoir-pass.js` (lake and wave), `ridge-shade.js`, `block-frame.js`.
- Animals: `beasts.js`, `beast-shaders.js`. The bones come from `src/game/wildlife-pose.js`, the strokes of a coat from `src/game/wildlife-coats.js`. Birds and farm animals are parts in the batches, see [Living things](#living-things).
- Airport and blast: `airfield-lights.js`, `nuke*.js`.
- People: `src/game/crowd-bones.js` turns the joints of the pose code into seventeen bones per person, one row of a float texture that `people.js` uploads once per picture (the last picture's rows stay in a second one). `people-file.js` unpacks the meshes of `src/assets/people.*`, `people-shaders.js` bends them. `materials/people.js` puts cloth, gear and blood together, `people-skin.js` has skin and eyes, `people-hair.js` hair and its cards, `people-cloth.js` what cloth and gear are made of. `src/game/crowd-figure.js` gives the nearest people, at most 14 within 4, 6 or 9 m (Low, Medium, High), a close-up of 20,000 triangles in the geometry pass, shadows take the three old levels. While one mesh takes over from the other both are drawn, and the noise of `ign` gives every pixel to one of them. Without those files, and in the canvas renderer, people are drawn from parts.
- Light: `lighting.js`, `environment*.js` (sky and sun), `city-light*.js` (streets and bounced light), `occlusion.js`, `reflections.js`, `screen-space.js`, `block-map.js`.
- Ground and air: `ground-pass.js` (light pools on the street), `volume*.js` (haze), `dust*.js` (dust volume), `particles*.js` (fire, smoke, sparks, shards), `turbulence.js`.
- Weather: `src/game/weather*.js` says how much it rains and blows, `rain*.js` draws it, `rain-wet.js` makes rings, film and trickles on the surfaces. Nothing of it runs in dry weather, apart from one draw of every shader in the first picture.
- Post: `post.js`, `post-temporal.js`, `post-bloom.js`, `post-exposure.js`, `post-tone.js`, `post-finish.js`.
- Vision mask: `visor.js` (how far it is on, and what it leaves of dust, smoke and haze; every air pass asks it), `post-mask.js` (heat picture and rim), `src/game/mask.js` (state and the list of warm vehicles). Whatever has kind `SKIN` glows like a person. Skin, cloth and hair are told apart by the `f0` that `materials/people.js` gives them.

## Baked models

Things near the player have a second, richer model. The code that makes these models is in `tools/models/` and is not
part of the game. The game loads the result, `src/assets/models/<set>.bin`.

**Choice.** An object is a list of parts `{p,s,q,shape,mat,color,param}`, and `shape` names a mesh in a unit box. A shape
can have a twin whose name ends in `+`. `src/game/close-ups.js` holds the pairs. `scene.closeTo(d2,radius)` in
`render-scene.js` says whether a thing is within 10, 16 or 24 m of its hull (Low, Medium, High). If so,
`batch.close.parts(...)` and `batch.close.place(...)` draw the twins, and a shape without one stays as it is. The twin
may reach beyond the box of its part (`range`), or be empty when another twin already contains that piece.

**What stays the same.** Part lists, hulls, masses and damage do not know about close-ups. Dents bend a corner by its
place in the box of the part, so a twin has to keep that box.

**Shadows.** A thing with close-ups also casts the shadow of its close-ups. The plain hull around it would shade the parts
that lie further in. `solidParts()` in `close-ups.js` leaves out glass, lamps and small parts.

**Loading.** `art.js` loads all files of `modelSets`. Three workers unpack them beside the page. Without workers the page does it. A set without a file is skipped, and its things keep their plain
shapes. A damaged file is skipped as well, with a warning in the console. A baked shape without `+` replaces the plain shape of that name. A name that nobody knows is drawn as a box. The
canvas renderer loads no baked models.

**Corners.** One corner is 16 bytes: position (three 16-bit numbers), finish, occlusion, normal (10-10-10-2) and texture
coordinate (two half floats). Indices have 32 bits. `src/game/model-file.js` describes the file and unpacks it.

**Finishes.** Every corner names a finish, so one mesh can hold paint, rubber, chrome and glass. The numbers are in
`src/game/finishes.js`, their look is in `materials/finishes.js`. `OWN` (0) runs the material of the part. The numbers are
written into the files: add new ones at the end and never renumber. Lamps that switch stay separate parts with `MAT.GLOW`,
lettering stays a part with `MAT.SIGN`. A part with the coverage `CHARRED` is drawn as soot, whatever finishes its mesh names.

**Occlusion.** `tools/models/occlusion.mjs` measures with rays how much of its surroundings each corner sees.

**A new model.** `tools/models/<set>.mjs` exports a generator:

```js
import {FINISH as F} from '../../src/game/finishes.js'
import {block} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'                 // bolts, handles, lamps, hoses, grilles
export default function*(){
  yield {name:'crate+',                          // '+' = the twin of a shape that exists
    box:{p:[0,.5,0],s:[1,1,1]},                  // the box of the part in metres. A twin needs the box of the plain shape
    parts:[[F.WOOD,block([0,.5,0],[1,1,1],.02)], // [finish, mesh in metres], any number
      ...kit.bolt({at:[.4,.9,.5],r:.012})],
    shade:{reach:.6,strength:1},                 // how far the occlusion looks, in metres. false = none
    edge:.25,                                    // optional: split longer edges first
    open:false}                                  // true = seen from both sides, for leaves
}
```

`node tools/models/bake.mjs <set>` writes the file and prints the triangles of each model. A new set also needs its name in
`modelSets`. A new shape that a part list uses needs a version without `+` as well.
All sets share one list of names. `test/models-file.test.js` refuses a name that two sets use, and a baked shape that replaces a
plain one unless it is listed there.
`SHAPE=crate+ node tools/gpu/run.mjs model --only=model-front,model-near` shows one model by itself.
The processor sets the frame rate, not the graphics card. Put detail into one richer mesh, not into more parts per picture.

**Sets.** The names in `modelSets`:

| Subject | Sets |
|---|---|
| Cars | `cars` (bodies), `face` (lamps, grilles), `cabin` (inside), `wheels` |
| Lorries | `trucks`, `tanker` |
| Rescue | `rescue` (fire engine), `ambulance` |
| Army | `tank`, `apc`, `heli`, `jet`, `weapons`, `boss` (Goliath) |
| Ships and boats | `ships`, `ferry`, `boats`, `landing` |
| Elevated railway | `rail`, `stations` |
| Plants | `trees`, `green`, `conifers` (trees of the mountain forest), `undergrowth` (grass, crops, reed, stones, bales) |
| Animals | `animals` (wild), `livestock` (farm animals and pets), `birds`, `sealife` (dolphins, fish, water birds) |
| Aircraft and fire fighting | `airliners`, `ramp` (vehicles and bridges at the stands), `wildfire` (flying boat and water bucket) |
| Towers | `masonry`, `curtain`, `shops`, `lobby`, `escapes`, `roofs` |
| Rooms | `rooms`, `furniture` |
| Districts | `west` (Fort Calder), `docks`, `industry` (Cinder Point), `power` (Dynamo Flats), `east` (Lantern Quarter), `pier`, `airport`, `terminal`, `hills` (Fernhill), `hospital` (Northbank), `petrol`, `concourse` and `cargo` (Breakwater International), `meridian`, `meridian-halls`, `reactor` (Dynamo Flats), `highmoor`, `pinewood`, `goldfield`, `quarry`, `cableway`, `reservoir` (Stillwater Dam) |

The trees of the city have no file: `src/game/flora-grow.js` grows them when the game starts, and `flora-mesh.js` packs them in the same format.
For the forest the middle and far shapes are in `conifers`. The near ones would be two megabytes, so `nursery.js` grows them
while one plays, .8 ms per picture. Until one is ready its name shows the middle shape.

`airfield` is in the list and has no file, which is allowed.

**Fronts of towers.** `src/game/close-facades.js` splits a tower within 18, 30 or 45 m (Low, Medium, High) in two. The
storeys around the eye are packed again as the player moves, at most one tower per picture. In them each bay of 5.2 x 4 m
that is near and faces the player gets a close-up from the maker of its kind of front, registered with `closeBay()` in
`close-bays.js`. `closeMount()` adds or changes pieces on such a bay, `closeCrown()` those on a roof. What can be hit and
broken stays the tile of the storey. The shader knows such a bay by a mark, and leaves out the trims that it draws on flat fronts.

**Steel structures.** Cranes, tanks, tracks and wheels are made of members. `src/game/steelwork-view.js` picks the close-ups for
each member by the distance to its own box. A piece that is cut goes back to a plain box (`raw` in `steelwork-model.js`).

**Rooms.** `src/game/room-close.js` packs an open storey again when the eye has moved 1.5 m. Close-ups show within 5, 8 or 12 m in
the room where the player stands, and within 5.5 m through doors and stairwells. Besides the twin
of its shape, a part can name a richer model for its place (`rich`), the model that already contains it (`within`) and the pieces
it consists of (`pieces`), or say that it is too small to be seen from further away (`fine`).

**Lawns and beds.** `src/game/meadow.js` lays blades of grass on every lawn within 10, 16 or 23 m, in cells of 4 m and three sizes of
tiles. Hedges, shrubs, flower beds and vegetables are packed in the same cells. `src/game/greens.js` holds what the models, the lawns and `materials/greens.js` have to agree on.

## The open country

`tools/terrain/` shapes the mountains once, on the developer's machine: `plan.mjs` says where peaks, crests, water and roads lie, `erosion.mjs` lets water cut valleys and rock slide, `finish.mjs` keeps every terrace, road, field and shore at its height and names the biomes. `node tools/terrain/bake.mjs --look=<folder>` writes `src/game/terrain-data.js` (the ground, every 5 m) and `terrain-far-data.js` (the land to the horizon, every 40 m), and a picture of each. Two tools follow it, each run once and in this order. `node tools/terrain/slopes.mjs` lays the hill back behind the field below the dam. `node tools/terrain/trails.mjs` gives the streams a level bed and lets footpaths find their own way over the new ground.

`terrain.js` hands the same heights to the solver, to everybody who asks `heightAt()` and to `country.js`, which keeps them as textures. One patch of 16 by 16 squares is drawn many times. The vertex stage reads the heights, and every second point of a fine patch sinks onto the coarse surface before the patch is replaced by a coarse one, so neither gaps nor jumps appear. The land behind dives under the edge of the ground.

A map that is drawn once holds slope, openness to the sky and curvature (`factsFragment`). A second one (`ridgeFragment`), drawn anew when the sun moves, says how high the shadow of the mountains reaches on the land behind. Everything closer, with trees, houses and people, gets that shadow from `ridge-shade.js`. `country-ground.js` holds one function per kind of ground. Fields take their plots from `country-cover-field.js`, so the ground goes on in the colour of the plants where these end. The fire tells `country.js` through `arena.wildfire.cells` and `revision` what has burnt.

Footpaths and streams are narrower than the grid. Their lines are in `terrain-trails.js`. `country-maps.js` writes into two textures how close the next one is and on which side of it a place lies, and the material works out the distance in metres from both. `tools/terrain/streams.mjs` finds the streams: it lets the rain of a year run down the grid.

**What grows on it.** Three rings of square tiles lie around the eye, at most 11, 30 and 74 m out on High (`RINGS` in `src/game/country-cover-kinds.js`). Crops go
on to almost three times that distance, in squares of 10 m (`country-cover-fields.js`). One tile is one mesh with some hundred plants. Its rotation is no rotation, but holds the heights of its four corners, so the tile follows
the slope while the plants stand upright. Its color says how much grows. Single things such as ferns, boulders and logs use the
same material (`COVER`, 45) with a `param` from 64 on and a real rotation.

**Forest.** A tree stands in one of four lists, from the near shape to a few faces far away, and a list is one call however many trees it has
(`src/game/forest-view.js`, `forest-rows.js`). Only rows that change are sent to the card. A tree is one part with the material `TREE` (9) and the `param` 8 + kind + 8 * state. With a smaller `param` the number 9 means a leaf of
the city, whose shader would throw the trunk away. `ofTheForest()` tells the two apart.

**Dug ground.** A crater in a slope is a surface of its own (`materials/dug-hill.js`). Its `uv` holds the share of damage and 100 plus
the meters below the slope, which decides between topsoil, loam and rock.

## Living things

- **Wild animals** are smooth bodies with 29 bones (`src/game/wildlife-kinds.js`), one instanced draw per kind and level. The mesh
  `animal-<name>+` is for near ones, `animal-<name>` and `animal-<name>-far` for the others.
- **Farm animals and pets** consist of parts that move (`src/game/livestock-rig.js`). From afar one baked mesh per step stands for the whole
  animal. A `param` from 900 on names the row of its coat in `materials/coats.js`, and 50 more turns the hair along the leg.
- **Birds** are one instance each. The vertex stage of `materials/plumage.js` beats the wings and lets them walk and peck.
- **Animals of the water** (`materials/sealife.js`, material `HIDE`, 61, from `src/game/sealife-models.js`) are one baked mesh each. The
  vertex stage bends it along the spine. The pose is one whole number in the opacity of the row, see `poseCode()`.
- The finishes for hides, feathers, bark, rock, straw, snow and charcoal are `FUR` (58) to `GLOW` (72) in `src/game/finishes.js`, drawn in
  `materials/finishes-nature.js`. `PANE`, `FRAME` and `OPENING` (55 to 57) belong to the facades.

## Module shape

```js
export class Something {
  constructor(ctx)                 // RenderContext: gl, images, program(), screen(), target(), quad(), mark(), white, black
  resize(width, height, quality)   // called every frame, must return quickly when nothing changed. quality 0, 1, 2
  render(frame, g, ...inputs)      // g: {width, height, albedo, normal, emit, depth} full-size textures
  release()                        // per-run resources only
}
```

A module that remembers anything of a city has to let go of it in `release()`, and `releaseRun()` in `renderer.js` has to
call that. Otherwise the finished city stays in memory (`test/soak-renderer.test.js` finds it).

Some modules take only the size in `resize`, and `shadows.js` takes only the quality. `frame` (`frame.js`) has the
same names as the `Frame` uniform block, plus `dt`, `arena`, `view`, `quality`. Call `ctx.mark('name')` at the start
of each pass so the GPU lab can time it. Leave GL state as you found it: depth test on, depth writes on, blending
off, back-face culling on. Texture units are no part of this. A program that lets others draw in between notes its
textures with `fresh()` and binds them anew with `again()` (`gl.js`), as the geometry pass does around the land.

Passes 9 to 11 draw into the lit image alone. Scene depth is a texture they may read, never an attachment: WebGL
refuses a draw that does both. A shader may use sixteen textures, the most WebGL 2 guarantees. The tests in
`test/render-renderer.test.js` run every pass at every quality and look and check that each frame gives back the
state it found. `test/render-glsl.test.js` checks that every program links within the texture limit.

## Loading

`Renderer.open` hands every shader to the browser first, then come models, pictures and targets (`model`, `furnish`, `settle`).
Make programs in the constructor, or in `*shadersFor(quality)` when they differ between qualities, never while drawing.
Ask the driver nothing there. Firefox answers in the order of the calls, so `getParameter`, `checkFramebufferStatus` or a
link status waits for the whole list of shaders. `limits(gl)` holds the limits, `ctx.verify()` checks all framebuffers at the end.
Long loops need a length that comes from `gl_FragCoord`: drivers unroll fixed and uniform ones. The dust noise once took half
a minute to compile for that reason. `node tools/shell/load.mjs <file>` shows where the time of a start goes.

## Shader code

Import strings from `glsl.js`: `frameBlock`, `lightBlock`, `mathGLSL`, `brdfGLSL`, `surfaceGLSL`, `readGLSL`.
`#version` and precision lines are added by `Program`. Units: metres, linear radiance, sunlit white wall about 4.
Sun light on a surface is `albedo * sunColor * NdotL`. `ign(gl_FragCoord.xy, frameIndex)` is the noise that the
temporal filter removes.

Chunks that other modules export for the lighting, volume and particle shaders:

- `shadows.js` `shadowGLSL`: `float sunlight(vec3 p, vec3 n, float noise)` soft filtered, `float sunlightFast(vec3 p)` one tap. JS: `shadows.bind(program)`.
- `environment.js` `environmentGLSL`: `skyRadiance(d)`, `envSpecular(d, rough)`, `skyIrradiance(n)`, `sunDisc(d, sun, sunColor)`. JS: `environment.bind(program)`.
- `city-light.js` `cityLightGLSL`: `vec3 cityIrradiance(vec3 p, vec3 n)` replaces `skyIrradiance` inside the streets (sky visibility plus bounced sun), `vec4 cityReflection(vec3 p, vec3 d, float rough)` rgb = radiance of the building hit, a = 1 on a hit. JS: `cityLight.bind(program)`.
- `volume.js` `hazeGLSL`: `vec3 throughAir(vec3 radiance, vec3 from, vec3 to)` analytic aerial perspective.

## Night and storm

`src/game/looks.js` gives every look a share of `night` and of `storm`. Both are in the frame block as `hour`
(x night, y storm, z lightning of this moment from `arena.weather.flash`, w share of the city with power). By day, at
sunset and after rain `hour` is zero, and everything below is multiplied by it, so those looks do not change. On the way
from one look to the next it lies between the two, see [Changes of light](#changes-of-light). Lamps come on one after the
other between .06 and .56 of `hour.x`, see `lampOn`.

- `environment-night.js` paints the two skies on the graphics card into the same map that holds the photographs. Their
  harmonics and averages are read back with the lab group `skylight` in `tools/gpu/night.mjs`. After a change of the
  painting run it for both looks and copy the numbers. Stars and the disc of the moon are drawn over it in full detail.
- The scale of the night: moonlight .05, pavement under a lamp .4, exposure 2 (daylight 4 and .42).
- `power-bits.js`: which blocks have power, one bit each in the frame block, from `arena.power.cells`. `mains(xz)` in a shader.
- `lamp-field.js`: all lamps in a table of cells of 28 m, twelve lamps each. Every pixel looks up its cell, nothing is
  sorted or culled on the processor. A few lamps per picture are checked for being knocked over, all of them after a power cut.
- `lamp-glow.js`: the point and halo of every lamp and the red warning lights, one draw call without vertex buffers.
- `light-beams.js`: beams are lights with a direction, behind the bulbs in the `Lights` block (`lightCount.zw`). Game code
  adds one with `fx.lit.beam(place, way, strength, colour, cosine, reach, glare)`. The haze pass draws the cone.
  `src/game/searchlights.js` and `effects-night.js` use it for helicopters, vehicles and the craft of the player.
- Lit windows: `materials/facade-rooms.js` (rooms), `skyline.js` (far away), `facade-street.js` (shops). The light between
  the buildings knows about them (`cityWindows`, `cityShops`) and is traced again around a block that loses its power.

## Changes of light

A look that somebody chooses is there at once (`cut()` in `renderer.js`). A change that comes by itself during a run takes
45 seconds and has no cut. `between()` in `src/game/daytime.js` mixes two looks, and `view.light` carries the result: the numbers
of this moment, `from`, `to`, `share` from 0 to 1, and `sunny`, how much of the sun gets through. `lightOf(view)` in
`src/game/looks.js` gives it, or the look itself while nothing changes.

- **The sun** does not wander. The first one fades as if behind a cloud, the other one takes its place while no ray gets
  through (`HIDDEN` in `daytime.js`), and then it comes out. `setLook()` hands the new direction to `shadows.js` and
  `ridge-shade.js` at that moment only. So the large shadow map is drawn once, and nobody sees the shadows jump. Each map
  gets a picture of its own.
- **The sky** (`environment.js`, `environment-filter.js`). All photographs go to the graphics card while the game loads, and the
  three maps are there from the start: the sky on show, the next one and the mixture. The next sky is made beside the one on
  show, one piece with each picture. Then the two are mixed level by level, the large level in two pictures and the others in a
  third. The harmonics for diffuse light and the averages are mixed with the same weights. The night is fifteen times darker
  than the evening, so `partsOf()` moves the brightness in steps that look even to the eye. `glareOf()` hides the sun in
  either picture together with its light, so nobody sees two of them, or one among the stars.
- **The light in the streets** (`slide()` in `city-light.js`) follows all the way. All blocks take turns until the end, the near
  ones more often (`OFTEN` in `city-light-schedule.js`), and a picture never takes on more of them than after a collapse. The
  shade of a sun in a new place is made in 16 bands (`BANDS`).
- **Lamps** come on one after the other while it gets dark (`lampOn()` in `lamp-field.js`).
- Exposure, color grade and haze lie between those of the two looks (`meterFor()`, `gradeFor()`, `hazeLayers()`).

Whatever depends on the look reads it from `hour` in a shader, from `frame.look` in a pass and from `lightOf(view)` in the game
code, never from the id. `lighting(view.look)` jumps in the middle of a change.

## The great explosion

`nuke.js` draws the blast of the reactor between `glow` and `particles`. It reads `fx.nuke` from
`src/game/effects-reactor.js`, which is null while the station runs: no program, no image, no work. With the alarm it
compiles one shader per picture, fills the map of the ground (`nuke-ground.js`, ten metres to a point) and tries each
shader once in two pixels, so the blast itself compiles nothing.

- `src/game/effects-reactor-plan.js`: every size, heat and light as a function of the seconds since the blast. Any moment
  can be drawn without the moments before. Change the look of a phase here first.
- `nuke-shape.js`: the cloud as a density in space (head, stem, foot, front). `nuke-march.js` marches it at half size and
  blends it over time, carried along with the cloud. `nuke-light.js` lights the finished picture: shadows from the fire,
  water, shock wave, shade and brown air, then the cloud on top. `nuke-ash.js`, `nuke-beam.js`: ash, and the blue shaft before.
- `nuke-wind.js`: one uniform that bends trees of the city and of the forest while the front passes them.
- `nuke.behind(g)` gives the particle pass a depth in which the dense cloud is a surface, so fires behind it stay hidden.
- Pictures: `cloud`, `cloudFilm`, `cloudLooks`, `cloudClose`, `cloudBefore`, `cloudAsh` in `tools/gpu/cloud.mjs`, without the
  simulation, and `cloudReal` with it. `jump(fx,p,seconds)` holds one moment.

## Materials

Each file in `materials/` exports GLSL with functions `void nameSurface(inout Surface s)`. They describe the surface,
they never compute light. No shadow, no sky reflection, no sun highlight, no fog, no tone curve: those come from the
lighting pass. Available in every material function:

| Name | Meaning |
|---|---|
| `w` | world position |
| `n`, `N`, `V` | interpolated normal, unit geometric normal facing the viewer, unit vector to the eye |
| `local`, `face`, `uv` | position in metres and normal in object space, mesh or window uv |
| `tint`, `base` | authored colour (sRGB) with its special alpha codes, the same colour in linear light |
| `id`, `seed` | material id (`MAT` in src/game/common.js), packed per-part data |
| `paneAxis` | facade x axis in world space |
| `size`, `spin` | dimensions of the part in metres and its rotation quaternion, constant over the part |
| `torn` | true for broken concrete, whose `plane` sticks to the part |
| `plane` | planar coordinates in metres along the dominant axis |
| `dist` | distance to the eye |
| `finishId` | finish of this corner of a baked model, 0 = the material of the part |
| `cavity` | baked occlusion of the corner, 1 = open. `s.ao` is multiplied by it after the material |
| Frame block | `eye time sun climate quality ...` |

Helpers in `materials/common.js`: `noise2(p)`, `noise21(p)`, `lineAA(x, half, aa)`, `bump(s, slope, tangent, bitangent)`,
`pbr(s, LAYER, metresUV, tangent, bitangent, strength)` which multiplies the photographed colour variation into `s.albedo`,
sets `s.rough` and bends `s.normal`, and `photo(LAYER, uv)` for the raw linear colour. Layers come from `PBR_LAYERS` in
the same file, in the order of `public/art/pbr/manifest.json`: `ASPHALT ASPHALT_PATCHED CONCRETE CONCRETE_ROUGH SIDEWALK BRICK
LIMESTONE METAL_PANEL ROOFING GRASS SOIL RUBBLE BARK PLANKS RUST PLASTER BRICK_OLD STUCCO SANDSTONE GRANITE CORRUGATED SHINGLES
CLAY_TILES GRAVEL FABRIC LEATHER BARK_PLANE LITTER TWIGS`. `TWIGS` is no tile but the sheet of twigs of the forest (`src/game/forest-atlas.js`). `pieceTile[LAYER]` is the width of a layer in metres, so `metres/pieceTile[LAYER]`
is a `uv` at true size. In `pbr` the top of a picture is +v: corrugation, roof tiles and bark run along v, courses along u.
`photo` and the bare samplers hold the rows from the top, so there +v is down.

**Numbers of a part.** Many surfaces share one material id and are told apart by the `param` of the part (`seed` in a shader).
A moving part of concrete adds 1024 to its number. These are taken, so look here before you choose a new one:

| Material | `param` | Surface |
|---|---|---|
| `PAVING` | 2, 3 | sawn slabs and small setts of Meridian (`plaza.js`) |
| `CONCRETE` | 280 | fresh rock, on which nothing grows (`finishes-nature.js`) |
| `CONCRETE` | 290 to 292, 296, 300 to 399 | cast stacks, gravel, cooling towers (`plant.js`) |
| `CONCRETE` | 297, 299 | floor and haul road of the quarry (`quarry.js`) |
| `CONCRETE` | 298, and from 400 to 511 | fuel pool, coats and broken walls of the reactors (`reactor.js`) |
| `CONCRETE` | from 600 on | blocks of Stillwater Dam (`dam.js`) |
| `PLAIN` (0) | 900 to 999 | row of a coat (`coats.js`) |

Old pictures stay available as samplers: `turbulence` (four octave-shifted noise fields), `labels`, `leaves`
(the tree atlas), `interiors`, `stores`, `glassMap`, `officeView`, `historyMap`, `excavationMap`.

Albedo guide (linear): asphalt .04-.08, concrete .25-.4, limestone .35-.5, red brick .1-.2, fresh paint .5-.8, soot .02.
