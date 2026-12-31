import {fighter} from './fighter.mjs'
import {fly} from './fly.mjs'

// The jet from close by: one in the air for all the angles that show how it is
// made, and the parked one on its wheels, as the player walks up to it.
const at=[224,120,40]
const from=(shot,x,y,z,fov,aim)=>({shot,eye:[at[0]+x,at[1]+y,at[2]+z],target:at.map((v,k)=>v+aim[k]),fov})
const parked=(shot,x,y,z,fov,aim)=>[
  {eval:`(()=>{const u=run.craft('jet',0),on=(x,y,z)=>vec(x,y,z).applyQuaternion(u.q).add(u.p).toArray();
    u.parts=u.full;(run.spots??={})['${shot}']={eye:on(${[x,y,z]}),target:on(${aim})}})()`},
  {shot,spot:shot,fov}]
export const jet=[
  ...fighter.slice(0,3),
  from('air-chase',0,4.7,18.5,72,[0,2.5,0]),from('air-seat',2.6,2,-6.2,42,[0,.45,-2.9]),from('air-nozzle',2.6,.9,10.6,44,[0,-.2,6.4]),
  from('air-intake',2.2,-.5,-6.2,44,[0,-.9,-2]),from('air-wing',7.5,3.4,-3,50,[2.4,-.2,2.6]),from('air-under',6,-4.2,-2.5,56,[1.4,-.6,2.6]),
  from('air-gun',-3.4,1.7,-5.6,46,[-.4,0,-1.8]),from('air-tail',4.6,2.6,9.5,50,[0,1.2,5.6]),from('air-missile',6.2,-.8,.4,40,[3.6,-.7,2.6]),
  from('air-60',-34,9,-48,30,[0,0,0])
]
export const jetpark=[
  ...fly.slice(0,3),
  ...parked('park-front',-3.2,-.7,-10.5,58,[.4,-.4,-2]),...parked('park-side',-7.5,-.6,.5,62,[0,-.4,.4]),...parked('park-gear',-3.3,-1.2,-.4,50,[-.7,-1.6,2.6]),
  ...parked('park-nose',1.9,-1.1,-4.8,48,[0,-1.75,-2.1]),...parked('park-rear',4.2,.2,11,54,[0,-.1,5]),...parked('park-seat',-2.3,1.9,-5.6,46,[0,.3,-3])
]
