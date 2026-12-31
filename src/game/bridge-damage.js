import {MAT,UP,clamp,distanceToBox,link,part,quat,vec} from './common.js'
import {span} from './harbor.js'
import {WATER} from './world.js'
import {buildDeck,buildPier,deckCell,updateBridgePose} from './bridge-model.js'
import {sever} from './bridge-stays.js'
import {bridgeChips,breakPier,releaseBrace,supports} from './bridge-collapse.js'

const zAxis=vec(0,0,1)
const charge={cut:1.04,round:.38,heavy:.31,light:.046}
// A deck that carries lorries does not part because cars burn out on it, or one
// pile-up would cost the city a crossing. Whatever weighs less than LIGHT tonnes,
// its tank and its doors included, wears a member down to SCORCHED at most. A
// tanker, a weapon, a falling house or a car the player throws still cuts it.
const LIGHT=6,SCORCHED=.55
const floorOf=o=>(o?.vehicle||o?.military||o?.kind==='panel')&&o.mass<LIGHT&&!(o.thrown>0)?SCORCHED:0
const worn=(health,loss,floor)=>Math.max(0,Math.min(health,floor),health-loss)

function notch(c,at,n,strength){
  const marks=c.marks
  if(marks.length>=12)return
  const q=quat().setFromUnitVectors(zAxis,n)
  const p=at.clone().addScaledVector(n,.013)
  const radius=clamp(.17+strength*.41,.18,.78)
  const pit=part(p.x,p.y,p.z,radius*1.6,radius,.045,0x211e1a,MAT.WALL,q,'rock')
  marks.push(pit)
  for(let i=0;i<5;i++){
    const theta=i*1.265+c.health*7
    const v=vec(Math.cos(theta),Math.sin(theta),0).applyQuaternion(q)
    const end=p.clone().addScaledVector(v,radius*(i%2?1.26:1.82))
    marks.push(link(p,end,.045,i%2?0x2d2925:0x9a8b7d,MAT.WALL,'box'))
  }
}

function deckHit(a,u,local,p,n,energy,radius,floor){
  let lost=0,damaged=0
  const direct=deckCell(u,local)
  for(const c of u.cells){
    if(!c.alive||!radius&&c!==direct)continue
    const dist=radius?distanceToBox(local,c.at,c.s):0
    const work=radius?energy*Math.pow(Math.max(0,1-dist/radius),1.75):energy
    if(work<.025)continue
    const health=worn(c.health,work,floor)
    if(health===c.health)continue
    damaged++
    c.health=health
    if(!c.health){
      c.alive=false
      lost++
      c.marks.length=0
    }else{
      const mark=vec(clamp(local.x,c.at.x-1.6,c.at.x+1.6),local.y<-.4?-.705:.706,
        clamp(local.z,c.at.z-c.s.z*.4,c.at.z+c.s.z*.4))
      notch(c,mark,mark.y>0?UP:vec(0,-1),work)
    }
  }
  if(!damaged)return false
  u.condition=u.cells.reduce((v,c)=>v+c.health,0)/8
  for(const stay of u.stays){
    if(!stay?.standing)continue
    const socket=stay.anchor
    if(!deckCell(u,socket).alive||!floor&&energy>.62&&local.distanceToSquared(socket)<1.02){
      sever(a,stay,socket.clone().applyQuaternion(u.q).add(u.p))
    }
  }
  buildDeck(u)
  if(lost){
    a.physics.mountBridge(u)
    a.emit('shatter',p.clone(),Math.min(5,lost*1.6),n,{glazing:0})
    a.emit('dust',p.clone(),3.4,n)
    bridgeChips(a,u,p,n,Math.min(lost+1,4))
  }
  return true
}

function pierHit(a,u,local,p,n,energy,dir,floor){
  local.y=Math.min(local.y,u.top-u.p.y)
  const cell=u.cells.find(c=>c.alive&&local.y<=c.at.y+c.s.y*.5+.002)
  if(!cell)return false
  const health=worn(cell.health,energy*.59,floor)
  if(health===cell.health)return false
  cell.health=health
  if(!cell.health)breakPier(a,u,cell,p,dir)
  else{
    const at=local.clone(),normal=vec()
    const lateral=Math.abs(at.x)/u.s.x>Math.abs(at.z)/u.s.z
    const axis=lateral?'x':'z'
    normal[axis]=Math.sign(at[axis])||1
    at[axis]=normal[axis]*u.s[axis]*.5
    notch(cell,at,normal,energy)
    u.condition=Math.min(u.condition,cell.health)
    buildPier(u)
    if(energy>.24)a.emit('dust',p.clone(),2.1,n)
  }
  return true
}

function hitMember(a,u,p,n,dir,energy,radius=0,floor=0){
  if(!u.standing||!u.visible||energy<.019)return false
  const b=u.bridge
  // Whoever hit it last answers for the lanes that close later.
  b.unpaid=!!a.unpaid
  const local=p.clone().sub(u.p).applyQuaternion(u.q.clone().invert())
  if(u.role==='deck'){
    if(!deckHit(a,u,local,p,n,energy,radius,floor))return false
    b.source=u.index
  }else if(u.role==='pier'){
    if(!pierHit(a,u,local,p,n,energy,dir,floor))return false
    b.source=u.pylon.deck.index
  }else if(floor&&u.condition<=floor)return false
  else if(u.role==='stay'){
    u.condition=worn(u.condition,energy*2.7,floor)
    if(!u.condition)sever(a,u,p)
    else{
      u.parts[0].color=0x8e7568
      u.local[0].color=0x8e7568
    }
    b.source=u.deck.index
  }else{
    const fraction=u.role==='brace'?.78:.32
    u.condition=worn(u.condition,energy*fraction,floor)
    if(u.condition>0){
      const mark={marks:[],health:u.condition}
      const outward=n.clone().applyQuaternion(u.q.clone().invert())
      notch(mark,local,outward,energy)
      if(u.local.length<22)u.local.push(...mark.marks)
      updateBridgePose(u)
    }else if(u.role==='brace')releaseBrace(a,u,Math.sign(local.x)||1)
    else{
      a.physics.remove(u)
      u.standing=u.visible=false
      for(const leg of u.pylon.legs)if(leg.cells[0].alive){
        breakPier(a,leg,leg.cells[0],leg.p.clone().setY(.21),dir)
      }
      a.emit('splash',p.clone().setY(WATER),10,UP)
    }
    b.source=u.pylon.deck.index
  }
  b.revision++
  b.dirty=true
  return true
}

export function bridgeShot(a,hit,type,dir,share=1){
  const {obj:u,p}=hit
  const power=charge[type]*share
  if(!u.standing){
    if(u.active&&u.body)u.body.applyImpulseAtPoint(dir.clone().multiplyScalar(power*6),p,true)
    return
  }
  const n=hit.normal?.lengthSq()>.1?hit.normal:dir.clone().negate()
  if(!hitMember(a,u,p,n,dir,power))return
  if(type==='cut'||type==='round')a.award(p,u.standing?42:145)
  supports(a,u.bridge)
}

// Blast distance is measured to actual material, including slender
// oblique stays and off-centre pier legs. A cable midpoint is not a proxy
// for a strike near either of its sockets.
export function bridgeBlast(a,p,radius,hit=null,pull=false,source=null){
  if(!a.city.expanded)return
  const scale=pull?.28:1.46*radius/9.65,floor=floorOf(source)
  for(const b of a.bridges){
    const where=p.clone().sub(b.origin).applyQuaternion(b.q.clone().invert())
    if(Math.abs(where.x)>radius+20||where.z>radius+5||where.z<-span-radius-5||p.y>55+radius)continue
    let score=0
    for(const u of b.units){
      if(!u.visible||!u.standing&&!u.active||u.p.distanceToSquared(p)>(u.radius+radius)**2)continue
      const local=p.clone().sub(u.p).applyQuaternion(u.q.clone().invert())
      const direct=hit?.obj===u
      const nearest=local.clone()
      for(const k of ['x','y','z'])nearest[k]=clamp(nearest[k],-u.s[k]*.5,u.s[k]*.5)
      if(u.role==='pier'&&u.standing)nearest.y=Math.min(nearest.y,u.top-u.p.y)
      const dist=direct?0:nearest.distanceTo(local)
      if(dist>=radius)continue
      const at=nearest.applyQuaternion(u.q).add(u.p)
      const n=p.clone().sub(at)
      if(n.lengthSq()<.001)n.copy(hit?.normal??UP)
      n.normalize()
      const dir=n.clone().multiplyScalar(pull?1:-1)
      if(u.active){
        const change=(pull?1.6:4.7)*(1-dist/radius)**2
        u.body.applyImpulseAtPoint(dir.multiplyScalar(change*u.mass),at,true)
        continue
      }
      // Deck patches receive their own distance falloff, never a second
      // attenuation from the centre of an adjacent panel.
      const deck=u.role==='deck'
      const power=deck?scale:scale*(1-dist/radius)**1.62
      if(hitMember(a,u,deck?p:at,n,dir,power,deck?radius:0,floor)){
        score+=u.standing?17:u.role==='stay'?36:148
      }
    }
    if(score){
      supports(a,b)
      a.award(p,Math.min(score,1120),'structure')
    }
  }
}

export function bridgeImpact(a,u,other,p,n,speed){
  if(!u.standing||speed<3.6||!other.mass||other.originTower===u.bridge&&other.breakUntil>a.time)return
  const falling=other.kind==='falling'
  if(!other.active&&!falling&&!other.vehicle)return
  const energy=.5*other.mass*speed*speed
  if(energy<3)return
  // Multiple triangle or wheel patches are a single momentum transfer.
  const hits=u.contacts??=new WeakMap()
  if(hits.get(other)>a.time)return
  hits.set(other,a.time+.23)
  const strength=falling?2.45:clamp(Math.sqrt(energy/840),.03,2.4)
  const radius=energy>500?clamp(Math.sqrt(energy)*.14,2.1,7.2):0
  if(hitMember(a,u,p,n,n.clone().negate(),strength,radius,floorOf(other))){
    supports(a,u.bridge)
    a.emit('impact',p.clone(),clamp(strength*3,1,7),n)
    if(falling&&a.falling.includes(other))a.crash(other,p,null,n,speed)
  }
}
