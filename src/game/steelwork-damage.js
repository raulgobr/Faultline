import {MAT,UP,clamp,distanceToBox,part,quat,vec} from './common.js'
import {blame} from './score.js'
import {breakUp,cutUp,giveWay,landed,letGo,toFrame} from './steelwork-fall.js'
import {burning,rupture} from './steelwork-fire.js'
import {isTimber,splinters} from './timber.js'

// What a structure takes from the tools, from blasts and from whatever runs into it.
// Every amount is in the unit of the strength of a member: an explosive bolt does 100
// to what it hits, a lattice leg of ten tonnes withstands 103 and a concrete shaft of
// two hundred tonnes 323.

const POWER={cut:14,round:8,shell:40,heavy:26,light:1.4}
// Axe, saw and sword, per unit of the energy in melee.js.
const BLADE=2.6
const BOLT=9.65          // metres, the blast of an explosive bolt
// A burning car next to a crane is not a bomb. Tonnes, and its share.
const LIGHT=6,MILD=.3
const PIT=5              // marks on one member
const local=vec(),near=vec(),turn=quat(),face=vec(0,0,1)

// --- marks ----------------------------------------------------------------------
// The trace of a hit lies on the member and falls with it.
function mark(m,p,n,size){
  m.marks??=[]
  if(m.marks.length>=PIT||size<.1)return
  const s=m.structure,q=quat().setFromUnitVectors(face,near.copy(n).applyQuaternion(turn.copy(s.q).invert()))
  const at=toFrame(s,p)
  m.marks.push({...part(at.x,at.y,at.z,size*1.5,size,.06,m.brittle?0x554c43:0x1f1d1b,MAT.WALL,q,'rock'),cosmetic:true})
  s.revision++
}

// --- losing a member ---------------------------------------------------------------
function lose(sys,m,p,dir){
  const {arena}=sys,s=m.structure
  if(!m.cuts)arena.award(p,Math.round(30+6*Math.sqrt(m.mass)),'structure')
  arena.emit('steelBreak',p.clone(),clamp(Math.sqrt(m.mass)*.6,1,9),dir??UP,m)
  // What holds fuel is still there for a moment, and then goes up as a whole.
  if(m.fuel)return rupture(sys,m,p)
  const top=cutUp(sys,m,p)
  chips(arena,m,p,dir)
  giveWay(sys,s,{p,dir},top)
  tell(sys,s)
}
// Half of its weight on the ground makes a structure a loss, for score and stars.
export function tell(sys,s){
  if(s.down)return
  let mass=0
  for(const m of s.members)if(m.standing)mass+=m.mass
  if(mass>s.mass*.5)return
  s.down=true
  const {arena}=sys
  if(arena.unpaid)return
  arena.award(s.p.clone().setY(s.p.y+s.height*.5),Math.round(300+9*Math.sqrt(s.mass)),'structure')
  arena.score.destroy(s)
}
function chips(arena,m,p,dir){
  if(isTimber(m))return splinters(arena,m,p,dir)
  const color=m.parts[0]?.color??0x8a8c8e,count=clamp(Math.round(Math.sqrt(m.mass)*.6),2,5)
  for(let i=0;i<count;i++){
    const s=m.brittle?vec(arena.range(.4,1.4),arena.range(.2,.7),arena.range(.4,1.1)):vec(arena.range(.1,.2),arena.range(.5,1.8),arena.range(.1,.2))
    const v=arena.scatter(arena.range(2,6)).addScaledVector(dir??UP,2)
    v.y=Math.abs(v.y)
    arena.addRubble({kind:'rubble',active:true,rubble:true,crushed:true,p:p.clone().addScaledVector(v,.12),q:quat(),s,
      parts:[part(0,0,0,s.x,s.y,s.z,color,m.brittle?MAT.WALL:MAT.METAL,quat(),m.brittle?i%2?'slabA':'slabB':'box')],
      originTower:m.structure,breakUntil:arena.time+.3},v)
  }
}

// `amount` of damage at `p` in the direction `dir`. True if the member gave way.
export function strike(sys,m,amount,p=m.p,dir=null,n=null){
  if(!m||!(amount>0))return false
  if(!m.standing){
    if(m.body||m.wreck?.body)wear(sys,m.body?m:m.wreck,amount,p)
    return false
  }
  if(m.doomed)return false
  m.structure.unpaid=!!sys.arena.unpaid
  m.hp-=amount
  if(m.hp>0){
    mark(m,p,n??dir?.clone().negate()??UP,clamp(amount*.012,0,1.1))
    if(m.fuel)burning(sys,m,p,n??dir?.clone().negate()??UP)
    return false
  }
  m.hp=0
  lose(sys,m,p,dir)
  return true
}
// Pieces on the ground can be cut up further.
function wear(sys,w,amount,p){
  w.wear+=amount
  if(w.wear<50+14*Math.sqrt(w.mass/w.members.length))return
  w.wear=0
  if(breakUp(sys,w,p,2)||w.mass>12||!w.body)return
  sys.arena.emit('steelBreak',p.clone(),clamp(Math.sqrt(w.mass),1,4),UP,w.members[0])
  sys.scrap(w,p)
}

// --- the tools ---------------------------------------------------------------------
export function shot(sys,hit,type,dir,share=1){
  const {obj,p}=hit,amount=(POWER[type]??type)*share
  if(!obj.standing){
    const {body}=obj
    if(!body)return false
    body.applyImpulseAtPoint(dir.clone().multiplyScalar(Math.min(6,obj.mass*3)*share),p,true)
    wear(sys,obj,amount,p)
    return true
  }
  return strike(sys,obj,amount,p,dir,hit.normal?.lengthSq()>.1?hit.normal:null)
}
export function blade(sys,hit,energy,dir){
  return shot(sys,hit,BLADE*energy,dir)
}

// The point of a member that is nearest to `p`.
export function gapTo(m,p,at){
  const s=m.structure
  let least=Infinity
  local.copy(p).sub(s.p).applyQuaternion(turn.copy(s.q).invert())
  for(const h of m.shapes){
    near.copy(local).sub(h.p).applyQuaternion(turn.copy(h.q).invert())
    const d=distanceToBox(near,ZERO,h.s)
    if(d>=least)continue
    least=d
    at.set(clamp(near.x,-h.s.x*.5,h.s.x*.5),clamp(near.y,-h.s.y*.5,h.s.y*.5),clamp(near.z,-h.s.z*.5,h.s.z*.5))
      .applyQuaternion(h.q).add(h.p)
  }
  at.applyQuaternion(s.q).add(s.p)
  return least
}
const ZERO=vec()
function reached(sys,p,radius,visit){
  for(const s of sys.list){
    if((s.p.x-p.x)**2+(s.p.z-p.z)**2>(radius+s.radius)**2||p.y-radius>s.p.y+s.height)continue
    // Members come and go while a structure falls apart.
    for(const m of s.members.slice())if(m.standing)visit(m)
  }
}
export function blast(sys,p,radius,strength=1,source=null,hit=null){
  const {arena}=sys,at=vec()
  const mild=source?.vehicle&&!(source.thrown>0)&&source.mass<LIGHT?MILD:1
  const full=100*radius/BOLT*strength*mild
  if(hit?.obj?.kind==='structure'&&!hit.obj.standing&&hit.obj.body)wear(sys,hit.obj,full,p)
  reached(sys,p,radius,m=>{
    // Fuel takes the heat of a burst tank, not its pressure: see steelwork-fire.js.
    if(m.fuel&&source?.kind==='structure')return
    const d=hit?.obj===m?0:gapTo(m,p,at)
    if(d>=radius)return
    const power=full*(1-d/radius)**1.4
    if(power<1)return
    const out=d?p.clone().sub(at):vec().copy(hit?.normal??UP)
    if(out.lengthSq()<1e-4)out.copy(UP)
    out.normalize()
    strike(sys,m,power,d?at.clone():p,out.clone().negate(),out)
  })
}
// A gravity well tears at everything around it.
export function pull(sys,p,radius){
  const at=vec()
  reached(sys,p,radius,m=>{
    const d=gapTo(m,p,at)
    if(d<radius)strike(sys,m,42*(1-d/radius)+6,at.clone(),at.clone().sub(p).normalize())
  })
  for(const w of sys.wrecks)letGo(w)
}

// --- impacts -----------------------------------------------------------------------
// Something has run into a member, or a piece of a structure has landed on something.
// `energy` in kJ. A lorry leaves a dent, a house or a tank takes the leg away.
export function struck(sys,m,other,p,normal,speed,energy){
  const {arena}=sys
  if(m.rubble){
    // What stands gives way first. Then it is clear how much speed the piece has left.
    // The parts of a bridge stand as well, but they belong to the bridge, see bridgeImpact().
    if(other.standing&&other.kind==='structure')struck(sys,other,m,p,normal.clone().negate(),speed,energy)
    return m.body&&landed(sys,m,other,p,speed,energy)
  }
  if(!m.standing||energy<40||speed<2.5)return
  // What has just come out of its frame leaves the rest of it alone.
  if((other.structure??other.originTower)===m.structure&&(other.armAt??other.breakUntil)>arena.time)return
  if(m.struckBy===other&&m.struckUntil>arena.time)return
  m.struckBy=other
  m.struckUntil=arena.time+.2
  const amount=Math.sqrt(energy)*2.3
  if(blame(arena,other.unpaid&&!(other.thrown>0),()=>strike(sys,m,amount,p,normal.clone().negate(),normal)))carryOn(other,m)
}
// For the solver a standing member is as heavy as the earth. Once it has given way, what
// ran into it keeps the speed that a blow against its real mass leaves.
function carryOn(o,m){
  if(!o.body?.isDynamic()||!o.beforeV)return
  const k=o.mass/(o.mass+m.mass*1.5)
  o.body.setLinvel(near.copy(o.body.linvel()).lerp(o.beforeV,k),true)
  o.body.setAngvel(near.copy(o.body.angvel()).lerp(o.beforeW,k),true)
}
