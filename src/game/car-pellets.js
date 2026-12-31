import {vec,quat,MAT} from './common.js'

const local=vec(),inverse=quat(),at=vec()
// Metres by which a rim drops once the air is out, for a tyre of .335 m.
const DROP=.054

const inside=(car,p)=>local.copy(p).sub(car.p).applyQuaternion(inverse.copy(car.q).invert())

// Shot through the wall of a tyre. The rim sinks into the rubber and the
// rubber bulges. Every part of the wheel sits on the same axle.
export function burstTyres(arena,car,p){
  inside(car,p)
  for(const tyre of car.full){
    if(tyre.mat!==MAT.TIRE||tyre.burst)continue
    const r=tyre.s.x*.5,dz=local.z-tyre.p.z,dy=local.y-tyre.p.y
    if(local.x*tyre.p.x<0||Math.abs(local.x-tyre.p.x)>.34||dz*dz+dy*dy>(r+.05)**2)continue
    const drop=DROP*r/.335,x=tyre.p.x,z=tyre.p.z
    for(const a of car.full)if(a.rolling&&Math.abs(a.p.x-x)<.2&&Math.abs(a.p.z-z)<.05)a.p.y-=drop
    tyre.burst=true
    tyre.s.set(tyre.s.x-drop*2,tyre.s.y*1.24,tyre.s.z-drop*2)
    arena.emit('snap',p.clone(),.6,null)
  }
}

// Pellets at the height of the windows craze all of them at once. The second
// blast into the cabin leaves only holes.
export function crackCabin(arena,car,p,normal,share){
  const cabin=car.hulls.find(a=>a.cabinHull)
  if(!cabin||share<.12)return
  inside(car,p)
  at.copy(local).sub(cabin.p)
  if(Math.abs(at.x)>cabin.s.x*.5+.12||Math.abs(at.y)>cabin.s.y*.5+.1||Math.abs(at.z)>cabin.s.z*.5+.2)return
  car.cabinDamage=(car.cabinDamage||0)+.27*share
  arena.emit('shatter',p.clone(),.5+.5*share,normal,{glazing:1})
}
