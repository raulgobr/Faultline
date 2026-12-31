import {quat,vec} from './common.js'
import {BARGE} from './tug-model.js'
import {HULLS} from './hull-mesh.js'
import {afloat,crafts,delist,enlist,hullBoxes} from './fleet-motion.js'
import {advanceHull,createHelm,ordersNone} from './boat-handling.js'
import {inView} from './spawn-sight.js'

// How a boat leaves its course or its berth, and what becomes of it when the
// player has left it: the way comes off it, it lies where it is, and once it is
// far away and out of sight its crew has taken it home. Hulls that are on no
// course are in arena.strays. Before the first of them the list does not exist
// and nobody asks for it.
const UNATTENDED=100,AWAY=300   // seconds and metres
const SHOVE=1.1                 // m/s with which the tugs push a ship off the quay
const crew={...ordersNone}
const offset=vec(),local=vec(),turn=quat()

// Moves everything in arena.strays but the one at whose wheel the player stands.
function roam(arena,boat,dt){
  if(arena.physics.driven===boat)return
  // Whoever is left on board takes the way off, then lets it drift.
  const {run}=boat.helm
  crew.forward=boat.left&&Math.abs(run)>.3?-Math.sign(run)*Math.min(1,Math.abs(run)):0
  crew.boost=Math.abs(run)>2
  advanceHull(arena,boat,crew,dt)
  if(boat.left&&arena.time>boat.left+UNATTENDED)takeHome(arena,boat)
}

export function castOff(arena,boat){
  arena.strays??=[]
  delist(arena,boat)
  boat.left=0
  if(boat.free)return
  arena.strays=arena.strays.filter(o=>o.body&&!o.gone)
  arena.strays.push(boat)
  boat.helm=createHelm()
  // The first boats of the harbour have oval hulls, see sideAt().
  boat.oval=!boat.parts.some(a=>HULLS[a.shape])
  if(boat.craft==='tug')dropBarge(arena,boat)
  if(boat.moored)boat.push[boat.course.alongZ?'x':'z']+=SHOVE
  if(boat.parts.some(a=>a.rope))boat.parts=boat.parts.filter(a=>!a.rope)
  boat.drift.set(0,0,0)
  boat.moored=false
  boat.loose=true
  boat.free=roam
}
// The line to the barge is let go. From now on it is a boat without an engine.
function dropBarge(arena,tug){
  const load=tug.parts.filter(a=>a.p.x<-17)
  tug.parts=tug.parts.filter(a=>a.p.x>-12)
  tug.radius=tug.s.x*.5+3
  if(load.length){
    const make=crafts.barge,parts=load.map(a=>({...a,p:a.p.clone().setX(a.p.x-BARGE)}))
    const barge=Object.assign(afloat({craft:'barge',parts,size:make.size,beat:tug.beat+1}),{
      index:arena.boats.length,course:null,mass:make.mass,hp:make.hp,maxHp:make.hp,radius:22,clock:0,way:1,pace:0,
      engine:true,afloat:true,loose:true,broken:false,gone:false,unpaid:false,scare:0,rush:1,moored:false,
      free:roam,helm:createHelm(),oval:false,left:arena.time})
    barge.yaw=tug.yaw
    barge.v.copy(tug.v)
    barge.p.copy(offset.set(BARGE,0,0).applyQuaternion(tug.q).add(tug.p))
    barge.q.copy(tug.q)
    arena.boats.push(barge)
    arena.strays.push(barge)
    arena.physics.attach(barge,true)
  }
  tug.hulls=hullBoxes(tug.parts)
  arena.physics.remove(tug)
  arena.physics.attach(tug,true)
}

// The player has left it.
export function abandon(arena,boat){
  boat.left=arena.time
  if(boat.afloat&&boat.body)enlist(arena,boat)
}
// Out of sight a boat goes back to where it belongs: relieve() in fleet-motion.js
// brings a fresh one in on its course, or on its way to the berth.
function takeHome(arena,boat){
  boat.left+=3
  const eye=arena.response?.player?.eye
  if(!boat.engine||eye&&boat.p.distanceToSquared(eye)<AWAY**2||inView(arena,boat.p,4,boat))return
  delist(arena,boat)
  arena.physics.remove(boat)
  arena.strays=arena.strays.filter(o=>o!==boat)
  boat.free=null
  boat.gone=boat.under=true
  boat.sunkAt=-Infinity
}

// Where a point in the space of the boat is in the world, and the other way round.
export const outOf=(boat,p,out=vec())=>out.copy(p).applyQuaternion(boat.q).add(boat.p)
export const into=(boat,p,out=local)=>out.subVectors(p,boat.p).applyQuaternion(turn.copy(boat.q).invert())
