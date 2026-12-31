# Renderer (0.8)

Deferred, linear HDR, WebGL 2. `gl.js` holds the WebGL helpers, `glsl.js` the shared shader code.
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
| 3a | People as smooth bodies, one instanced draw per model and level of detail | `people.js`, `people-shaders.js`, `people-model.js` | same buffers. Their `gEmit` holds how many pixels the body moved since the last picture, for pass 12 |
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
| 11 | Particles, fire, tracers, glass shards | `particles.js` | blended into the lit image |
| 11a | Channel of a lightning bolt while it glows | `rain-bolt.js` | blended into the lit image. Its light on city, clouds and haze is part of passes 8 and 10 |
| 11b | Drops, splashes, spray and far rain, only while it rains | `rain.js`, `rain-shaders.js`, `rain-spray.js` | an `rgba16f` layer that the last step of pass 12 lays over the filtered picture, because the filter would wash the drops out |
| 12 | Temporal filter, exposure, bloom, tone map, finish | `post.js` and `post-*.js` | canvas |

## Files

- Core: `renderer.js` (the `Renderer` class), `frame.js` (per-frame uniform block), `gl.js` (`RenderContext`, `Program`, `Target`), `glsl.js` (shared shader chunks), `modules.js` (the one list of implementations), `textures.js` (GPU copies of the pictures and PBR arrays), `art.js` (loads the pictures), `lights.js` (up to 32 point lights).
- Geometry and shadows: `geometry-pass.js`, `materials/` (one file per family of surfaces), `shadows.js`, `shade.js`.
- People: `src/game/crowd-bones.js` turns the joints of the pose code into seventeen bones per person, one row of a float texture that `people.js` uploads once per picture (the last picture's rows stay in a second one). `people-shaders.js` bends the meshes of `src/assets/people.*`, `materials/people.js` paints skin, hair, cloth and blood. Without those files, and in the canvas renderer, people are drawn from parts.
- Light: `lighting.js`, `environment*.js` (sky and sun), `city-light*.js` (streets and bounced light), `occlusion.js`, `reflections.js`, `screen-space.js`, `block-map.js`.
- Ground and air: `ground-pass.js` (light pools on the street), `volume*.js` (haze), `dust*.js` (dust volume), `particles*.js` (fire, smoke, sparks, shards), `turbulence.js`.
- Weather: `src/game/weather*.js` says how much it rains and blows, `rain*.js` draws it, `rain-wet.js` makes rings, film and trickles on the surfaces. Nothing of it runs in dry weather, apart from one draw of every shader in the first picture.
- Post: `post.js`, `post-temporal.js`, `post-bloom.js`, `post-exposure.js`, `post-tone.js`, `post-finish.js`.
- Vision mask: `visor.js` (how far it is on, and what it leaves of dust, smoke and haze; every air pass asks it), `post-mask.js` (heat picture and rim), `src/game/mask.js` (state and the list of warm vehicles). Whatever has kind `SKIN` glows like a person. Skin, cloth and hair are told apart by the `f0` that `materials/people.js` gives them.

## Module shape

```js
export class Something {
  constructor(ctx)                 // RenderContext: gl, images, program(), screen(), target(), quad(), mark(), white, black
  resize(width, height, quality)   // called every frame, must return quickly when nothing changed. quality 0, 1, 2
  render(frame, g, ...inputs)      // g: {width, height, albedo, normal, emit, depth} full-size textures
  release()                        // per-run resources only
}
```

Some modules take only the size in `resize`, and `shadows.js` takes only the quality. `frame` (`frame.js`) has the
same names as the `Frame` uniform block, plus `dt`, `arena`, `view`, `quality`. Call `ctx.mark('name')` at the start
of each pass so the GPU lab can time it. Leave GL state as you found it: depth test on, depth writes on, blending
off, back-face culling on.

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
sunset and after rain `hour` is zero, and everything below is multiplied by it, so those looks do not change.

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
| Frame block | `eye time sun climate quality ...` |

Helpers in `materials/common.js`: `noise2(p)`, `noise21(p)`, `lineAA(x, half, aa)`, `bump(s, slope, tangent, bitangent)`,
`pbr(s, LAYER, metresUV, tangent, bitangent, strength)` which multiplies the photographed colour variation into `s.albedo`,
sets `s.rough` and bends `s.normal`, and `photo(LAYER, uv)` for the raw linear colour. Layers come from `PBR_LAYERS` in
the same file, in the order of `public/art/pbr/manifest.json`: `ASPHALT ASPHALT_PATCHED CONCRETE CONCRETE_ROUGH SIDEWALK BRICK
LIMESTONE METAL_PANEL ROOFING GRASS SOIL RUBBLE BARK PLANKS RUST PLASTER`.

Old pictures stay available as samplers: `turbulence` (four octave-shifted noise fields), `labels`, `leaves`
(the tree atlas), `interiors`, `stores`, `glassMap`, `officeView`, `historyMap`, `excavationMap`.

Albedo guide (linear): asphalt .04-.08, concrete .25-.4, limestone .35-.5, red brick .1-.2, fresh paint .5-.8, soot .02.
