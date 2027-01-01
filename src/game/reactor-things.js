import {UP,clamp,rot,toVec,vec} from './common.js'
import {charShell} from './car-wreck.js'
import {retireDriver} from './drivers.js'
import {topple} from './disaster-harm.js'
import {heap} from './ruins.js'
import {onLand} from './world.js'

// What the shock wave does to everything that is no house: structures, what stands in
// the streets, and vehicles. Only so many bodies may fly at once. The rest of what
// stood on razed ground is simply gone.
export const SWEPT=98             // metres from the core within which not even a heap stays
const PIECES=2,FLYING=28          // from one structure, and altogether
const LEAST=.25,MOST=26           // tonnes of a member that flies as one piece
const HEAP=26                     // tonnes of a structure from which on it leaves a heap
const TIPPED=9                    // structures outside that fall over
const THROWN=20,LAID=44           // things of the streets that fly, and that fall over
const BURNS=3                     // cars that go up one after the other
const TOSSED=30                   // cars that the wave moves
const SHELLS=52                   // burnt-out ones that lie about afterwards
const SEEN=210                    // metres from the player within which a thing falls like one
const WATCHED=420                 // and a structure
const HARSH=400,FAINT=640         // metres from the core between which ever more lamps and trees stay upright
const way=vec(),v=vec(),spin=vec(),still=vec()

export const outward=(p,o,out=vec())=>{
  out.set(o.x-p.x,0,o.z-p.z)
  return out.lengthSq()>.01?out.normalize():out.set(1,0,0)
}

// What a heap is made of, see ruins.js: the nearer to the core, the blacker it is burnt.
const soot=(color,k)=>[16,8,0].reduce((sum,bits)=>sum|Math.round((color>>bits&255)*(1-k)+[38,33,29][(16-bits)/8]*k)<<bits,0)
export function ashes(n,style,shade,rubbleColor,d){
  const k=clamp(1.25-d/400,0,.85)
  return {index:900+n,style,shade:soot(shade,k),rubbleColor:soot(rubbleColor,k),residential:false}
}

// --- structures -----------------------------------------------------------------
// Some are built far from their own origin, so only their members tell where they are.
export function middleOf(s,out=vec()){
  out.set(0,0,0)
  for(const m of s.members)out.add(m.p)
  return out.divideScalar(Math.max(1,s.members.length))
}
function fling(front,s,m,push){
  const {arena}=front,p=m.p.clone(),q=m.q.clone()
  const parts=m.parts.map(a=>({...a,p:a.p.clone().sub(m.c),coverage:undefined,color:soot(a.color,.7)}))
  outward(front.p,p,way)
  v.copy(way).multiplyScalar(push*arena.range(.5,1.1)).add(arena.scatter(push*.2))
  v.y=Math.abs(v.y)+push*arena.range(.25,.6)
  arena.addRubble({kind:'rubble',active:true,rubble:true,crushed:true,p,q,s:m.s.clone(),hulls:m.hulls,parts,mass:m.mass,
    originTower:s,breakUntil:arena.time+.6},v.clone())
  front.flying++
}
// Nothing of it stands any more.
export function wipe(front,s,push=30){
  const {arena}=front,{structures}=arena,c=middleOf(s)
  let flying=0,mass=0,wide=5
  for(const m of s.members){
    if(!m.standing)continue
    mass+=m.mass
    wide=Math.max(wide,Math.hypot(m.p.x-c.x,m.p.z-c.z)*1.5)
    if(flying<PIECES&&front.flying<FLYING&&!front.full&&m.mass>LEAST&&m.mass<MOST&&arena.random()<.4){
      flying++
      fling(front,s,m,push/Math.max(1,Math.cbrt(m.mass)))
    }
    structures.dismount(m)
  }
  for(const w of [...structures.wrecks])if(w.structure===s)structures.discard(w)
  s.down=true
  s.unpaid=front.unpaid     // whoever has done this answers for what loses its footing here
  if(!front.unpaid)arena.score.destroy(s)
  const d=front.far(c)
  if(mass<HEAP||d<SWEPT)return
  wide=Math.min(wide,46)
  heap(arena,ashes(front.heaps++,2,0x9b9488,0x8f897d,d),'centre',c.setY(0),wide,wide,clamp(mass*.22,6,1500),front.chain)
}
// It tips over, away from the core.
export function tip(front,s){
  if(front.tipped>=TIPPED||front.full||s.down||s.height<5)return false
  const c=middleOf(s)
  if(!front.close(c,WATCHED))return false
  front.tipped++
  s.unpaid=front.unpaid
  front.arena.structures.fell(s,outward(front.p,c,way))
  return true
}

// --- streets ----------------------------------------------------------------------
const tall=o=>o.kind==='lamp'||o.kind==='tree'||o.s.y>2.6
export function sweep(front,o,force,razed){
  const {arena}=front
  if(o.vehicle||o.military||!o.p)return
  outward(front.p,o.p,way)
  if(o.active){
    // Something else has knocked it over before.
    if(razed&&(front.full||arena.random()<.6))arena.remove(o)
    else o.body?.setLinvel(v.copy(way).multiplyScalar(6+18*force).setY(3+8*force),true)
    return
  }
  if(razed){
    if(front.thrown<THROWN&&!front.full&&o.collider&&arena.random()<.3&&topple(arena,o,way,arena.range(14,30))){
      front.thrown++
      lift(arena,o,arena.range(4,13))
    }else arena.remove(o)
    return
  }
  if(!(tall(o)||arena.random()<force))return
  // Nobody sees how it falls over there, only that it is no longer there.
  if(!front.close(o.p,SEEN)){
    const rim=clamp((FAINT-front.far(o.p))/(FAINT-HARSH),0,1)
    if(arena.random()<(o.kind==='tree'?.45:.3)*rim+.6*force)arena.remove(o)
  }else if(front.laid<LAID&&!front.full&&topple(arena,o,way,(3+13*force)*arena.range(.7,1.2)))front.laid++
  // The dust in the wave hides it.
  else if(force>.4)arena.remove(o)
}
function lift(arena,o,up){
  const now=toVec(o.body.linvel())
  now.y+=up
  o.body.setLinvel(now,true)
}

// --- vehicles ---------------------------------------------------------------------
function burnOut(front,car){
  front.shells++
  car.wrecked=true
  car.fuse=undefined
  retireDriver(front.arena,car)
  charShell(car)
}
// Where nobody has seen it fly it lies at once: on its wheels, its side or its roof.
function layShell(front,car,razed){
  const {arena}=front,{s}=car,lie=[0,1,2,2][Math.floor(arena.random()*4)]
  const p=car.p.clone().addScaledVector(way,razed?arena.range(0,9):arena.range(0,1.6))
  if(front.shells>=SHELLS||car.span||car.deck||front.far(p)<SWEPT||!onLand(p.x,p.z,3))return false
  arena.activate(car)
  const {body}=car
  if(!body?.isDynamic())return false
  burnOut(front,car)
  p.y=arena.streetHeight(p)+(lie===1?s.x:s.y)*.5+.05
  const q=rot(0,arena.range(0,6.28),lie*Math.PI/2)
  body.setTranslation(p,false)
  body.setRotation(q,false)
  body.setLinvel(still,false)
  body.setAngvel(still,false)
  body.sleep()
  car.p.copy(p)
  car.q.copy(q)
  return true
}
export function hurl(front,car,force,razed){
  const {arena}=front
  if(car.wrecked&&!razed||!car.p||car===arena.physics.driven)return
  // The list is as old as the blast. Who has left the city since has no body to wake.
  if(!arena.cars.includes(car))return
  outward(front.p,car.p,way)
  // Farther out they are only pushed about.
  const scorched=razed||force>.05
  if(front.pushed>=TOSSED||front.full||!front.close(car.p,razed?WATCHED:SEEN)){
    if((razed||arena.random()<force+.25)&&!(scorched&&layShell(front,car,razed)))arena.remove(car)
    return
  }
  front.pushed++
  force=Math.max(force,.12)
  arena.activate(car)
  if(!car.body)return
  const push=razed?arena.range(17,31):3+15*force
  v.copy(way).multiplyScalar(push)
  v.y=push*arena.range(.22,.5)
  car.body.setLinvel(v.addScaledVector(toVec(car.body.linvel()),.4),true)
  spin.set(way.z,0,-way.x).multiplyScalar(clamp(push*.24,.5,6.5)*arena.range(.6,1.2)).addScaledVector(UP,arena.range(-1.6,1.6))
  car.body.setAngvel(spin,true)
  if(front.unpaid)car.unpaid=true
  // Nobody climbs out of a car on razed ground.
  if(razed)retireDriver(arena,car)
  if((razed||scorched&&arena.random()<force)&&front.burning<BURNS){
    front.burning++
    arena.ignite(car,arena.range(.9,6))
  }else if(razed||scorched&&arena.random()<force)burnOut(front,car)
  else if(force>.3)arena.damageVehicle(car,car.p.clone().addScaledVector(way,-1),way.clone().negate(),.6)
}

// --- afterwards ---------------------------------------------------------------------
// The ground next to the pit stays bare. Large pieces that have come down there go while
// the dust still hides them, unless the player stands beside them.
const LARGE=3,BESIDE=70           // metres
export function bare(arena,p){
  const eye=arena.viewer
  for(const o of [...arena.rubble]){
    if(Math.hypot(o.p.x-p.x,o.p.z-p.z)>SWEPT||Math.max(o.s.x,o.s.y,o.s.z)<LARGE||o===arena.held)continue
    if(!eye||o.p.distanceToSquared(eye)>BESIDE*BESIDE)arena.remove(o)
  }
}
// Counts what is in motion, which is what the solver has to pay for. And heaps of loose
// things tremble for a long time: whatever has hardly moved between two looks goes to
// sleep. Nothing in free fall is that slow twice.
const COUNT=4,CALM=3,DROWSY=.5**2 // steps between two counts, counts between two looks, and a speed
export class Rest{
  constructor(arena){
    this.arena=arena
    this.still=new Set()
    this.turn=0
    this.awake=0
  }
  step(){
    if(++this.turn%COUNT)return
    const {still}=this,look=this.turn/COUNT%CALM===0
    let awake=0
    for(const o of this.arena.active){
      const {body}=o
      if(!body||body.isSleeping()){if(look)still.delete(o);continue}
      awake++
      if(!look||o.vehicle||o.submerged)continue
      const v=body.linvel(),w=body.angvel()
      if(v.x*v.x+v.y*v.y+v.z*v.z>DROWSY||w.x*w.x+w.y*w.y+w.z*w.z>DROWSY)still.delete(o)
      else if(still.has(o)){still.delete(o);body.sleep()}
      else still.add(o)
    }
    this.awake=awake
  }
}
