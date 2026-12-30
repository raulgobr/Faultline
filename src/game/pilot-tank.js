import {vec,quat,clamp} from './common.js'
import {chase,stepOut} from './pilot-tools.js'
import {chassis,mountHull,releaseHull,rollHull,rightHull} from './tank-drive.js'
import {guns,workGuns} from './tank-gun.js'

// Tanks and armored carriers, see pilot.js for what a handler has to do. The empty
// ones at the army posts are free to take. A crew is thrown out first.
const NAMES={tank:'Battle tank',apc:'Armored carrier'}
// About four times what the same vehicle takes in the hands of a crew.
const ARMOR={tank:960,apc:560}
const REACH=5             // metres from the hull within which Z works
const cameras={
  tank:{height:2.15,back:11,lift:1.15,reach:5.6},
  apc:{height:2.2,back:10.5,lift:1.1,reach:5.4}
}
// The seat in the turret, from the middle of the vehicle. Enemies aim here.
const seats={tank:vec(0,.95,-.2),apc:vec(0,1.02,-.4)}

const gap=vec(),inverse=quat()
// Distance from a point to the box of a vehicle, wherever it is turned to.
function outside(u,eye){
  gap.subVectors(eye,u.p).applyQuaternion(inverse.copy(u.q).invert())
  gap.set(Math.max(0,Math.abs(gap.x)-u.s.x*.5),Math.max(0,Math.abs(gap.y)-u.s.y*.5-1),Math.max(0,Math.abs(gap.z)-u.s.z*.5))
  return gap.length()
}
const usable=u=>!!chassis[u.kind]&&!!u.body&&u.hp>0&&!u.wrecked&&!u.submerged

function nearestOf(list,eye,best){
  for(const u of list){
    if(!usable(u)||Math.abs(u.p.x-eye.x)>12||Math.abs(u.p.z-eye.z)>12)continue
    const dist=outside(u,eye)
    if(dist<(best?.dist??REACH))best={obj:u,name:NAMES[u.kind],dist}
  }
  return best
}

export const armour={
  find(arena,eye){
    let best=null
    if(arena.garage)for(const a of arena.garage)if(a.obj&&a.kind in NAMES)best=nearestOf([a.obj],eye,best)
    if(arena.response){
      best=nearestOf(arena.response.units,eye,best)
      best=nearestOf(arena.response.parked,eye,best)
    }
    return best
  },
  enter(arena,player,u){
    if(!usable(u))return null
    arena.response?.surrender?.(u)
    const velocity=vec().copy(u.body.linvel())
    Object.assign(u,{military:true,offDuty:true,dislodged:true,stopped:false,reversing:false,route:null,crew:null,
      driven:true,settleAt:0,settle:0,fired:0})
    u.v??=vec()
    u.mount=guns[u.kind].mount
    mountHull(arena,u,velocity)
    const maxHp=ARMOR[u.kind]
    return {maxHp,hp:Math.max(1,maxHp*u.hp/(u.maxHp||u.hp)),armed:true,carry:0,v:vec(),
      gun:{wait:.4,pause:0,rounds:0,asked:0,off:0,ready:0,limited:false},state:{}}
  },
  step(arena,player,craft,controls,dt){
    const u=craft.obj,{state}=craft
    if(!rightHull(arena,u,dt,state))craft.ground=rollHull(arena,u,controls,dt,state)
    u.v.copy(u.body.linvel())
    craft.v.copy(u.v)
    craft.speed=craft.ground?.speed??0
    craft.throttle=(state.throttle??0)*(controls.boost?1:.78)*(controls.forward<0?-1:1)
    u.speed=Math.abs(craft.speed)
    u.reversing=craft.speed<0
    u.viewDistance=craft.eye.distanceTo(u.p)
    workGuns(arena,player,craft,controls,dt)
    player.eye.copy(seats[u.kind]).applyQuaternion(u.q).add(u.p)
  },
  view(player,craft,view,arena){
    chase(arena,craft,view,cameras[craft.obj.kind])
  },
  leave(arena,player,craft){
    const u=craft.obj
    u.driven=false
    u.mount=null
    u.speed=u.fired=0
    if(u.body){
      u.hp=clamp(u.maxHp*craft.hp/craft.maxHp,1,u.maxHp)
      releaseHull(arena,u)
      arena.physics.sync()
    }
    stepOut(arena,player,u)
  }
}
