import {ID,MAT as M,part,vec} from '../common.js'

// The baked shapes of Highmoor, see tools/models/highmoor.mjs: middle and size
// in metres, in the frame in which each was modelled. It stands on y=0 or hangs
// on a wall at z=0 and looks along +z. The baking tool reads the same list.
export const MOOR={
  // Walls of a chalet: the middle of the wall is z=0, the outside +z.
  moorStone:[0,1.35,0,9,2.7,.34],moorLog:[0,1.3,0,9,2.6,.24],moorGable:[0,1.1,0,9,2.2,.24],moorCorner:[0,1.3,0,.5,2.6,.5],
  moorWindow:[0,0,.06,1,1.1,.12],moorDoor:[0,1.05,.07,1.1,2.1,.14],moorBalcony:[0,.5,.65,8.6,1,1.3],moorLoggia:[0,.5,.65,5.2,1,1.3],
  // Roofs: x along the eave, y up the slope, z out of it, as in hills-carpentry.js.
  moorRoof:[0,0,.05,5.5,6.2,.1],moorRidge:[0,0,0,5,.14,.5],moorBarge:[0,0,0,.07,6.2,.34],moorSnow:[0,0,.06,4,3,.14],moorDrift:[0,0,.04,4.6,3.2,.09],
  moorChimney:[0,.7,0,.95,1.4,.95],moorWood:[0,.75,.25,2.4,1.5,.5],
  // The hotel: a bay of 5.2 by 4 m with the face of the wall at z=0, its roof and turrets.
  moorTurret:[0,2,0,6.4,4,6.4],moorCone:[0,5,0,7.4,10,7.4],moorMansard:[0,1.8,0,5.2,3.6,2.6],moorPorch:[0,2,1.7,5.2,4,3.4],moorSteps:[0,2,1.7,5.2,4,3.4],
  moorIron:[0,.5,.5,4.6,1,1],moorClad:[0,2,.08,5.2,4,.16],moorCrest:[0,3.2,0,15.6,6.4,.7],
  // The chapel.
  moorShaft:[0,6,0,4,12,4],moorBelfry:[0,1.8,0,3.9,3.6,3.9],moorSteeple:[0,7,0,4.6,14,4.6],moorNave:[0,2.3,0,5.6,4.6,.5],
  // On the square and in the streets.
  moorFountain:[0,1.6,0,5.2,3.2,5.2],moorStall:[0,1.4,0,3.4,2.8,2.4],moorLamp:[0,1.95,0,.5,3.9,.9],moorBench:[0,.48,0,1.9,.96,.7],
  moorRack:[0,.95,0,2.6,1.9,.8],moorSledge:[0,.22,0,.5,.44,1.15],moorPost:[0,1.4,0,1.3,2.8,.3],moorGun:[0,1.3,0,1.6,2.6,1.9],
  moorCarriage:[0,1.05,0,1.8,2.1,3.6],moorRail:[0,.55,0,3,1.1,.16],moorDry:[0,.5,0,3,1,.55],moorFlag:[.8,4.6,0,1.6,9.2,.14],moorPennant:[4.55,-.85,0,9.1,1.8,.24],moorGroomer:[0,1.5,0,4,3,6.4],
  moorBed:[0,.3,0,5,.6,2],moorTable:[0,1.25,0,2.6,2.5,2.6],moorHeap:[0,.44,0,5.3,.94,2.9],moorTub:[0,.75,0,.9,1.5,.9],moorPole:[0,8,0,2.3,16,2.3],
  // In the yards.
  moorPatch:[0,.9,0,4.2,1.8,2.8],moorHay:[0,.98,0,3.6,1.96,.9],moorHive:[0,.6,0,2.2,1.2,.7],moorChop:[0,.55,0,2,1.1,1.6],moorCans:[0,.45,0,1.5,.9,.6],
  moorSnowman:[0,.95,0,1.5,1.9,1],moorBush:[0,.6,0,1.8,1.25,1.8]
}
export const boxOf=name=>{
  const [x,y,z,w,h,d]=MOOR[name]
  return {p:[x,y,z],s:[w,h,d]}
}
// A model with the origin of its frame at `at`; sx, sy and sz stretch it.
export function moor(name,color=0xffffff,mat=M.PLAIN,{at=null,q=ID,sx=1,sy=1,sz=1,param=0}={}){
  const [x,y,z,w,h,d]=MOOR[name],p=vec(x*sx,y*sy,z*sz)
  if(q!==ID)p.applyQuaternion(q)
  if(at)p.add(at)
  return part(p.x,p.y,p.z,w*sx,h*sy,d*sz,color,mat,q,name,param)
}
