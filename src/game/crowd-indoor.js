import {vec,H} from './common.js'
import {floorPlan,shelterPath} from './evacuation.js'
import {pavement} from './crowd-routing.js'
import {propel,turnTo,stepOn} from './crowd-motion.js'
import {gravity} from './gravity.js'
import {blame} from './score.js'
import {deckBelow,deckLevel} from './crowd-halls.js'

const wish=vec()
const sq=(x,z)=>x*x+z*z

export function canRecycle(a){
  if(a.airborne||a.landing||a.injury)return false
  // The supporting slab may have vanished on this very physics step,
  // before shelter() has had a chance to mark the fall as airborne.
  const b=a.indoor
  if(!b)return true
  const f=Math.round((a.p.y-b.base)/H)
  if(f<=0)return true
  const i=Math.floor((a.p.x-b.x+b.w*.5)/b.dx)
  const j=Math.floor((a.p.z-b.z+b.d*.5)/b.dz)
  return !!b.rows[f-1]?.tiles[i*b.nz+j]?.alive
}

export function support(crowd,a){
  const {indoor:b,p}=a
  if(!b){
    const deck=a.dead||a.airborne?deckBelow(crowd,p):deckLevel(crowd,a)
    return deck>0?deck:crowd.streetLevel(a)
  }
  const i=Math.floor((p.x-b.x+b.w*.5)/b.dx)
  const j=Math.floor((p.z-b.z+b.d*.5)/b.dz)
  if(i<0||j<0||i>=b.nx||j>=b.nz||!b.rows.length){
    a.indoor=null
    if(!a.dead)crowd.indoors--
    if(!a.dead)a.dest=crowd.nearest(p)
    return pavement(p.x,p.z,crowd.arena.craters)
  }
  const start=Math.min(b.rows.length,Math.floor((p.y+.18-b.base)/H))
  for(let k=start;k>0;k--)if(b.rows[k-1].tiles[i*b.nz+j].alive)return b.base+k*H
  return b.base
}

// Returns true once this person stands on a floor.
function drop(crowd,a,y,dt){
  if(a.p.y<=y+.05&&!(a.airborne&&a.v.y<0))return true
  a.airborne=true
  a.v.y-=gravity*dt
  a.p.y=Math.max(y,a.p.y+a.v.y*dt)
  if(a.p.y>y)return false
  if(a.v.y< -13.5){
    // Whoever broke the floors last answers for this fall.
    blame(crowd.arena,a.indoor?.unpaid,()=>crowd.kill(a,a.v,0))
    // The slab stopped this fall. Without cancelling the downward
    // momentum, the next body step can tunnel through it.
    a.v.y=0
    a.airborne=false
    return false
  }
  a.recover=.69
  return true
}

export function shelter(crowd,a,dt){
  const y=crowd.support(a)
  if(!a.indoor){
    // The last storey disappeared or this person cleared the footprint.
    // Hand off to move() before its street branch snaps feet to pavement.
    if(a.p.y>y+.05)a.airborne=true
    return
  }
  if(!drop(crowd,a,y,dt))return
  a.airborne=false
  a.p.y=y
  a.v.y=0
  const b=a.indoor
  const plan=floorPlan(b,Math.round((y-b.base)/H))
  if(a.plan!==plan){
    a.plan=plan
    a.path=plan?shelterPath(plan,a.p,a.cover):[]
    a.waypoint=0
    a.v.set(0,0,0)
  }
  let node=a.path[a.waypoint]
  while(node&&sq(node.x-a.p.x,node.z-a.p.z)<.105)node=a.path[++a.waypoint]
  if(!node){
    a.recover=.42
    wish.set(0,0,0)
  }else{
    wish.subVectors(node,a.p).setY(0)
    wish.setLength(a.recover>.29?.3:3.37)
  }
  propel(a,wish,dt)
  a.p.addScaledVector(a.v,dt)
  a.speed=a.v.length()
  turnTo(a,wish,dt)
  stepOn(a,dt)
}
