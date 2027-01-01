// The animals in and on the water as shapes. Each one is a single baked mesh
// (tools/models/sealife.mjs) that the graphics card bends along its spine, see
// src/render/materials/sealife.js. So an animal costs one row of numbers and no
// bones. Nose along +X, top +Y, like the boats: yaw 0 looks east.
//
// `size` is the box that a mesh is scaled by, `r` the radius of the sphere
// around the whole animal in any pose. The middle of the box is the origin: for
// swimmers the middle of the spine, for birds the water line below the breast.
export const HIDE=61      // number of the material, beside MAT in common.js
export const KIND={DOLPHIN:0,WHALE:1,SEAL:2,TROUT:3,SILVER:4,DRAKE:5,HEN:6,DUCKLING:7,SWAN:8,HERON:9}
const shape=(name,kind,size,r)=>({name,kind,size:{x:size[0],y:size[1],z:size[2]},r})
export const SHAPES={
  dolphin:shape('dolphin',KIND.DOLPHIN,[2.8,.8,.9],1.7),
  whale:shape('whale',KIND.WHALE,[14,4,8],8.5),
  seal:shape('seal',KIND.SEAL,[1.7,.5,.7],1.1),
  trout:shape('fish',KIND.TROUT,[.62,.2,.12],.4),
  silver:shape('fish',KIND.SILVER,[.62,.2,.12],.4),
  drake:shape('duck',KIND.DRAKE,[.56,.44,.3],.36),
  hen:shape('duck',KIND.HEN,[.56,.44,.3],.36),
  duckling:shape('duckling',KIND.DUCKLING,[.2,.18,.12],.14),
  swan:shape('swan',KIND.SWAN,[1.5,1.2,.7],1),
  heron:shape('heron',KIND.HERON,[1.1,1.5,.5],.95),
  // The same birds with their wings spread.
  drakeFly:shape('duckFly',KIND.DRAKE,[.62,.3,.96],.6),
  henFly:shape('duckFly',KIND.HEN,[.62,.3,.96],.6),
  ducklingFly:shape('duckling',KIND.DUCKLING,[.2,.18,.12],.14),
  swanFly:shape('swanFly',KIND.SWAN,[1.62,.6,2.4],1.5),
  heronFly:shape('heronFly',KIND.HERON,[1.3,.5,1.9],1.2)
}
// Where a wing begins and a neck turns, in metres of the mesh: the vertex stage
// and the tool that bakes them must agree. [z of the shoulder, y of it, span
// beyond it, x of the neck, y of it].
export const JOINTS={
  duck:[.05,.045,.42,.1,.05],swan:[.12,.1,1.06,.36,.1],heron:[.08,.07,.86,.16,.62]
}
// The pose of an animal travels as one whole number in the opacity of its row,
// which a float holds exactly. All three go from -1 to 1:
//   beat  stroke of the tail, for birds how far the neck is bowed
//   turn  bend to the side, starboard positive, for birds the head
//   bend  share of BEND radians between nose and tail, positive for an arched
//         back, for birds the stroke of the wings
export const BEND=1.25,POSED=1000
const step=(x,most)=>x<=-1?0:x>=1?most:Math.round((x*.5+.5)*most)
export const poseCode=(beat,turn,bend)=>POSED+step(beat,254)*32768+step(turn,126)*256+step(bend,254)
// Kind, individual (0 to 15) and how dry the coat is, 0 to 1, as the parameter of
// the material. The colour of the row shades the animal as a whole.
export const hideCode=(kind,one,dry=0)=>kind+((one&15)+Math.min(.98,dry))/16
