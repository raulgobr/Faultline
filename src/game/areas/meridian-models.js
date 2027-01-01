import {ID,MAT as M,part,vec} from '../common.js'

// The baked models of Meridian, see tools/models/meridian.mjs. Each has a box here,
// middle and size in metres, in the frame in which it was modelled: it stands on y=0
// and looks along +z. The baking tool reads the same list, so the two cannot drift
// apart.
export const NEEDLE={pod:206,deck:208.4,top:300,shaft:8.4,neck:4.2,pieces:14}
// Half of the thickness of the shaft at a height above the street.
export const radius=y=>NEEDLE.neck+(NEEDLE.shaft-NEEDLE.neck)*(1-Math.min(1,y/NEEDLE.pod))**1.55
export const STEP=NEEDLE.pod/NEEDLE.pieces
// A fin leans on the shaft at 62 m: how far its middle is from the axis.
export const FIN={high:62,out:t=>6.4+15*(1-t)**1.7,deep:t=>6.6-3.4*t}
const round=(r,y0,y1)=>[0,(y0+y1)/2,0,2*r,y1-y0,2*r]

export const MERIDIAN={
  // The needle: a piece of the shaft, a fin, and the pod in eight sectors. The pod is
  // measured from its own height.
  ...Object.fromEntries(Array.from({length:NEEDLE.pieces},(_,i)=>['ndShaft'+i,round(radius(i*STEP),0,STEP)])),
  ndFin:[0,31,13.2,1.9,62.4,23],ndCup:round(14.7,-5.6,.95),ndRoof:[0,11.05,10.4,13.2,1.9,10.9],ndDeck:[0,1.9,15.4,14.2,2.9,3.6],
  ndMast:[0,.5,0,1,1,1],ndPanels:[0,0,0,3.2,3.4,3.2],
  mdCabin:[0,1.35,0,2.6,3.1,2.5],
  // What stands in the storeys
  mdDesks:[0,1.6,0,5.6,3.2,4.6],mdMeet:[0,1.6,0,5.2,3.2,4.2],mdLounge:[0,1.1,0,5,2.2,4.4],mdBed:[0,1.2,0,5.2,2.4,4.4],mdShelves:[0,.9,0,4.6,1.8,.7],
  mdReception:[0,1.6,0,6.4,3.2,3.4],mdDine:[0,.53,0,2.6,1.06,2.6],mdStairs:[0,2.4,0,1.5,5.2,6.6],
  // Art of the squares
  arKnot:[0,3.5,0,5.6,7,2.6],arRibbon:[0,3.4,0,6.2,6.8,2.4],arWave:[0,1.3,0,8.6,2.6,2.2]
}
export const boxOf=name=>{const [x,y,z,w,h,d]=MERIDIAN[name];return {p:[x,y,z],s:[w,h,d]}}
// A model where it stands. `at` is the place of its origin, sx, sy and sz stretch it.
export function model(name,color=0xffffff,mat=M.PLAIN,{at=null,q=ID,sx=1,sy=1,sz=1,param=0}={}){
  const [x,y,z,w,h,d]=MERIDIAN[name],p=vec(x*sx,y*sy,z*sz)
  if(q!==ID)p.applyQuaternion(q)
  if(at)p.add(at)
  return part(p.x,p.y,p.z,w*sx,h*sy,d*sz,color,mat,q,name,param)
}
