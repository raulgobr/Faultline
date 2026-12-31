import {vec} from './common.js'

// Stand-in for the road planner of strand ROADS: straight up the street
// behind the slip.
const LENGTH=36
export function ashore(arena,unit,slip,target){
  const {dx,dz}=slip,first={x:dx,z:dz},start={x:unit.p.x,z:unit.p.z}
  const end={x:slip.x+dx*LENGTH,z:slip.z+dz*LENGTH},length=Math.hypot(end.x-start.x,end.z-start.z)
  unit.route={first,last:first,start,end,goal:end,length,enter:length,exit:length,radius:1,merge:0,
    half:unit.s.z*.5,width:unit.s.x*.5,target:{x:target.x,z:target.z},travel:0,cruise:9,accel:3,brake:5,cooldown:0,waiting:0}
  unit.v??=vec()
  return true
}
