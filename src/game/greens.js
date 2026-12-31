// What the models of small plants (tools/models/green*.mjs), the lawns and the
// shader (render/materials/greens.js) have to agree on.
//
// Plants are GRASS parts. The whole part of uv.x picks a colour, the rest is
// the dice of one leaf. uv.y is how open the spot lies, from 0 in the depth of
// the plant to 1 at the tip of a leaf that sees the sky.
export const SPROUT={BLADE:0,LEAF:1,DEEP:2,YOUNG:3,STEM:4,TWIG:5,BLOOM:6,HEART:7,DRY:8,SOIL:9,MULCH:10,SILVER:11,WHITE:12,LITTER:13,REED:14,PALE:15}

// The param of a GRASS part: 0 lawn, 1 painted flowers, 2 painted vegetables,
// see beds.js. Then real plants: the blades of a lawn, a plant close by and the
// simple plant that stands in for it from afar and steps aside near the eye, as
// does the plain grate of a tree pit. What grows in a flower box is a close-up
// like any other, see close-ups.js: it never steps aside.
export const BLADES=3,PLANT=4,FAR_PLANT=5,FAR_IRON=6,POTTED=7
// How near the eye has to be for the rich models, in metres at each quality.
export const PLANT_REACH=[6,9,14]

// A lawn is laid in cells of four metres. Close by such a cell is sixteen tiles
// of one metre, then four of two metres, then one. The larger tiles hold the
// very same blades with the lowest dice, so nobody sees one take over.
export const CELL=4
export const SHARE=[1,.42,.15]
// The normal of a blade's corner is (x,ROOT,z), x and z being metres from its root.
export const ROOT=.1
const turned=(x,z,k)=>[[x,z],[z,-x],[-x,-z],[-z,x]][k&3]
// Two kinds of near tiles, four ways round: {name, x, z, k} with k quarter turns.
const near=[[0,-.5,-.5,0],[1,.5,-.5,1],[1,-.5,.5,3],[0,.5,.5,2]]
const middle=[[-1,-1,0],[1,-1,2],[-1,1,1],[1,1,3]]
export const MIDDLE=near.map(([v,x,z,k])=>({kind:v,x,z,k}))
export const LAYOUT=[
  middle.flatMap(([mx,mz,m])=>near.map(([v,x,z,k])=>{
    const [a,b]=turned(x,z,m)
    return {shape:v?'turfB':'turfA',x:mx+a,z:mz+b,k:k+m&3,size:1}
  })),
  middle.map(([x,z,k])=>({shape:'turfMid',x,z,k,size:2})),
  [{shape:'turfFar',x:0,z:0,k:0,size:4}]
]
export {turned}
