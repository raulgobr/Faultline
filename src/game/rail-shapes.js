// The boxes of the baked shapes of the railway: where the middle of each lies in the
// frame that it was drawn in, and its size, in metres. The models are drawn by
// tools/models/rail*.mjs, part lists put them in place with shaped().
import {vec,part,ID,MAT as M} from './common.js'

// Lengths that repeat: a bay of the track and one of a girder across the street. Real
// spans stretch them by a few hundredths.
export const BAY=3.1,ACROSS=2.957
// The inner measures of a car: heights above the rails, and how wide its doors are.
export const CAR={LONG:14.2,WIDE:2.86,TALL:3.8,FLOOR:1,SILL:1.95,HEAD:2.98,EAVE:3.42,DOOR:1.36,BOGIE:4.9}
export const WALL=3.39,NOOK=1.61
// Number of a painted part that has stood outside for ninety years, see
// src/render/materials/old-steel.js.
export const OLD_STEEL=7
const box=(x0,x1,y0,y1,z0,z1)=>({p:[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],s:[x1-x0,y1-y0,z1-z0]})
const along=(x0,x1,y0,y1,l)=>box(x0,x1,y0,y1,-l/2,l/2)

export const BOX={
  // Track, heights above the street.
  viaDeck:along(-2.44,1.42,6.3,8.1,BAY),
  viaTie:box(-1.36,1.36,-.09,.09,-.125,.125),
  viaBeam:along(-1.13,1.13,6.2,6.83,BAY),
  viaKeel:along(-1.13,1.13,5.58,6.2,BAY),
  viaKeelEnd:along(-1.13,1.13,5.58,6.2,BAY),
  viaCross:box(-ACROSS/2,ACROSS/2,5.36,6.2,-.26,.26),
  // The foot of a column is at x=0, its bracket reaches towards -x.
  viaColumn:box(-1.62,.3,.62,5.36,-.3,.3),
  viaSeat:box(-.3,.45,5.36,6.2,-.26,.26),
  viaLamp:box(-.3,.3,-.2,0,-.1,.1),
  viaSignal:box(-.17,.17,0,3,-.2,.2),
  // A car, in its own frame with y=0 on top of the rails. Walls and doors are those of
  // the right side.
  carWall:box(1.34,1.47,.84,3.3,-WALL/2,WALL/2),
  carNook:box(1.34,1.47,.84,3.3,-NOOK/2,NOOK/2),
  carDoorway:box(1.31,1.47,.86,3.24,-CAR.DOOR/2,CAR.DOOR/2),
  carLeaf:box(-.05,.01,1,2.98,-CAR.DOOR/4,CAR.DOOR/4),
  carRoof:box(-1.44,1.44,3.2,3.8,-(CAR.LONG-.1)/4,(CAR.LONG-.1)/4),
  carEnd:box(-1.43,1.43,.5,3.61,-.1,.34),
  // The middle of a bogie, or of the car.
  carBogie:box(-1.3,1.3,0,.92,-1.5,1.5),
  carBelly:box(-1.36,1.36,.34,.93,-7,7),
  carLining:box(1.17,1.38,1,3.33,-WALL/2,WALL/2),
  carShort:box(1.17,1.38,1,3.33,-NOOK/2,NOOK/2),
  carBench:box(.84,1.36,1,2.42,-WALL/2,WALL/2),
  carBars:box(-.8,.8,1,3.4,-6.5,6.5)
}
// One of them as a part. `long` replaces the length along z, `wide` that along x.
export function shaped(name,x,y,z,color,{mat=M.METAL,q=ID,long,wide,param=0}={}){
  const {p,s}=BOX[name],o=vec(p[0],p[1],p[2]).applyQuaternion(q)
  return part(x+o.x,y+o.y,z+o.z,wide??s[0],s[1],long??s[2],color,mat,q,name,param)
}
