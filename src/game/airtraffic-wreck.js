import {UP,clamp,placed,rot,vec} from './common.js'
import {TYPES} from './airliner-types.js'
import {breakUp} from './steelwork-fall.js'
import {rupture} from './steelwork-fire.js'

// An airliner that is broken belongs to steelwork.js: the pieces of makeAirliner become
// members that hold each other. On its wheels it is a structure that stands, with legs
// that give way. In the air, or at speed, it is one falling body.
const HARD=1.6           // m/s that a landing wing loses at once, and pieces with it
const POINTS={bizjet:1500,regional:2500,narrow:5000,freighter:8000,wide:9000,heavy:14000}
export const pointsOf=type=>POINTS[type]
// How much more than any other wreck it alarms the police, see response.js.
const ALARM={bizjet:20,regional:70,narrow:170,freighter:130,wide:300,heavy:460}
export const alarmOf=type=>ALARM[type]

// The box of a wing lies along its sweep.
function wingBox(t,side){
  const {span,long,r,wing:{root,y,tip},propellers}=t,half=span*.5-r*.6
  return {p:vec(side*(r*.6+half*.5),(y+tip)*.5,root+long*.105+(propellers?0:half*.24)),s:vec(half*1.06,.6,long*.112),
    q:rot(0,propellers?0:-side*.42,side*Math.atan2(tip-y,half))}
}
const sideOf=x=>x<0?'L':'R'
// `legs`: with the wheels out. `only`, `without`: one wing alone, or everything but it.
export function membersOf(plane,{legs=true,only=null,without=null}={}){
  const t=TYPES[plane.type],list=[],mains=[],rate=clamp(Math.cbrt(plane.mass/66),.5,1.35),rear=t.engines[0][2]>0
  if(legs&&!only)for(const g of plane.gear){
    const id='leg-'+g.id
    list.push({id,parts:placed(g.parts,g.at),hulls:[{p:vec(g.at.x,g.at.y*.5,g.at.z),s:vec(g.wheel*2.4,g.at.y,g.wheel*2.6)}],mass:plane.mass*.012,hp:30+9*Math.sqrt(plane.mass),joint:.5})
    if(g.id!=='nose')mains.push(id)
  }
  const hold={
    middle:{on:mains,needs:mains.length>2?3:2},front:{on:mains.length?['middle','leg-nose']:['middle'],needs:mains.length?2:1},
    nose:{on:['front']},rear:{on:['middle']},tail:{on:['rear']},wingL:{on:['middle']},wingR:{on:['middle']}
  }
  let n=0
  for(const a of plane.pieces){
    const side=sideOf(a.at.x),engine=a.name==='engine',wing='wing'+side
    if((engine||a.name.startsWith('wing'))&&!rear&&(only?wing!==only:wing===without))continue
    if(only&&a.name!==only&&!engine)continue
    if(a.name===without)continue
    const parts=placed(a.parts,a.at),near=(list,close)=>list.filter(g=>sideOf(g.at.x)===side&&close(g))
    if(engine)for(const g of near(plane.fans,g=>Math.abs(g.at.x-a.at.x)<.3))parts.push(...placed(g.parts,g.at))
    else if(a.name===wing)for(const g of near(plane.flaps,()=>true))parts.push(...placed(g.parts,g.at))
    const own=engine?{on:only===wing||!rear?[wing]:['rear']}:only?{}:hold[a.name]
    list.push({id:engine?'engine'+n++:a.name,parts,inside:placed(a.inside,a.at),whole:true,hulls:[a.name===wing?wingBox(t,side==='L'?-1:1):{p:a.at,s:a.s}],mass:a.mass,fuel:a.fuel*rate,joint:1,...own})
  }
  return list
}
const define=(plane,how)=>({name:plane.name,category:'aircraft',craft:'airliner',x:plane.p.x,y:plane.p.y,z:plane.p.z,yaw:yawOf(plane),members:membersOf(plane,how)})
const nose=vec()
export const headingOf=(plane,out=vec())=>out.set(0,0,-1).applyQuaternion(plane.q)
function yawOf(plane){
  headingOf(plane,nose)
  return Math.atan2(-nose.x,-nose.z)
}

// It stays on its wheels, and from now on takes damage like a crane or a tank.
export function settle(arena,plane){return arena.structures.add(define(plane,{}))}
// One body with the speed `v` and the spin `w`.
export function fall(arena,plane,v,w,how){
  const s=arena.structures.drop(define(plane,how),{p:plane.p.clone(),q:plane.q.clone(),v:v.clone(),w:w.clone()})
  // The solver counts from the centre of mass.
  s.p.add(s.com.clone().applyQuaternion(plane.q))
  s.body.setTranslation(s.p,true)
  return s
}
// Which wing a hit at `p` belongs to, or null.
export function wingAt(plane,p){
  if(!p)return null
  nose.copy(p).sub(plane.p).applyQuaternion(plane.q.clone().conjugate())
  const t=TYPES[plane.type]
  return Math.abs(nose.x)>t.r*1.2&&nose.z<t.long*.3?'wing'+sideOf(nose.x):null
}

// The end of a flight or of a run at speed: the hull tears and the tanks go up.
export function smash(arena,w,p,parts){
  const {structures:sys}=arena
  if(!w.body)return
  for(const m of w.members)if(m.fuel&&!m.doomed)rupture(sys,m,p,arena.range(.05,.6))
  breakUp(sys,w,p,parts)
}
export const slowed=(v,before)=>v.distanceTo(before)>HARD*5
// Everything that is left of it leaves the field on lorries.
export function clearAway(arena,structure){
  const {structures:sys}=arena
  for(const w of [...sys.wrecks])if(w.structure===structure)sys.discard(w)
  for(const m of structure.members)if(m.standing)sys.dismount(m)
}
export {UP}
