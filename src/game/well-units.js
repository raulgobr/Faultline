import {UP,toVec,vec} from './common.js'
import {release} from './dispatch.js'

// What a gravity well does to the police and the army. Police cars lose the road and fly
// around it with everything else. Upgrades add trucks, and then helicopters: the pilot
// fights for a moment, then his craft tips over and goes round with the rest. What is too
// heavy for that, like a tank, is pinned down for three seconds with a silent gun.
const GRASP=20                // metres
const LIGHT={patrol:0,ambulance:0,works:0,truck:1,engine:1}   // what flies, and from which step of `perks.drag` on
const HEAVY=2                 // the step that it takes for everything else
const PIN=3,QUIET=.25         // seconds that a heavy one is held, and until it may aim again
const DRAW=64                 // m/s² on a helicopter, whose pilot flies against it
const FIGHT=.45               // seconds until he has lost
const TIP=2.5                 // rad/s with which it tips over into the pull
const way=vec(),axis=vec()

const reaches=(arena,u)=>(LIGHT[u.kind]??HEAVY)<=(arena.perks?.drag??0)
// Whether the well carries this one along like any loose car.
export const adrift=(arena,u,well)=>u!==arena.physics.driven&&reaches(arena,u)&&
  (u.failing?!!well.caught?.has(u):!!u.dislodged&&u.kind in LIGHT)

// `well.caught` holds each unit with the time at which it was caught.
export function graspUnits(arena,well,strong,dt){
  const reach=(GRASP*strong)**2,caught=well.caught??=new Map(),before=caught.size
  for(const u of arena.response?.units??[]){
    if(!(u.hp>0)||!u.body||u.aboard||u.kind==='fighter'||!reaches(arena,u)||u.p.distanceToSquared(well.p)>reach)continue
    if(!caught.has(u))caught.set(u,arena.time)
    if(u.kind==='helicopter')drag(arena,u,well.p,caught.get(u),dt)
    else if(!(u.kind in LIGHT))pin(arena,u,caught.get(u))
    else if(!u.dislodged)release(arena,u)
  }
  if(caught.size>before)arena.emit('wellCaught',well.p.clone(),caught.size)
}
function drag(arena,u,p,since,dt){
  if(u.failing)return
  way.subVectors(p,u.p).setY(0)
  if(way.lengthSq()>1)u.v.addScaledVector(way.normalize(),DRAW*dt)
  if(arena.time-since<FIGHT)return
  arena.response.loseControl(u,way)
  u.body.setAngvel(toVec(u.body.angvel()).addScaledVector(axis.crossVectors(UP,way),TIP),true)
}
function pin(arena,u,since){
  const until=since+PIN
  if(arena.time>=until)return
  u.holdUntil=Math.max(u.holdUntil??0,until)
  u.cooldown=Math.max(u.cooldown??0,QUIET)
}
