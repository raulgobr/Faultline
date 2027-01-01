import {ID,MAT as M,part,vec} from '../common.js'

// The models of Cargo City, box by box and in metres, as tools/models/cargo.mjs draws
// them. `freight()` puts one where it was drawn, or somewhere else:
//   at  its origin (the ground below it, the wall behind it), q its turn, k its scale,
//   a number or [x,y,z]
// Most have a second, finer version for close by, see the shapes with a + at the end.
export const BOX={
  // the control tower: house, one length of the shaft, chalice, gallery, cab, roof
  atcBase:[[0,4.5,0],[26,9,18]],
  atcShaft:[[0,3.25,0],[8.4,6.5,8.4]],
  atcNeck:[[0,4,0],[19,8,19]],
  atcGallery:[[0,2.3,0],[21,4.6,21]],
  atcCab:[[0,2.8,0],[19,5.6,19]],
  atcPanes:[[0,3,0],[18.6,4,18.6]],
  atcRoof:[[0,1.3,0],[21,2.6,21]],
  atcRadar:[[0,1.9,0],[7.6,3.8,2.2]],
  atcMast:[[0,5,0],[3.2,10,3.2]],
  // a hangar 90 m wide: twelve metres of wall and roof, a leaf of the door
  bigWall:[[0,9.5,0],[2.2,19,12]],
  bigMid:[[0,7.1,0],[30,4.6,12]],
  bigSide:[[30,4.1,0],[30,9.4,12]],
  bigDoor:[[0,9.7,0],[11,19.4,.8]],
  bigBack:[[0,9.5,0],[30,19,1.4]],
  bigGableMid:[[0,4.6,0],[30,9.2,1.2]],
  bigGableSide:[[30,4,0],[30,8.2,1.2]], bigGableLeft:[[-30,4,0],[30,8.2,1.2]],
  bigHead:[[0,0,0],[90,2.6,4]],
  bigCrane:[[0,-1.6,0],[44,3.6,5]],
  // a freight hall: fifteen metres of its two fronts, half of its depth of roof
  frtDock:[[0,7,-.8],[15,14,4]],
  frtGate:[[0,7,.4],[15,14,2]],
  frtShut:[[0,3.6,0],[9,7.2,.5]],
  frtRoof:[[0,-.4,12.5],[15,3.8,25.4]],
  frtColumn:[[0,7,0],[1.4,14,1.4]],
  frtEnd:[[0,7,12.5],[1.4,14,25]],
  frtRack:[[0,5.4,0],[12,10.8,2.9]],
  // goods: a high belt with its slide, a cage on wheels, units for the hold, a deck of rollers, scales
  frtLine:[[0,2.1,0],[15,4.2,1.7]], frtSlide:[[0,1.8,2.9],[1.1,3.6,4.6]], frtCage:[[0,.9,0],[.82,1.8,.72]], frtUnit:[[0,.81,0],[2,1.62,1.53]],
  frtPallet:[[0,1.2,0],[3.18,2.4,2.44]], frtRoller:[[0,.28,0],[6,.56,3.3]], frtScale:[[0,.8,0],[3.6,1.6,3]],
  frtStall:[[0,1.2,0],[2.44,2.4,3.1]], frtKennel:[[0,.9,0],[2.2,1.8,1]], frtFlowers:[[0,.95,0],[1.35,1.9,.57]],
  // around an aircraft in the hangar: jack, a storey of scaffolding, scissor lift, an engine without its cowling
  bigJack:[[0,1.7,0],[2.6,3.4,2.6]], bigDock:[[0,2.8,0],[7,5.6,3]], bigLift:[[0,3.2,0],[2.4,6.4,4.4]], bigMotor:[[0,1.9,0],[3.4,3.8,5.6]],
  // outside: ten metres of a wall against noise, the stand for engines, a truck with a boom, a steel hull to practise on, a trailer
  cgoSound:[[0,6,0],[10,12,2.6]], cgoRig:[[0,2.6,0],[5,5.2,8]], cgoDrill:[[0,2.6,0],[6,5.2,20]], cgoVan:[[0,2.05,0],[2.55,4.1,13.4]]
}
// Frames and lattices whose boxes are nearly all air. The canvas fallback draws boxes,
// so it leaves them out.
const AIRY=new Set(['atcMast','atcRadar','bigCrane','bigHead','frtRack'])
export const airy=shape=>AIRY.has(shape)
export function freight(name,color,{at=null,q=ID,k=1,mat=M.PLAIN,param=0}={}){
  const [p,s]=BOX[name],[x,y,z]=k.length?k:[k,k,k]
  const a=part(0,0,0,s[0]*x,s[1]*y,s[2]*z,color,mat,q,name,param)
  a.p.copy(vec(p[0]*x,p[1]*y,p[2]*z).applyQuaternion(q))
  if(at)a.p.add(at)
  return a
}
