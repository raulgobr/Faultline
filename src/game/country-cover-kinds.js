// What the models of the undergrowth (tools/models/undergrowth*.mjs), the tiles
// that lie around the player and the shader (render/materials/country-cover.js)
// have to agree on.
//
// The open country is far too large to be planted. Its ground cover is a carpet
// of square tiles around the eye. A tile is one mesh of a few hundred plants,
// drawn once for every place it lies in. Its rotation holds the heights of the
// four corners, so it follows the ground like a cloth while everything on it
// stands upright. The colour of a tile holds no colour but how much of it grows.
export const COVER=45          // material number, see MAT in common.js
export const TILE=1.25         // metres. Tiles have to divide a square of the terrain
// Of the plants of a near tile this share stays from afar, wider. A far tile
// covers four near ones. Twice as large it serves for the last ring as well.
export const FAR_SHARE=.3
// Metres where the near tiles end, then the far ones, then the large ones, at
// low, medium and high detail.
export const RINGS=[[5,15,34],[8,22,52],[11,30,74]]
// Crops go on so many times farther, see country-cover-fields.js.
export const FIELD=2.8

// The whole part of uv.x of a corner says what it is, the rest is the dice of its
// plant. uv.y tells how open the spot lies: 0 in the depth of a plant, 1 at a tip.
export const K={BLADE:0,DRY:1,SEED:2,LEAF:3,DEEP:4,YOUNG:5,STEM:6,HEART:7,WHITE:8,YELLOW:9,BLUE:10,ROSE:11,WISP:12,
  MOSS:13,LITTER:14,TWIG:15,STONE:16,HEATHER:17,EAR:18,FERN:19,MAIZE:20,COB:21,SUN:22,CABBAGE:23,REED:24,PLUME:25,
  BARK:26,CUT:27,CAP:28,HAY:29,LILY:30,ROCK:31}
// Shares of a tile: the plants it is named for, its guests, and what lies on the
// ground between them.
export const GUESTS=[K.STEM,K.HEART,K.WHITE,K.YELLOW,K.BLUE,K.ROSE,K.WISP]
export const LITTERS=[K.MOSS,K.LITTER,K.TWIG,K.STONE]

// The carpets, by the number that a tile carries: 4 * number + quarter turns.
// `high` is the height of the box in metres, `rows` marks a crop, whose tiles
// must not be turned across.
export const CARPETS=[
  {name:'meadow',high:.9},{name:'wood',high:.6},{name:'heath',high:.5},{name:'scree',high:.3},
  {name:'wheat',high:1.05,rows:true},{name:'maize',high:2.6,rows:true},{name:'sunflower',high:2.1,rows:true},{name:'cabbage',high:.45,rows:true},
  {name:'reed',high:2.7},
  // The wheat field after the harvest: the same tiles, cut off by the shader.
  {name:'stubble',high:1.05,rows:true,shape:'wheat'},
  // Meadow behind a fence, which the animals keep short, see livestock-plan.js.
  {name:'pasture',high:.9,shape:'meadow'}
]
// Share of the plants of a near tile that its far one keeps, where it is not FAR_SHARE.
export const KEEPS={scree:.22,maize:.34,sunflower:.5,cabbage:.67,reed:.34}
export const CARPET=Object.fromEntries(CARPETS.map((a,i)=>[a.name,i]))
// From this param on a part of this material is a single thing with a rotation of
// its own: a fern, a rock, a log. What it does is one of these.
export const THING=64
// Up to FLOAT they belong to the ground and go with it when a crater opens there.
// LOOSE has come out of its bed, and BROKEN is stone that has just been broken: no
// moss and no lichen, see rocky() in render/materials/finishes-nature.js.
export const THINGS={PLANT:THING,STIFF:THING+1,FLOAT:THING+2,LOOSE:THING+3,BROKEN:280}
// Metres from which a thing of this size (its longest side) is left out. The
// shader lets it shrink over the last part of the way.
export const REACH={per:58,least:20,most:[90,150,240]}
// Width, height and depth of the single things as they are baked, and how far
// their lowest point lies under the ground. Rocks fill a metre and are stretched.
export const BOXES={
  fern:[1.6,.62,1.6,0],juniper:[1.1,1.6,1.1,0],thicket:[1.6,1.5,1.6,0],toadstools:[.56,.18,.56,.02],ceps:[.56,.16,.56,.02],
  crag:[1,.92,1,.46],slabstone:[1,.55,1,.275],cobble:[1,.75,1,.375],
  windfall:[5.6,.5,.5,.25],billet:[2.7,.56,.56,.28],driftwood:[3.2,.36,.3,.1],stub:[1.1,.6,1.1,.12],bale:[1.3,1.46,1.46,.02],lilies:[2.5,.14,2.5,.02]
}
// Everything that has been trodden down around the player: a map of half metres
// that repeats itself. rg is the way it lies, b how flat.
export const TREAD={size:256,step:.5}
// Four near tiles in a far one: {x, z, k} with k quarter turns.
export const FOUR=[[-1,-1,0],[1,-1,1],[-1,1,3],[1,1,2]].map(([x,z,k])=>({x:x*TILE/2,z:z*TILE/2,k}))
export const FOUR_ROWS=FOUR.map(({x,z,k})=>({x,z,k:k&2}))
export const turned=(x,z,k)=>[[x,z],[z,-x],[-x,-z],[-z,x]][k&3]
