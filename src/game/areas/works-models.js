import {ID,MAT as M,part,vec} from '../common.js'

// The models of Cinder Point, box by box and in metres, as tools/models/industry.mjs
// draws them. One of them replaces up to forty single parts. `works()` puts one where
// it was drawn, or somewhere else:
//   at  its origin (the ground below it, the wall behind it), q its turn, k its scale,
//   a number or [x,y,z]
// Most have a second, finer version for close by, see the shapes with a + at the end.
export const BOX={
  // racks: a bent up to the lower pipes, its upper storey, ten metres of pipes
  rackBent:[[0,3.3,0],[.9,6.6,7.3]],
  rackHead:[[0,1.4,0],[.5,2.8,7.3]],
  rackPipes:[[0,.2,0],[10,.9,6.9]],
  rackTop:[[0,.3,0],[10,.9,5.8]],
  rackTruss:[[0,1.35,0],[8.4,2.7,.5]],
  worksValve:[[0,.35,0],[.56,1.3,.56]],
  // railings and ways up
  worksRail:[[0,.55,0],[3,1.1,.08]],
  worksRound:[[0,.55,0],[7,1.1,7]],
  worksRim:[[0,.55,0],[16,1.1,16]],
  worksCage:[[0,4.5,.32],[.8,9,.9]],
  worksFlight:[[0,0,0],[3.6,4,.95]],
  worksDeck:[[0,-.15,0],[7,.4,7]],
  // storage
  tankWall8:[[0,7.5,0],[34,15,34]],
  tankWall4:[[0,7.5,0],[14,15,14]],
  tankStair:[[0,1.875,0],[34,3.75,34]],
  tankFoot:[[0,.9,.4],[4.6,1.9,1]],
  tankRiser:[[0,7.5,.25],[1.7,15,.6]],
  tankFloat:[[0,0,0],[33.5,.6,33.5]],
  tankCone:[[0,.6,0],[16.3,1.2,16.3]],
  // a gas sphere of 19 m, a bullet of 21 m, nine metres of a column four metres wide
  ballLegs:[[0,6,8.4],[8,12,3]],
  ballTrim:[[0,0,0],[19,19,19]],
  bulletTrim:[[0,2.6,0],[21,5.4,3.7]],
  columnTrim:[[0,4.5,0],[4.3,9,4.3]],
  columnRiser:[[0,4.5,0],[1,9,1]],
  columnSkirt:[[0,1.6,0],[5.5,3.2,5.5]],
  // machines, small gear, stock
  worksPump:[[0,.65,0],[2.4,1.3,.9]],
  exchanger:[[0,1.2,0],[5.6,2.4,1.5]],
  fireMonitor:[[0,.95,.1],[.9,1.9,1.1]],
  hydrantPost:[[0,.55,0],[.62,1.1,.4]],
  oilDrum:[[0,.44,0],[.6,.88,.6]],
  worksPallet:[[0,.07,0],[1.3,.14,1.3]],
  worksCrate:[[0,.6,0],[1.5,1.2,1.5]],
  pipeStock:[[0,.8,0],[6,1.6,2.4]],
  chainFence:[[0,1.06,0],[9.6,2.12,.1]],
  mastPole:[[0,.5,0],[.34,1,.34]],
  mastFoot:[[0,.6,0],[.9,1.2,.9]],
  mastLamps:[[0,.1,.15],[2.7,.6,.5]],
  // the yards and the furnaces. A lattice is one metre wide and high, about its middle
  tankCar:[[0,2.3,0],[12.4,4.6,2.9]],
  loadArm:[[.2,.9,1.1],[1,2.2,2.6]],
  loadMeters:[[0,1.2,0],[2.9,2.4,1]],
  worksHeater:[[0,7.9,0],[11.4,11,9.6]],
  steelMast:[[0,0,0],[1,1,1]],
  rackPortal:[[0,3.35,0],[.6,6.7,11.2]],
  rackCanopy:[[0,-.15,0],[8,.7,12.6]],
  rackWalk:[[0,.2,0],[7.5,1.8,1.6]],
  flareTip:[[0,1.3,0],[2.1,2.6,2.1]]
}
// Frames, railings and trims whose boxes are nearly all air, or would hide what they
// surround. The canvas fallback draws boxes, so it leaves them out.
const AIRY=new Set(['rackBent','rackHead','rackTruss','worksRail','worksRound','worksRim','worksCage','worksFlight','tankStair','tankFoot','tankRiser',
  'ballLegs','ballTrim','bulletTrim','columnTrim','chainFence','mastLamps','tankCar','loadArm','loadMeters','steelMast','rackPortal','rackWalk'])
export const airy=shape=>AIRY.has(shape)
export function works(name,color,{at=null,q=ID,k=1,mat=M.METAL,param=0}={}){
  const [p,s]=BOX[name],[x,y,z]=k.length?k:[k,k,k]
  const a=part(0,0,0,s[0]*x,s[1]*y,s[2]*z,color,mat,q,name,param)
  a.p.copy(vec(p[0]*x,p[1]*y,p[2]*z).applyQuaternion(q))
  if(at)a.p.add(at)
  return a
}
