import {MAT,UP,clamp,quat,toVec,vec} from './common.js'
import {gravity} from './physics.js'
import {boxAround,flat,makeMember,reachOf,sliceOf} from './steelwork-model.js'
import {blame} from './score.js'
import {parting,slide,watchParting} from './steelwork-parting.js'
import {rupture} from './steelwork-fire.js'
import {struck} from './steelwork-damage.js'
import {crushCar} from './tank-ram.js'
import {footOf,herald,pancake,sag} from './steelwork-pancake.js'

// How a structure comes down. Whatever has lost its hold and hangs together falls
// in one piece, as one body. If something still stands under one side of it, it
// tips over that edge like a tree: slowly at first, with the moment of inertia of
// all its members, and with the speed of its far end when it lets go of the edge.
// A hard landing breaks it where its members meet.

const MOST=64           // bodies of broken structures at a time
const LET_GO=.5         // radians that it turns on its edge before it slides off
const SQUAT=.42         // radians that the middle of a piece may lie behind the edge
const SOFT=5            // m/s of a landing that breaks nothing
const STURDY=26         // kJ that every joint withstands
const STUB=.9           // metres, shorter ends of a cut member are lost
const FOOT=1.5          // metres that stay at most of a trunk that crumbles, or its load would stand on it
const CRUMB=.4          // tonnes, lighter pieces are ordinary rubble
const LIMP=14           // metres, a wire longer than that comes down in lengths
const FLATTENS=3        // m/s and times its weight, from which a car goes flat under a piece
const SNAPS=.11         // radians of lean at which a tower with `snaps` breaks in the air
const spare=vec(),world=vec(),turn=quat()

const toWorld=(s,p)=>p.clone().applyQuaternion(s.q).add(s.p)
export const toFrame=(s,p)=>p.clone().sub(s.p).applyQuaternion(turn.copy(s.q).invert())
const volume=s=>s.x*s.y*s.z
// The model of a whole thing is empty from afar and throws the shadow close by,
// where the plain pieces behind it are not drawn.
const shades=a=>a.whole||!flat(a)&&a.mat!==MAT.GLASS&&a.mat!==MAT.GLOW

// Members that have no way to the ground any more. Two that only hold each other
// up are not held.
export function unsupported(s){
  const held=new Set()
  let grown=true
  while(grown){
    grown=false
    for(const m of s.members){
      if(!m.standing||held.has(m))continue
      let count=0
      for(const o of m.on)if(held.has(o))count++
      if(m.on.length?count<m.needs:!m.footed)continue
      held.add(m)
      grown=true
    }
  }
  return s.members.filter(m=>m.standing&&!held.has(m))
}

// Members that fall together: those that are joined, directly or through others.
export function groups(loose){
  const left=new Set(loose),list=[]
  for(const first of loose){
    if(!left.delete(first))continue
    const group=[first]
    for(const m of group)for(const near of [m.on,m.holds])for(const o of near){
      if(left.has(o)&&m.joint>0&&o.joint>0&&left.delete(o))group.push(o)
    }
    list.push(group)
  }
  return list
}

// A member that was cut through at `p`. The end that is held stays as a stump, the
// other end falls with what it carried. Broad members come off as they are, and what
// is left of one that was cut before, and those that lie on something else: their
// stump would hang in the air.
export function cutUp(sys,m,p){
  // In one piece with what they carry, such feet would go on holding it up.
  if(m.crumbles===true)return divide(sys,m,0,Infinity)
  if(m.whole||!slender(m)||m.cuts>1)return divide(sys,m,0,0)
  const start=m.c.dot(m.axis)-m.long*.5,at=clamp(toFrame(m.structure,p).dot(m.axis)-start,0,m.long)
  const gap=clamp(.2+.04*m.long,.3,1.3)*.5
  if(!m.crumbles)return divide(sys,m,at-gap,at+gap)
  return divide(sys,m,Math.min(at-gap,FOOT),Math.max(at+gap,m.long-m.crumbles))
}
function slender(m){
  const wide=[m.s.x,m.s.y,m.s.z].sort((a,b)=>b-a)
  return m.shapes.some(h=>h.round)||wide[0]>wide[1]*1.7
}
// Takes the length between `low` and `high` out of a member, measured from the end
// that is held. Returns the loose end, if there is any.
export function divide(sys,m,low,high,look=a=>a){
  const s=m.structure,stump=low>STUB&&sliceOf(m,0,low),whole=high<=0,rest=whole||m.long-high>STUB&&sliceOf(m,high,m.long)
  sys.dismount(m)
  if(stump){
    const foot=makeMember(s,look({...stump,fuel:0}))
    for(const o of m.on)o.holds.push(foot)
    Object.assign(foot,{on:m.on,footed:m.footed,needs:m.needs,axis:m.axis,long:low,cuts:m.cuts+1})
    s.members.push(foot)
    s.ids.set(foot.id,foot)
    sys.arena.physics.mountBridge(foot)
    m.stump=foot
  }
  if(!rest)return null
  if(whole){
    m.parts=look(m).parts
    // A fire in the tank has burnt what is inside as well.
    if(m.inside)m.inside=look({parts:m.inside}).parts
    return m
  }
  const top=makeMember(s,look({...rest,id:m.id}))
  Object.assign(top,{holds:m.holds,axis:m.axis,long:m.long-high,standing:false,fallen:true,stump:m.stump})
  for(const o of top.holds)o.on[o.on.indexOf(m)]=top
  s.members[s.members.indexOf(m)]=top
  s.ids.set(m.id,top)
  return top
}

// The place where one member rests on another, and how far that reaches along n.
function seat(m,o){
  const p=spare.copy(m.c).sub(o.c).applyQuaternion(turn.copy(o.box.q).invert())
  p.set(clamp(p.x,-o.s.x*.5,o.s.x*.5),clamp(p.y,-o.s.y*.5,o.s.y*.5),clamp(p.z,-o.s.z*.5,o.s.z*.5))
  return {o,m,p:p.clone().applyQuaternion(o.box.q).add(o.c)}
}
function restsOf(group,way){
  const inside=new Set(group),bearing=[],lost=[]
  for(const m of group){
    if(way&&!m.on.length&&!m.stump)bearing.push({o:GROUND,m,p:m.c.clone().addScaledVector(UP,-reachOf(m.box,UP))})
    if(m.stump?.standing)bearing.push({o:m.stump,m,p:m.stump.c.clone().addScaledVector(m.stump.axis,m.stump.long*.5)})
    for(const o of m.on)if(!inside.has(o))(o.standing?bearing:lost).push(seat(m,o))
  }
  return {bearing,lost}
}
// The ground itself, as something that still stands under a piece.
const GROUND={standing:true}
const mean=list=>list.reduce((sum,a)=>sum.add(a.p),vec()).divideScalar(list.length)
const level=v=>v.setY(0)

// Where it goes: towards the supports that are gone, or to the side where it was hit.
function heading(sys,s,{bearing,lost},{p,dir,way}){
  if(way)return way.clone().applyQuaternion(turn.copy(s.q).invert()).setY(0).normalize()
  const from=mean(bearing),there=lost.length?level(mean(lost).sub(from)):vec()
  if(there.length()<.4&&p)level(there.copy(toFrame(s,p)).sub(from))
  if(there.length()<.25&&dir)level(there.copy(dir).negate().applyQuaternion(turn.copy(s.q).invert()))
  if(there.length()<.05)there.copy(sys.arena.scatter(1).setY(0))
  return there.lengthSq()>0?there.normalize():vec(1)
}

// The edge that a loose group turns on, or null if it simply drops.
function hingeOf(sys,s,w,cause){
  // One bay of a long hall: its neighbours would hold it in the air, so it goes straight down.
  if(s.def.drops&&!cause.way)return null
  const rests=restsOf(w.members,cause.way)
  if(!rests.bearing.length)return null
  const dir=heading(sys,s,rests,cause)
  let best=null,most=-Infinity
  for(const b of rests.bearing){
    const lip=Math.min(reachOf((b.o.box??b.m.box),dir),reachOf(b.m.box,dir)),far=b.p.dot(dir)+lip
    if(far>most){most=far;best={p:b.p.clone().addScaledVector(dir,lip),o:b.o}}
  }
  const axis=vec().crossVectors(UP,dir),arm=w.com.clone().sub(best.p)
  const along=arm.dot(dir),d=Math.hypot(along,arm.y),angle=Math.atan2(along,arm.y)
  let inertia=0
  for(const m of w.members){
    const a=reachOf(m.box,dir)*2,b=reachOf(m.box,UP)*2,r=vec().subVectors(m.c,best.p)
    inertia+=m.mass*((a*a+b*b)/12+r.dot(dir)**2+r.y*r.y)
  }
  const pull=w.mass*gravity*d/inertia
  // The foot crumbles from the side of the hit, so a tall piece leans over the edge
  // from the start. A squat one stays level and drops.
  if(angle< -SQUAT&&!cause.way)return null
  return {base:best.o,at:toWorld(s,best.p),dir:dir.applyQuaternion(s.q),axis:axis.applyQuaternion(s.q),pull,
    lean:Math.max(0,.05-angle),spin:.02,from:angle,until:sys.arena.time+9}
}

// --- bodies ---------------------------------------------------------------------
export function wreckOf(s,members){
  let mass=0
  const com=vec(),hulls=[],parts=[]
  for(const m of members){mass+=m.mass;com.addScaledVector(m.c,m.mass)}
  com.divideScalar(mass)
  for(const m of members){
    const shapes=members.length>1&&m.lumps||m.shapes,bulk=shapes.reduce((sum,h)=>sum+volume(h.s),0)
    for(const h of shapes)hulls.push({p:h.p.clone().sub(com),s:h.s,q:h.q,weight:m.mass*volume(h.s)/bulk})
    for(const list of [m.parts,m.marks??[],m.inside??[]])for(const a of list)parts.push({...a,p:a.p.clone().sub(com)})
  }
  // A ladder that nobody runs into while it stands has no hull. Without one it would fall
  // as a thing without any size, and whoever looks for what is near it never comes back.
  if(!hulls.length){
    const {p,s:size,q}=boxAround(parts)
    hulls.push({p,s:size,q,weight:mass})
  }
  return {kind:'structure',structure:s,members,rubble:true,crushed:true,active:true,originTower:s,
    p:vec(),q:quat(),s:boxAround(hulls).s,com,mass,hulls,parts,casters:parts.filter(shades),hinge:null,wear:0}
}
export function launch(sys,w,p,q,v,spin){
  const {arena}=sys
  w.p.copy(p)
  w.q.copy(q)
  w.unpaid=!!arena.unpaid
  w.born=arena.time
  w.armAt=arena.time+.22
  const body=arena.physics.attach(w)
  if(w.structure.def.drops)slide(w)
  body.setLinearDamping(.02)
  body.setAngularDamping(.12)
  body.setLinvel(v,true)
  body.setAngvel(spin,true)
  arena.objects.push(w)
  arena.active.add(w)
  sys.wrecks.add(w)
  for(const m of w.members)m.wreck=w
  return w
}
// Small stuff joins the rubble of the city, which has a budget of its own. As one
// stiff rod a wire would prop up the mast that falls with it.
function crumble(sys,w,p,q,v,spin){
  const {arena}=sys,[first]=w.members
  for(const m of w.members)m.wreck=null
  if(w.members.length===1&&first.long>LIMP){
    for(const members of slices(w,Math.ceil(first.long/LIMP))){
      const a=wreckOf(w.structure,members)
      crumble(sys,a,a.com.clone().sub(w.com).applyQuaternion(q).add(p),q,v.clone(),arena.scatter(.4))
    }
    return
  }
  arena.addRubble({kind:'rubble',active:true,rubble:true,crushed:true,p:p.clone(),q:q.clone(),s:w.s,hulls:w.hulls,parts:w.parts,mass:w.mass,
    originTower:w.structure,breakUntil:arena.time+.3},v,spin)
}
// How many more pieces there may be. Older ones make room: of those that have come to
// rest the one that is farthest away.
function roomFor(sys,wanted=1){
  const {wrecks,arena}=sys,{viewer}=arena
  while(wrecks.size+wanted>MOST){
    let last=null,far=-1
    for(const w of wrecks){
      if(!w.resting)continue
      const d=viewer?w.p.distanceToSquared(viewer):-w.born
      if(d>far||!last){far=d;last=w}
    }
    if(!last)break
    sys.discard(last)
  }
  return MOST-wrecks.size
}

// What stays where `m` was shows its torn end.
function bare(m){
  for(const list of [m.on,m.holds])for(const o of list)if(o.standing&&o.inside){
    o.parts=[...o.parts,...o.inside]
    o.inside=null
  }
}
// Everything in `s` that is without a hold starts to fall. `cause` says where it
// was hit (p, dir) or which way it has to go (way).
export function giveWay(sys,s,cause,cut=null){
  const loose=unsupported(s)
  if(cut)loose.push(cut)
  if(!loose.length)return []
  const {arena}=sys
  for(const m of loose){
    if(m.standing)sys.dismount(m)
    bare(m)
    // The one that was hit has already been heard. Of the others only those tell that
    // let something out.
    if(m.burst&&m!==cut)arena.emit('steelBreak',toWorld(s,m.c),clamp(Math.sqrt(m.mass)*.5,.8,8),cause.dir??UP,m)
  }
  const fallen=[]
  for(const group of groups(loose)){
    const w=wreckOf(s,group),p=toWorld(s,w.com)
    if(w.mass<CRUMB||roomFor(sys)<1&&w.mass<CRUMB*20){crumble(sys,w,p,s.q,vec(),arena.scatter(.5));continue}
    fallen.push(w)
    w.hinge=hingeOf(sys,s,w,cause)
    // Half a degree is enough to jam a wide floor between its neighbours.
    launch(sys,w,p,s.q,vec(),w.hinge||s.def.drops?vec():arena.scatter(.05))
    if(w.hinge)w.body.setGravityScale(0,true)
    watchParting(sys,w)
    if(s.def.snaps)herald(sys,w,p)
    if(w.mass>4)arena.emit('steelGroan',p.clone(),clamp(Math.cbrt(w.mass),1.5,10),w.hinge?.dir??UP,w)
  }
  return fallen
}

// A whole structure that comes from somewhere else: a wagon that has left its track, a
// machine that was shot down.
export function dropped(sys,s,{p,q=s.q,v=vec(),w:spin=vec()}){
  for(const m of s.members)Object.assign(m,{standing:false,fallen:true})
  roomFor(sys)
  const w=wreckOf(s,s.members)
  return launch(sys,w,p,q,v,spin)
}

function letGo(w){
  if(!w.hinge)return
  w.hinge=null
  w.body?.setGravityScale(1,true)
}
export {letGo}

// One step of a piece that turns on an edge. The solver still sees a free body, so
// it meets everything in its way.
function swing(sys,w,dt){
  const h=w.hinge,arm=spare.subVectors(w.p,h.at),angle=Math.atan2(arm.dot(h.dir),arm.y)
  const {arena}=sys
  if(!h.base.standing||angle-h.from>LET_GO&&angle>.3||arena.time>h.until||w===arena.held||arena.wells.length&&near(arena.wells,w))return letGo(w)
  const {snaps}=w.structure.def
  if(snaps&&angle-h.from>SNAPS&&w.members.length>snaps*3)return snap(sys,w,snaps)
  h.spin+=h.pull*Math.sin(angle+h.lean)*dt
  w.body.setAngvel(world.copy(h.axis).multiplyScalar(h.spin),true)
  w.body.setLinvel(world.cross(arm),true)
}
// A tower breaks in the air as soon as it leans, and its foot gives way.
function snap(sys,w,count){
  const foot=footOf(w)
  if(!breakUp(sys,w,w.hinge.at.clone(),count,true))return letGo(w)
  if(foot?.wreck)pancake(sys,foot.wreck)
}
const near=(wells,w)=>wells.some(a=>a.p.distanceToSquared(w.p)<37*37)

export function advanceWrecks(sys,dt){
  const {wrecks,arena}=sys
  for(const w of wrecks){
    // The city lets go of what lies in the sea or was thrown out of it.
    if(!w.body||!arena.active.has(w)){wrecks.delete(w);continue}
    if(w.hinge)swing(sys,w,dt)
    else if(w.structure.def.snaps)sag(sys,w,dt)
    if(w.parting)parting(w,(m,o,p,speed)=>struck(sys,m,o,p,UP,speed,.5*o.mass*speed*speed))
  }
}

// --- breaking -------------------------------------------------------------------
// Seeds as far from each other as they can be. Each one collects its neighbours, so
// that every piece hangs together.
function piecesOf(w,p,count){
  const local=spare.copy(p).sub(w.p).applyQuaternion(turn.copy(w.q).invert()).add(w.com)
  const {members}=w,away=members.map(m=>m.c.distanceToSquared(local)),seeds=[away.indexOf(Math.min(...away))]
  const gap=members.map(m=>m.c.distanceToSquared(members[seeds[0]].c))
  while(seeds.length<count){
    const far=gap.indexOf(Math.max(...gap))
    seeds.push(far)
    members.forEach((m,i)=>{gap[i]=Math.min(gap[i],m.c.distanceToSquared(members[far].c))})
  }
  const lists=seeds.map(i=>[members[i]]),left=new Set(members)
  for(const [m] of lists)left.delete(m)
  for(let step=0,grown=true;grown;step++){
    grown=false
    for(const list of lists){
      const m=list[step]
      if(m===undefined)continue
      grown=true
      for(const o of [...m.on,...m.holds])if(left.delete(o))list.push(o)
    }
  }
  // Whatever only touched the rest stays with the first piece.
  for(const m of left)lists[0].push(m)
  return lists
}
function slices(w,count){
  const [m]=w.members,list=[]
  for(let i=0;i<count;i++){
    const a=sliceOf(m,m.long*i/count,m.long*(i+1)/count)
    if(a)list.push([Object.assign(makeMember(w.structure,a),{standing:false,axis:m.axis,long:m.long/count})])
  }
  return list
}

// A piece breaks up where it struck. The part that touched has lost its speed, the
// rest goes on as before.
// `aloft`: it does so before it has touched the ground.
export function breakUp(sys,w,p,hard,aloft=false){
  const {arena}=sys,room=roomFor(sys,hard)+1
  if(!w.body)return false
  const [m]=w.members,single=w.members.length===1
  if(single&&(!w.members[0].brittle||m.long<4.5))return false
  const count=Math.min(room,hard,single?Math.max(2,Math.floor(m.long/5)):w.members.length)
  if(count<2)return false
  // Columns between two floors do not survive it, and the floors come down on each other.
  const firm=w.members.filter(a=>a.crumbles!==true),soft=firm.length>0&&firm.length<w.members.length
  const lists=single?slices(w,count):soft?groups(firm):piecesOf(w,p,count)
  if(lists.length<2&&!soft)return false
  letGo(w)
  const s=w.structure,after={v:toVec(w.body.linvel()),w:toVec(w.body.angvel())}
  const before=w.beforeV?{v:toVec(w.beforeV),w:toVec(w.beforeW)}:after,{p:at,q,com}=w
  sys.discard(w)
  blame(arena,w.unpaid,()=>lists.forEach((members,i)=>{
    const piece=wreckOf(s,members),arm=piece.com.clone().sub(com).applyQuaternion(q),{v,w:spin}=i||single?before:after
    const speed=vec().crossVectors(spin,arm).add(v).add(arena.scatter(.4)),pose=arm.add(at)
    const roll=spin.clone().multiplyScalar(.8).add(arena.scatter(.12))
    if(piece.mass<CRUMB)crumble(sys,piece,pose,q,speed,roll)
    else launch(sys,piece,pose,q,speed,roll)
    if(aloft&&piece.body)watchParting(sys,piece)
  }))
  if(soft)for(const a of w.members)if(a.crumbles===true){
    a.wreck=null
    arena.emit('steelBreak',a.c.clone().sub(com).applyQuaternion(q).add(at),clamp(Math.sqrt(a.mass)*.6,1,9),UP,a)
  }
  arena.emit('steelBreak',p.clone(),clamp(Math.sqrt(w.mass)*.35,1,9),UP,m)
  return true
}

// How fast the place `p` of a piece came down before the contact.
function fallsWith(w,p){
  if(!w.beforeV)return 0
  return -spare.copy(w.beforeW).cross(world.subVectors(p,w.p)).add(w.beforeV).y
}
// What a landing does to the piece itself and to a car under it.
export function landed(sys,w,other,p,speed,energy){
  const {arena}=sys
  // Only a tower of floors and the roof of a hall break on what still stands below them.
  const own=other.structure===w.structure&&other.standing,{snaps,drops}=w.structure.def
  if(arena.time<w.armAt||own&&(!snaps&&!drops||w.hinge))return
  if(w.hinge&&(other.mass>w.mass*.02||!other.mass))letGo(w)
  if(other.vehicle&&w.mass>other.mass*FLATTENS&&fallsWith(w,p)>FLATTENS)blame(arena,w.unpaid,()=>crushCar(arena,other))
  // Something light in the way breaks, and not what falls on it.
  if(other.kind==='structure')energy*=other.mass/(w.mass+other.mass)
  if(speed<SOFT||energy<STURDY*w.members[0].joint)return
  for(const m of w.members)if(m.fuel)rupture(sys,m,p,.03)
  if(snaps&&w.members.length>1&&pancake(sys,w))return
  breakUp(sys,w,p,2+Math.floor(clamp(speed/9,0,2)))
}
