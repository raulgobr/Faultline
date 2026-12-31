// The baked shapes of Ironside Docks (tools/models/docks.mjs).
// Each of them comes with a close-up twin that the renderer swaps in nearby.
import {ID,MAT as M,part,vec} from '../common.js'
import {FAR} from '../far-shore.js'

// Middle and size of every shape in the frame it was modelled in, in metres.
// Written by `node tools/models/docks.mjs`.
export const DOCKS={
  craneBeam:[0,0,0,28.4,1.35,1.35],
  craneCab:[0.02,0,0.02,2.44,2.5,2.34],
  craneDeck:[0,0.523,0.015,45.4,1.115,1.13],
  craneFoot:[0.15,1.388,0,1.6,2.725,6.06],
  craneHouse:[0.025,0,0,12.45,5.2,7.72],
  craneLamp:[0,0.09,0,0.56,0.14,0.86],
  craneLeg:[0,0,0,1.5,34.437,1.5],
  craneReel:[0,0,0,0.45,3.17,3.17],
  craneSill:[0,0,0,1,1,8.6],
  craneSkirt:[0,0,0,1.62,1.7,1.62],
  craneStairs:[-0.03,18.475,0.02,1.16,36.85,5.36],
  craneTrack:[0.48,2.275,0,1.88,4.55,11.4],
  craneTrolley:[0,0.425,0,6.3,1.35,5.52],
  craneWalk:[0,0.523,0.015,24,1.115,1.03],
  gateCeiling:[0,-0.21,0,5.34,0.32,9.2],
  gateIsland:[0,2.9,0,1,5.8,5],
  quayMast:[0,2.8,0,1.5,5.6,1.5],
  portBarrier:[0,0.42,0,0.62,0.84,2.4],
  portBox:[0,0,0,12.19,2.57,2.44],
  portCarton:[0,0,0,1.12,0.425,0.932],
  portCatch:[0,0,0,0.8,0.05,0.5],
  portFishBox:[0,0.125,0,0.86,0.25,0.56],
  portForklift:[0,1.162,-0.27,1.269,2.325,3.36],
  portPallet:[0,0.073,0,1.2,0.143,1],
  portReel:[0,0.95,0,1.2,1.852,1.9],
  portShunter:[0,2.04,0,3.05,4.1,9.56],
  portSpreader:[0,0.758,0,2.875,1.925,12.433],
  portStacker:[0,2.871,-1.05,11.4,5.741,10.5],
  portStackerHigh:[0,3.471,-1.05,11.4,6.941,10.5],
  portStall:[0,1.38,0.2,3.9,2.759,2.471],
  portStraddler:[0,6.486,-0.425,5.21,12.971,10.35],
  portTractor:[0,0.605,0.475,2.52,1.21,5.95],
  portTrailer:[0,0.663,0.606,2.463,1.325,12.411],
  portWagon:[0,0.58,0,2.42,1.18,13.86],
  quayBollard:[0,0.383,0,0.84,0.765,0.84],
  shedCanopy:[0,0,1.3,5.2,0.302,2.602],
  shedCurtain:[0,0,0,3.9,3.5,0.16],
  shedFrame:[0,2,0.658,4.85,4,1.055],
  shedGutter:[0,0,0.1,5.2,0.13,0.19],
  shedPipe:[0.005,2.175,0.11,0.099,3.65,0.105],
  shedPipeTop:[0.005,2,0.375,0.099,4,0.635],
  shedPlinth:[0,0.13,0.215,5.2,0.26,0.13],
  shedPorch:[0,1.598,0.6,3.7,3.245,1.2],
  shedRing:[0.04,0,0,0.24,2.14,2.14],
  shedRow:[0,1.62,0.23,5.2,0.12,0.14],
  shedSheet:[0,0,0,5.2,4,0.36],
  shedSheetEnd:[0,0,0,4.84,4,0.36],
  shedSkylight:[0,0.04,0,2.36,0.14,2.76],
  shedTurbine:[0,0.58,0,1.293,1.16,1.36],
  shedVent:[0,0,0.06,1.6,1.2,0.2],
  steelDrum:[0,0.438,0,0.57,0.875,0.57],
  steelStaging:[0,4.625,0,1.35,9.15,8.6]
}
// One of them with the origin of its frame at (x,y,z), turned about it. A piece of
// a crane that is cut in two is a plain box from then on (`raw`).
export function gear(name,x,y,z,color=0x8b8f8d,mat=M.METAL,q=ID,param=0){
  const [px,py,pz,sx,sy,sz]=DOCKS[name],p=vec(px,py,pz).applyQuaternion(q)
  return Object.assign(part(x+p.x,y+p.y,z+p.z,sx,sy,sz,color,mat,q,name,param),{raw:'box'})
}
// The same in painted plates that look their age, see cargoSteel in cargo.js. Every
// piece was painted on another day.
let lot=0
export const worn=()=>FAR.STEEL+.02+(lot=(lot+.618)%1)*.95
export const steel=(name,x,y,z,color,q=ID)=>gear(name,x,y,z,color,M.FAR,q,worn())
// A part that has the box of a baked shape already gets its looks.
export const wear=(a,name)=>Object.assign(a,{shape:name,raw:'box',mat:M.FAR,param:worn()})
// Letters, stairs and frames whose boxes are nearly all air. The canvas fallback
// draws boxes, so it leaves them out.
const AIRY=/^(portMark\d+|portStraddler|crane(Stairs|Walk|Deck|Reel)|steelStaging|shed(Frame|Porch|Ring))$/
const airs=new Map()
export function airy(shape){
  if(!airs.has(shape))airs.set(shape,AIRY.test(shape))
  return airs.get(shape)
}
