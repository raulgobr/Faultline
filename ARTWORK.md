# Faultline artwork

I used the built-in imagegen tool to make the images below, except `canopy.webp`, which is composed from CC0 leaf scans. The game stores the results as WebP files. The buildings, launcher, vehicles and motion come from the game code. Since 0.13.0 that includes [baked models](#models-in-v013), since 0.14.0 the [mountains, forests and animals](#models-and-land-in-v014) as well.

Since 0.8.0 the WebGL 2 renderer no longer uses the generated pictures for roads, brickwork, concrete or the sky. It uses the photographs described below instead. The simple CPU renderer, used when WebGL 2 is missing, still uses the generated pictures.

| File | Menu | WebGL 2 renderer | Simple renderer |
| --- | --- | --- | --- |
| `breakwater.webp` | Menu cover | Not used | Not used |
| `harbor.webp` | Not used | Loaded, not sampled | Sky |
| `glass.webp` | Not used | Window and facade map | Window and facade map |
| `interiors.webp` | Not used | Room interiors | Room interiors |
| `stores.webp` | Not used | Shop fronts | Shop fronts |
| `canopy.webp` | Not used | Tree crowns | Tree crowns |
| `asphalt.webp` | Not used | Not used (PBR asphalt instead) | Roads and craters |
| `concrete.webp` | Not used | Not used (PBR concrete instead) | Pavements, wood and stone |
| `brick.webp` | Not used | Not used (PBR brick instead) | Masonry |
| `smoke.webp` | Not used | Not used (smoke is drawn as lit volumes) | Smoke and dust sprites |

`harbor.webp` is loaded by the WebGL 2 build too, so it is in the portable file either way. Its prompt below is kept for the simple renderer.

## Final prompts

### `public/art/breakwater.webp`

Use case: photorealistic-natural, blockbuster action game cover art background plate. Create a full-bleed widescreen 16:9 horizontal image at 2560x1440. A breathtaking extremely photorealistic cinematic aerial action photograph of a fictional dense modern North American waterfront metropolis at the instant a massive glass-and-steel corporate skyscraper is being torn in two by an invisible force. No writing or graphics at all. COMPOSITION MATTERS: the action is on the RIGHT of the image. From a high drone at mid-tower level looking slightly DOWN a street canyon out to a sunlit bay, a gorgeous expanse of densely layered towers with tiny roads, elevated roadways and a bridge leading out to blue water, mountains in the golden hazy distance. At about 71 percent of the frame across, one huge hero skyscraper, entire upper third visibly snapped and tipping dramatically to the right, skewed and toppling, realistic exposed floor plates, glass fragments and dark flying concrete slabs silhouetted around the break against luminous clouds. Sharp detail, huge scale. Localized brilliant vivid orange fire and sparks erupt from the shattered floors, some dark billowing charcoal smoke blowing to the left, immense rolling grey dust and rubble crashing down onto the streets in the lower right. Several closer individual shards of debris suspended in the air as if caught with a high speed camera. Surrounding high-rises mostly intact. The collapsing tower is very large, close to us and very dramatic. Keep the entire LEFT third darker, atmospheric and visually calm, filled edge to edge by very shadowy cool blue-grey neighboring skyscraper facades and soft smoky haze in deep shade, for a game logo to be added later. It is still a continuous cityscape. The warm low late afternoon sun out of frame at the upper right rakes across the city, glints on windows, cinematic shafts of light in the hazy warm air, creamy soft sunlit pale golden clouds and desaturated blue sky behind the collapsing building. Gorgeous moody color grading of steel blue blacks against warm sandstone light and strong orange accents. Epic feature film VFX, tactile believable surfaces, an authentic anamorphic film still, natural photographic realism, dynamic but architecturally accurate, premium polished art direction. No humans, no weapons, no HUD, no black bars or borders, no logos, absolutely no text, no illustration or painted look, no sci-fi beams or surreal shapes.

### `public/art/harbor.webp`

Use case: photorealistic-natural, background environment texture for a 3D world. Make a very WIDE 2:1 landscape 360 degree equirectangular panoramic photograph in 3072 x 1536. Straight perfectly horizontal level horizon along the exact vertical center. A serene late afternoon over a bay. Entire upper half is a vivid, believable sky with beautiful scattered cumulus clouds, soft silvery warm peach sunlit edges, pretty deeper steel blue at zenith, pale at horizon. The low warm sun is at 60% from left, about 11 degrees above the horizon, partially veiled by glowing clouds. Volumetric light, very natural, not too orange. The horizon is a very distant chain of low, dark blue-green misty mountains and a very distant dense thin band of tiny modern waterfront metropolis city buildings at the base spread out over the left and right sides of the frame. Middle has some gaps between mountains. Mountains only rise to 6 percent above horizon, buildings tiny, barely two percent. The lower half is all uninterrupted open, blue ocean water with small waves reflecting sky highlights. Shot from over water, high viewpoint, no land or buildings anywhere in foreground. Cinematic warm golden late afternoon light, cool blue shadow tones, ultra realistic detailed photographic quality, professional full dynamic range HDRi sky texture. Must wrap horizontally so left and right edges connect. NOT a planet view. NO nearby objects, no people, no ships, no rock or shore or plants in foreground, no overlay, no flare, no border, no text.

### `public/art/asphalt.webp`

Use case: image texture for a photorealistic video game. Square image 1536 by 1536 pixels. A single seamless perfectly tileable PBR albedo photograph of dark graphite grey asphalt pavement of a slightly worn urban road. True orthographic top down view of an area around 6m by 6m in size. Small irregular aggregate gravel texture visible, old slightly worn patches, very faint darker abstract water stains, subtle imperfections and some thin, faint branching hairline cracks, believable clean street, even neutral diffuse light and mid-low contrast, muted grey. Flat continuous edge to edge texture must tile seamlessly with itself horizontally and vertically. No focal point, no objects, no lines or markings or paint, no debris, no plants, no shadows, no highlights, no reflections or perspective, no vignette or gradient, absolutely no text or borders.

### `public/art/smoke.webp`

Use case: a grayscale VFX particle texture for a real time game engine. Clean square format. Single isolated puff of thick voluminous billowing explosion smoke floating at the center of the image, against an absolutely solid pure black background. Entire cloud fits cleanly within frame with 12 percent pitch black margin on all four sides. Chaotically rolling organically turbulent puffy roundish 3-dimensional ball of realistic medium gray dust and smoke, soft whispy edges disappearing into black, fine swirling billows and detail, like a freeze-frame photograph of a controlled powder burst. Dramatic light grey sunlit highlights from top right and dark grey shadows at lower left, rich gradients. Black and white. One round cloud only, no smoke column or tail, no fire, no sparks, no particles separate from main cloud, no ground, no text, no frame. Useful as an isolated smoke sprite on black.

### `public/art/glass.webp`

Ultra wide landscape 3:1 aspect photograph to use as an environment reflection texture. A continuous seamless panoramic photograph looking directly across an incredibly detailed dense downtown of modern glass and steel and cream concrete high rise office towers and penthouse apartment buildings in a North American city. Looking straight horizontally from the 14th floor. Some close towers to the left are cropped by the top of the frame, others stand a little further away, a variation of heights. Streets deep down in the shadows in gaps between high rises. In the center the horizon line is at the middle. Intense golden hour sunlight reflecting off the glass of some of the buildings on the right, dark and midtone desaturated steel blue glass in shadow, warm luminous pale cloudy sky. A little illumination inside some office windows. Neutral photographic style; razor sharp. Very detailed facade patterns and glass reflections. No borders, no text, no humans, no warping.

## City textures in v0.2

### `public/art/interiors.webp`

Photorealistic environment art texture. Wide landscape 3:2 large detailed rectangular 3 by 3 texture atlas. The image is divided EXACTLY into THREE rows of THREE photographs of high-end real modern downtown commercial office interiors. ALL NINE photographs EXACTLY MATCH in dimensions. Each one is a different room photographed looking dead straight through a missing wall from just outside, square-on, centered with level horizon. Every image extends from FLOOR to CEILING, no borders or separators or padding, perfect grid. High-end realistic cinematic photography. Dark moody neutral office colors, warm golden downlights and linear strip ceiling lights, some workstations with thin black keyboards and monitors, a conference table and chairs, hotel lounge, a few potted plants, shelving, etc. Several darkened rooms and some brightly lit warm offices, with lit ceilings and darker floors. Empty, unoccupied. No outdoor scenery or outdoor light coming through, no glass or reflection, no facade or window frames in the foreground. No people, no text, no writing, no logos, no visible gridlines, no repetitive pattern within each separate room. Full bleed, no perspective distortion.

### `public/art/stores.webp`

Game environment texture sheet, full-bleed landscape 3:2 large detailed rectangular atlas consisting of exactly three columns and three rows of images. NINE (3 by 3) glimpses into busy Manhattan retail shops and restaurant interiors as viewed from the sidewalk directly outside at dusk, each a professional realistic straight-on architectural photo with a level horizontal view. Each individual crop is perfectly rectangular landscape ratio 3:2 and extends floor to ceiling. No outside street or sky shown. All nine photographs exactly the same size, with no gaps, borders, or margins. Warm tungsten pendants, soft neon and illuminated shelves of varied products. First row a bookseller, bakery cafe, modern clothing store. Second row a brightly lit convenience store, a New York diner with red seating, a sophisticated coffee shop. Third row a minimalist boutique, the entrance to a warmly lit bar with high stools, a record store. Every room distinct, believable and very detailed. No visible exterior framing, no people, no readable text or writing, no brands or logos. An exact 3x3 regular grid of interiors.

### `public/art/brick.webp`

Photorealistic architectural 3D game texture. Square, perfectly orthographic texture albedo photo of a 3.6m by 3.6m uninterrupted section of gently weathered rusty red brown brick wall on an old New York City apartment building. Dense realistic small slightly varied dark, medium and light rusty red, ochre, brown and oxblood fired bricks, thin light gray aged mortar, correct running bond staggered rectangular pattern of horizontally laid bricks. Detailed rough porous surface and some soot. Flat even diffuse ambient illumination from the front. Seamlessly tileable and full bleed edge to edge, first row and final row of bricks align perfectly. No details outside of bricks and mortar. No posters, plants, objects, pipes, window openings, picture frames, writing or shadows or stains.

### `public/art/concrete.webp`

A perfectly square, high resolution seamless photographic texture of a single weathered mid gray concrete slab. Perfectly orthographic straight-on PBR albedo texture of a 3 meter section of poured concrete. Natural slightly warm grey cement tones with visible fine aggregate wear, irregular fine pitting, a few thin small cracks, subtle rain runoff stains and realistic details, irregularly aged patches, small concrete pores and subtle dirt. Main value 48% gray, good contrast. Unbroken surface, seamless edges in both directions. No seams, no obvious tiling patterns, no joints, no bolts, no nails, no lines, no highlighted edges, no cast shadows, no objects, no vignette. Neutral flat overcast lighting. No text. For an ultra realistic city video game.

### `public/art/canopy.webp`

Atlas of 24 twig sprites, 2048 x 3072 pixels, four columns by six rows. Each row holds one tree species: plane, honey locust, pin oak, ginkgo, ornamental pear and linden. `tools/art/canopy.py` composes it, and `src/game/flora-mesh.js` reads it.

Source: leaf scans LeafSet002, LeafSet010, LeafSet014, LeafSet024, LeafSet027 and LeafSet030 from [ambientCG](https://ambientcg.com), 2K-JPG. Licence: Creative Commons CC0 1.0 (public domain). The script draws the ginkgo leaves itself.

## Photographed skies in v0.8

The three light settings use real skies from [Poly Haven](https://polyhaven.com/license). All three are CC0 1.0, so they may be used and changed without a credit. The credit is given here anyway.

| File | Photograph | Author |
|---|---|---|
| `public/art/sky/day.webp` | [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | Greg Zaal, sky edit by Jarod Guest |
| `public/art/sky/gold.webp` | [Table Mountain 1 (Pure Sky)](https://polyhaven.com/a/table_mountain_1_puresky) | Greg Zaal, sky edit by Jarod Guest |
| `public/art/sky/rain.webp` | [Overcast Soil (Pure Sky)](https://polyhaven.com/a/overcast_soil_puresky) | Sergej Majboroda, sky edit by Jarod Guest |

Changes to each photograph:

- White balance moved towards the D65 white of a screen, with a city tint in the lowest degrees of the sky.
- Panorama turned so that the sun crosses the street grid at an angle. The evening sun keeps its old direction.
- Sun disc taken out and measured. The game draws the disc itself and lights the city with the measured colour. The rain photograph has no direct sun, so a tenth of its light was moved into a veiled sun by hand.
- Everything below the horizon replaced by grey-brown haze.
- Brightness scaled, with the measured ratio of sun to sky kept, so that a white wall facing the sun reaches a radiance of 4 in daylight, 2 in the evening and 0.9 after rain.

The files are not ordinary pictures. The upper half holds the sky in a brightness curve that covers its full range. The lower half holds what the upper half lost to compression, enlarged 16 times, which keeps clear blue free of bands. `public/art/sky/manifest.json` describes the format and lists sun direction, sun colour, sky light and source of each file.

To build them again from the originals (4K files from Poly Haven, checked against the published MD5):

```sh
python3 tools/art/build-sky.py <folder for the originals>
```

`node tools/sky/run.mjs` measures the result on the graphics card, with `--browser=firefox` in Firefox and with `--shots` as pictures of test spheres.

## PBR materials

`public/art/pbr/` holds twenty-nine surface materials for the deferred renderer. All but the last one come from [ambientCG](https://ambientcg.com) and [Poly Haven](https://polyhaven.com), not from the image generator. The last one, `needles`, is our own. The licence recorded in `manifest.json` for every one is [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), which asks for no credit. The table gives the sources anyway. The repository does not record when the licence pages were last checked.

Each material is a pair of seamless 1024-pixel WebP files:

- `<name>-color.webp` is the base colour in sRGB.
- `<name>-detail.webp` is linear data. Red and green hold the tangent normal X and Y in the OpenGL convention, so +Y points to the top of the image. Blue holds the roughness.

`manifest.json` lists the materials in layer order with the tile size in metres, the average linear colour, the average roughness and the source.

| Layer | Name | Source | Author | Licence | Tile edge |
| ---: | --- | --- | --- | --- | ---: |
| 0 | `asphalt` | [ambientCG Asphalt020S](https://ambientcg.com/a/Asphalt020S) | ambientCG | CC0-1.0 | 1.85 m |
| 1 | `asphaltPatched` | [ambientCG Asphalt021](https://ambientcg.com/a/Asphalt021) | ambientCG | CC0-1.0 | 1.85 m |
| 2 | `concrete` | [Poly Haven concrete_floor_worn_001](https://polyhaven.com/a/concrete_floor_worn_001) | Dimitrios Savva, Rico Cilliers | CC0-1.0 | 3 m |
| 3 | `concreteRough` | [ambientCG Concrete025](https://ambientcg.com/a/Concrete025) | ambientCG | CC0-1.0 | 0.8 m |
| 4 | `sidewalk` | [Poly Haven granular_concrete](https://polyhaven.com/a/granular_concrete) | Dario Barresi, Michael Jenkins | CC0-1.0 | 2.4 m |
| 5 | `brick` | [ambientCG Bricks101](https://ambientcg.com/a/Bricks101) | ambientCG | CC0-1.0 | 2 m |
| 6 | `limestone` | [Poly Haven plastered_wall](https://polyhaven.com/a/plastered_wall) | Amal Kumar | CC0-1.0 | 2 m |
| 7 | `metalPanel` | [ambientCG Metal041A](https://ambientcg.com/a/Metal041A) | ambientCG | CC0-1.0 | 2 m |
| 8 | `roofing` | [ambientCG Gravel035](https://ambientcg.com/a/Gravel035) | ambientCG | CC0-1.0 | 1.9 m |
| 9 | `grass` | [ambientCG Grass004](https://ambientcg.com/a/Grass004) | ambientCG | CC0-1.0 | 1.4 m |
| 10 | `soil` | [Poly Haven brown_mud_dry](https://polyhaven.com/a/brown_mud_dry) | Rob Tuytel | CC0-1.0 | 1.3 m |
| 11 | `rubble` | [Poly Haven concrete_debris](https://polyhaven.com/a/concrete_debris) | Amal Kumar | CC0-1.0 | 2 m |
| 12 | `bark` | [Poly Haven bark_willow_02](https://polyhaven.com/a/bark_willow_02) | Charlotte Baglioni | CC0-1.0 | 2.15 m |
| 13 | `woodPlanks` | [Poly Haven brown_planks_03](https://polyhaven.com/a/brown_planks_03) | Rob Tuytel | CC0-1.0 | 1 m |
| 14 | `rust` | [Poly Haven rust_coarse_01](https://polyhaven.com/a/rust_coarse_01) | Dimitrios Savva, Rico Cilliers | CC0-1.0 | 2.2 m |
| 15 | `plasterInterior` | [Poly Haven white_stucco](https://polyhaven.com/a/white_stucco) | Amal Kumar | CC0-1.0 | 2 m |

Each tile edge is the `metres` value in `manifest.json`. The manifest does not say which materials came from photographs and which were generated, so the table does not say either.

### Surfaces added in v0.13

The layers from 16 on came with 0.13.0. The linked pages name their authors.

| Layer | Name | Source | Licence | Tile edge |
| ---: | --- | --- | --- | ---: |
| 16 | `brickOld` | [Poly Haven medieval_red_brick](https://polyhaven.com/a/medieval_red_brick) | CC0-1.0 | 2 m |
| 17 | `stucco` | [ambientCG PaintedPlaster017](https://ambientcg.com/a/PaintedPlaster017) | CC0-1.0 | 2 m |
| 18 | `sandstone` | [Poly Haven sandstone_blocks_05](https://polyhaven.com/a/sandstone_blocks_05) | CC0-1.0 | 3 m |
| 19 | `granite` | [ambientCG Granite002B](https://ambientcg.com/a/Granite002B) | CC0-1.0 | 1 m |
| 20 | `corrugated` | [Poly Haven corrugated_iron_03](https://polyhaven.com/a/corrugated_iron_03) | CC0-1.0 | 2.6 m |
| 21 | `shingles` | [Poly Haven gravel_floor_03](https://polyhaven.com/a/gravel_floor_03) | CC0-1.0 | 2 m |
| 22 | `clayTiles` | [Poly Haven clay_roof_tiles_02](https://polyhaven.com/a/clay_roof_tiles_02) | CC0-1.0 | 2.5 m |
| 23 | `gravel` | [ambientCG Gravel041](https://ambientcg.com/a/Gravel041) | CC0-1.0 | 1 m |
| 24 | `fabric` | [Poly Haven rough_linen](https://polyhaven.com/a/rough_linen) | CC0-1.0 | 0.27 m |
| 25 | `leather` | [ambientCG Leather037](https://ambientcg.com/a/Leather037) | CC0-1.0 | 0.24 m |
| 26 | `barkPlane` | [Poly Haven japanese_sycamore](https://polyhaven.com/a/japanese_sycamore) | CC0-1.0 | 1.1 m |
| 27 | `litter` | [Poly Haven leaves_forest_ground](https://polyhaven.com/a/leaves_forest_ground) | CC0-1.0 | 1.26 m |

The scan for `shingles` shows only the mineral granules, and `tools/art/build-pbr.py` lays them out as asphalt shingles. The scans for `stucco` and `barkPlane` are not square. Of `barkPlane` the tool cuts a square and closes it along the line of least difference. `stucco` is laid down twice side by side. The sites give no size for `stucco`, `granite`, `gravel` and `leather`, so their tile edges are estimates. `corrugated` is wider than published, so that its waves measure the usual 7 cm.

`tools/art/build-pbr.py` downloads the scans to a folder outside the repository and rebuilds every file:

```sh
python3 -I tools/art/build-pbr.py ~/scratch/pbr --fetch --sheet ~/scratch/sheet.jpg
```

The tool evens out brightness, clones over landmarks that would show up as a grid and scales each base colour to a plausible albedo. It also sets the average roughness, so the colours and roughness are tuned values, not measurements. The published normal map of `concrete_floor_worn_001` has X reversed. The tool corrects it and stops if another map has the same fault.

### Surface added in v0.14

| Layer | Name | Source | Licence | Tile edge |
| ---: | --- | --- | --- | ---: |
| 28 | `needles` | Our own, drawn by `tools/art/build-needles.py` | CC0-1.0 | 1 m |

This one is no photograph and no tile. It is a sheet of 18 twigs and boughs of spruce, pine, larch, birch and beech, bare and bearded ones among them. The script draws it needle by needle and leaf by leaf, without a source picture. The alpha channel is the leaf. The places of the sprites stand in `src/game/forest-atlas.js`, which the script, the game and the baking tool share. `needles-detail.webp` is one even color, because twigs need no relief.

```sh
python3 -I tools/art/build-needles.py --preview ~/scratch/needles.png
```

It needs numpy, scipy and Pillow.

## People in v0.10

`src/assets/people.bin`, `people.json` and the pictures `people-skin.webp`, `people-wear.webp` and `people-hair.webp`, each with its relief in `*-relief.webp`, hold the bodies, faces and clothes of 28 adults: 20 civilians, four soldiers, and one each of police officer, trooper, firefighter and medic. None of them is a portrait of a real person.

The bodies start from [MakeHuman](https://github.com/makehumancommunity/makehuman), commit `a8bc2d54ff0ac92e78ff71431b1023eda42bf482` of 26 June 2024. The program is AGPL and none of its code is used. The graphical data bundled with it is [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) according to section C of its `LICENSE.md`, to its `LICENSE.ASSETS.md` and to the headers of the files. It may be used and changed without a credit. The credit is given here anyway: Data Collection AB, Joel Palmius, Jonas Hauquier.

| File in `makehuman/data/` | Used for |
|---|---|
| `3dobjs/base.obj` | body, eyes, and the smooth hull from which the clothes are cut |
| `targets/` | age, sex, weight, muscles, proportions and the shape of each face |
| `rigs/default_weights.mhw` | how the skin follows the bones, reduced to the 17 bones of the game |
| `skins/`, `eyebrows/`, `eyes/` | photographed skin, brows and irises, since 0.13.0 |

The last row comes from a separate download, the [MakeHuman system assets](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/) (`makehuman_system_assets_cc0.zip`). Its files say that they were released as CC0 in September 2020, by the same three holders.

Everything else is made by the scripts in `tools/people/`:

- The bodies are turned from the pose of MakeHuman into the rest pose of the game, 1.75 m tall with hanging arms.
- Jackets, coats, trousers, skirts, hoods, collars, shoes, hair, helmets, vests, pouches and all other gear are cut, draped or built by the scripts. No clothes or hair of MakeHuman are used.
- The photographs of skin, brows and irises are laid onto charts of our own, mixed and recolored. Lips, lids, beards, strands of hair, cloth and camouflage are painted by the scripts. The shade in folds and under collars is baked in.
- Skin below clothes is taken out, and each person is reduced to about 5000, 1400 and 350 triangles. Since 0.13.0 there is a close-up with 20,000 as well.

There are no real insignia. The only words in the pictures are POLICE, FIRE and MEDIC.

To build them again (needs numpy, scipy, Pillow, Node and `cwebp`):

```sh
git clone https://github.com/makehumancommunity/makehuman ~/scratch/makehuman
git -C ~/scratch/makehuman checkout a8bc2d54ff0ac92e78ff71431b1023eda42bf482
# unpack makehuman_system_assets_cc0.zip into ~/scratch/makehuman/makehuman/data
python3 -I tools/people/build.py ~/scratch/makehuman
```

`node tools/people/view.mjs` draws the result in several poses and levels.

## Models in v0.13

The files in `src/assets/models/` are baked by the scripts in `tools/models/`, which build every shape from measures and formulas. No outside models, scans or photographs go into them. A few scripts read data that the project already had:

| What | Script | Source |
| --- | --- | --- |
| Raised names above the shops | `shops-outside.mjs` | Outlines of Ubuntu Sans in `shops-glyphs.json`. The font is in `public/fonts/` with its licence, the Ubuntu Font Licence 1.0. |
| Lettering of Ironside Docks | `docks-parts.mjs` | `helvetiker_bold`, a font that comes with the npm package `three`. Copyright 2004 MAGENTA Ltd. Its licence is in `node_modules/three/examples/fonts/LICENSE` and allows free use and distribution. |
| Drivers behind the windows of cars | `cabin-people.mjs` | The people above |

`public/art/drivers.webp` is a smaller copy of the pictures of the people, for the drivers. All other lettering is drawn from strokes in the scripts. Names of ships, shops and companies are invented, and there are no real insignia.

## Models and land in v0.14

Everything that came with 0.14.0 is our own work. No outside models, scans, photographs, recordings or survey data are in it, and there is no new sky. The model sets are baked by the scripts in `tools/models/`, as before.

| Set in `src/assets/models/` | What is in it | Scripts in `tools/models/` |
| --- | --- | --- |
| `airliners` | Hulls, wings, flaps, rudders, engines, landing gear and broken pieces of the aircraft | `airliners*.mjs` |
| `ramp` | Vehicles of the apron, parts of the jet bridges, containers, bags and signs | `ramp*.mjs` |
| `concourse` | Roof trusses, glass front, escalators, baggage belts, shops and gates of the terminal | `concourse*.mjs` |
| `cargo` | Control tower, freight halls, hangar, racks, freight and tools | `cargo*.mjs` |
| `conifers` | Spruce, pine, larch, birch, beech and dead trees, green and burnt, logs, boughs and splinters | `conifers*.mjs` |
| `undergrowth` | Grass, heath, crops, reed, fern, bushes, mushrooms, boulders, driftwood and bales | `undergrowth*.mjs` |
| `wildfire` | The flying boat and the bucket of the helicopter | `wildfire.mjs` |
| `animals` | Red deer, roe deer, boar, fox, hare, bear and wolf | `animals*.mjs` |
| `livestock` | Cows, sheep, goats, horses, hens, dogs, cats, fences and troughs | `livestock*.mjs` |
| `birds` | Pigeon, gull, crow, starling, goose, eagle and swallow, flying and sitting | `birds*.mjs` |
| `sealife` | Dolphin, whale, seal, fish, duck, swan and heron | `sealife*.mjs` |
| `cableway` | Cabins, pulleys, stations, observatory and hang glider | `cableway*.mjs` |
| `reservoir` | Turbines, desk, winches, railings, lamps, horns, windows and the chain of floats of Stillwater Dam | `reservoir*.mjs` |
| `highmoor` | Chalets, hotel, chapel, market stalls, groomer, gardens and street furniture | `highmoor*.mjs` |
| `pinewood` | Log cabins, sawmill, timber machines, camp and watch tower | `pinewood*.mjs` |
| `goldfield` | Barns, silos, greenhouses, wind pump, tractor, harvester and trailers | `goldfield*.mjs` |
| `quarry` | Rock faces, excavator, drill, haul truck, bulldozer and cement works | `quarry*.mjs` |
| `meridian` | The Needle, furnished floors and three sculptures | `meridian.mjs`, `meridian-art.mjs`, `meridian-needle.mjs`, `meridian-rooms.mjs` |
| `meridian-halls` | Opera, arena, museum, arcades, market hall, station and park | `meridian-halls*.mjs` |
| `reactor` | Reactor vessel, steam generators, crane, turbines and control room | `reactor*.mjs` |

Two older sets changed. `trucks` also holds lorries with timber, logs and bales, tippers, buses, tractors and campers. `power` lost the machines for coal.

- **Near shapes of the trees** are not in a file. The game grows them while one plays (`src/game/forest-grow.js`).
- **The mountains** are made by `tools/terrain/bake.mjs` from noise, running water and sliding rock. They copy no real place. The heights are in `src/game/terrain-data.js`, those of the horizon in `src/game/terrain-far-data.js`.
- **Coats, feathers, airline paint, road signs and runway markings** are painted by the shaders in `src/render/materials/`, letters from strokes.
- **Sounds** of aircraft, animals, fire, machines and the explosion are calculated by the files `src/game/audio-*.js`, like all sounds before them.
- **Names** of airlines, firms, ships and places are invented.
