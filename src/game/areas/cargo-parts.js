import {rot,vec} from '../common.js'
import {freight} from './cargo-models.js'
import {FLOOR} from './airport-parts.js'

// Whatever stands loose in Cargo City: a forklift knocks it over, a blast throws it.
// `mass` in tonnes. `hulls` as [x,y,z,w,h,d] from the ground up, where one box around
// everything would be too much.
export function loose(kit,kind,x,z,size,parts,yaw,mass,{floor=FLOOR,hulls=null}={}){
  const o=kit.prop(kind,x,z,vec(...size),parts,rot(0,yaw),null,floor)
  o.mass=mass
  if(hulls)o.hulls=hulls.map(([x,y,z,w,h,d])=>({p:vec(x,y-size[1]*.5,z),s:vec(w,h,d),q:rot()}))
  return o
}
export const thing=(kit,shape,color,x,z,size,yaw,mass,{kind='crate',mat,...o}={})=>loose(kit,kind,x,z,size,[freight(shape,color,mat===undefined?{}:{mat})],yaw,mass,o)
// Vehicles that the player can take: [kind, x, z, turn], kinds of traffic.js and of the
// apron (ramp-vehicles.js).
export const parked=(kit,...list)=>(kit.city.yards??=[]).push({area:kit.area.id,customers:list.map(([kind,x,z,turn])=>({p:vec(x,.25,z),turn,kind}))})
