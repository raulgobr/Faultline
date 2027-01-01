import {clamp} from './common.js'
import {keepAshore} from './crowd-streets.js'
import {TILE,tile,tileKey,cell} from './crowd-grid.js'
import {SIDE_CLEARANCE} from './crowd-traffic.js'
import {insertFallen,avoidFallen,blocksWalker,clearFallen,fallenDepth} from './crowd-routing.js'
import {climbFace,pushOutside} from './crowd-piles.js'
import {holdInside} from './soldier-rooms.js'
import {keepOnDeck,onStairs,upstairs} from './crowd-halls.js'
import {above} from './terrain-contact.js'

const sq=(x,z)=>x*x+z*z
// Nothing fixed on a pavement reaches a walker from further away than this.
const PROP_REACH=3,UNIT_REACH=8,NOBODY=[]
const PERSON_WIDTH=.79,RELAY=3.8**2
// Up here is nothing that stands on the street.
const ABOVE=3

function insert(grid,p,rx,rz,object){
  const x0=Math.floor((p.x-rx)/TILE),x1=Math.floor((p.x+rx)/TILE)
  const z0=Math.floor((p.z-rz)/TILE),z1=Math.floor((p.z+rz)/TILE)
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)grid.add(tileKey(x,z),object)
}
function insertRubble(crowd){
  const {arena,bins,obstacles}=crowd
  const place=(p,r,entry)=>insert(bins,p,r,r,entry)
  let used=0
  crowd.looseObstacles=false
  for(const obj of arena.active||crowd.props){
    if(!obj.active||obj===arena.held)continue
    // A vehicle that was thrown or shot to pieces may point anywhere.
    if(obj.rubble&&obj.mass>=.08||obj.vehicle||obj.wrecked){
      if(!obj.resting&&!(obj.speedBefore<.45)&&!obj.body?.isSleeping?.())continue
      const after=insertFallen(obj,place,obstacles,used)
      if(after>used)crowd.looseObstacles=true
      used=after
    }else if(crowd.props.has(obj)&&(obj.resting||obj.body?.isSleeping?.())){
      used=insertFallen(obj,place,obstacles,used)
    }
  }
  obstacles.length=used
}

// Street furniture, rubble and emergency vehicles share a coarse grid. In
// every bin the furniture comes first, then rubble, then vehicles from index
// `movers` on. People are found through the live grid, and ordinary traffic
// through the view of the road.
export function refreshLoose(crowd){
  const {arena,bins}=crowd
  if(!crowd.indexed){
    crowd.props=new Set(arena.city.props||[])
    for(const {pieces} of arena.petrol||[])for(const obj of pieces)crowd.props.add(obj)
    for(const obj of crowd.props)if(!obj.active&&above(obj.p)<=4.5)insert(bins,obj.p,PROP_REACH,PROP_REACH,obj)
    bins.seal()
    crowd.indexed=true
  }else bins.clear()
  insertRubble(crowd)
  bins.markMovers()
  for(const unit of arena.response?.units||[])if(above(unit.p)<=4.5)insert(bins,unit.p,UNIT_REACH,UNIT_REACH,unit)
  for(const unit of arena.response?.parked||[])if(above(unit.p)<=4.5)insert(bins,unit.p,UNIT_REACH,UNIT_REACH,unit)
  // What the player took from the army or the police is in neither list.
  const driven=arena.physics?.driven
  if(driven?.military&&above(driven.p)<=4.5)insert(bins,driven.p,UNIT_REACH,UNIT_REACH,driven)
}
export function refreshBins(crowd){
  refreshLoose(crowd)
  crowd.road.update(crowd.arena.cars||NOBODY,true)
}

function avoidProp(item,p,wish){
  if(item.active)return
  const dx=p.x-item.p.x,dz=p.z-item.p.z
  if(item.kind==='bench'||item.kind==='shelter'){
    const across=Math.abs(item.q.y)>.6&&Math.abs(item.q.y)<.8
    const lateral=across?dz:dx
    const along=across?dx:dz
    const margin=item.s.x*.5+.53-Math.abs(lateral)
    if(margin>0&&Math.abs(along)<item.s.z*.5+.71){
      const nudge=(Math.sign(lateral)||1)*margin*8
      if(across)wish.z+=nudge
      else wish.x+=nudge
    }
    return
  }
  stepAside(wish,dx,dz,.88)
}
function stepAside(wish,dx,dz,wide){
  if(dx>=wide||dx<=-wide||dz>=wide||dz<=-wide)return
  const dist=Math.sqrt(dx*dx+dz*dz)
  if(dist>wide||dist<.001)return
  const weight=(wide-dist)*7/dist
  wish.x+=dx*weight
  wish.z+=dz*weight
}

// Someone whose goal is on the other side of a standing car walks along it and
// passes in front of the bumper. The push away from the car alone would hold
// them against it for as long as it stands there. The shorter way round only
// depends on the goal, so nobody changes their mind halfway. Returns true once
// they are clear of the car and may cross.
const BUMPER=.42
function roundTheEnd(wish,goal,item,fx,fz,along,half,cross){
  const gx=goal.x-item.p.x,gz=goal.z-item.p.z
  if((fz*gx-fx*gz)*cross>=0)return false
  const end=along+clamp(fx*gx+fz*gz,-half,half)<0?-1:1
  if(end*along>=half+BUMPER){
    // The way back to the middle of the crosswalk leads into the car.
    const ahead=fx*wish.x+fz*wish.z
    if(end*ahead<0){
      wish.x-=fx*ahead
      wish.z-=fz*ahead
    }
    return true
  }
  const pace=end*Math.sqrt(sq(wish.x,wish.z))
  wish.x=fx*pace
  wish.z=fz*pace
  return false
}

// Returns true for somebody who has to jump out of the way.
function avoidVehicle(item,p,wish,canStop,goal){
  // It lies among the loose obstacles, with its true outline.
  if(item.active&&item.vehicle&&item.resting)return
  const dx=p.x-item.p.x,dz=p.z-item.p.z
  const free=item.turn?.travel||(item.military||item.tyres)&&item.v&&item.q
  const lateral=(item.s?.x||2)*.5+.45
  let speed,fx,fz
  if(free){
    const v=item.v
    speed=v?Math.sqrt(v.x*v.x+v.z*v.z):0
    fx=speed>.01?v.x/speed:-2*item.q.y*item.q.w
    fz=speed>.01?v.z/speed:2*item.q.y*item.q.y-1
  }else{
    const horizontal=item.axis===1||item.military&&item.q&&Math.abs(item.q.y)>.49&&Math.abs(item.q.y)<.86
    fx=horizontal?1:0
    fz=horizontal?0:1
    speed=(item.velocity||0)*(item.sign||1)
  }
  const cross=fz*dx-fx*dz,aside=Math.abs(cross)
  if(aside>=lateral+SIDE_CLEARANCE)return
  const halfHeight=(item.s?.y||2)*.5
  if(above(item.p)>5||item.p.y-halfHeight>p.y+1.86||item.p.y+halfHeight<p.y)return
  const along=fx*dx+fz*dz,half=(item.s?.z||4)*.5
  const approaching=along*speed>0&&Math.abs(along)<half+.98*Math.abs(speed)
  if(canStop&&approaching&&aside>lateral){
    if((fz*wish.x-fx*wish.z)*cross<0)wish.multiplyScalar(.06)
  }
  if(Math.abs(along)>half+.67&& !approaching)return
  const reach=lateral+(approaching?.69:.29)
  if(aside>reach)return
  if(!approaching&&goal&&roundTheEnd(wish,goal,item,fx,fz,along,half,cross))return
  const push=(Math.sign(cross)||1)*(reach-aside)*7.5
  wish.x+=fz*push
  wish.z-=fx*push
  return approaching
}

// Step around one another, and pick up a warning from anyone who has just
// seen the danger. Someone already alarmed has nothing left to hear.
function avoidPeople(crowd,a,p,wish,bin){
  const time=crowd.time
  const listening=!a.panic&&a.role==='civilian'&&(!a.heardAt||a.heardAt>time+.25)
  for(let i=0;i<bin.length;i++){
    const other=bin[i]
    if(other===a||other===a.escort)continue
    const q=other.p,dx=p.x-q.x,dz=p.z-q.z
    const close=dx<PERSON_WIDTH&&dx>-PERSON_WIDTH&&dz<PERSON_WIDTH&&dz>-PERSON_WIDTH
    if(!close&&!(listening&&other.warnUntil>time))continue
    if(other.dead||Math.abs(q.y-p.y)>1.65)continue
    if(listening&&other.warnUntil>time&&sq(dx,dz)<RELAY){
      crowd.warn(a,other.threat,.14+.09*crowd.rng(),true)
    }
    if(close)stepAside(wish,dx,dz,PERSON_WIDTH)
  }
}

export function avoid(crowd,a,wish,canStop){
  a.dodge=false
  const p=a.p,key=tile(p.x,p.z)
  const goal=a.goal??(a.soldier?a.soldier.goal:a.role==='civilian'?a.exit||a.spot||a.dest?.p:null)
  const folk=crowd.hitBins.get(key)
  if(folk)avoidPeople(crowd,a,p,wish,folk)
  if(p.y>ABOVE||onStairs(a))return
  const {road}=crowd,traffic=road.around(p)
  if(traffic)for(let i=0;i<traffic.length;i++)
    if(road.noticed(traffic[i],p)&&avoidVehicle(road.cars[traffic[i]],p,wish,canStop,goal))a.dodge=true
  const bin=crowd.bins.get(key)
  if(!bin)return
  const {spots,fixed,movers}=bin,{x,z}=p
  for(let i=0;i<fixed;i++){
    const dx=x-spots[2*i],dz=z-spots[2*i+1]
    if(dx<PROP_REACH&&dx>-PROP_REACH&&dz<PROP_REACH&&dz>-PROP_REACH)avoidProp(bin[i],p,wish)
  }
  // Between two wrecks the distance that people like to keep from both can
  // close a gap that is wide enough. Whoever is held there squeezes through.
  if(a.squeeze<=crowd.time)for(let i=fixed;i<movers;i++)if(blocksWalker(bin[i],p,crowd.arena))avoidFallen(bin[i],p,wish)
  // Paramedics have to get close to their own ambulance, see medic-steps.js.
  const own=a.goal?a.unit:null
  for(let i=movers;i<bin.length;i++)if(bin[i]!==own&&avoidVehicle(bin[i],p,wish,canStop,goal))a.dodge=true
}

// Deeper than this inside the margin of a wreck, there is no room for a body.
const PINCHED=.27
export function constrain(crowd,a){
  const p=a.p
  let wreck=null
  // For everybody else a flight of stairs is something to walk around.
  if(onStairs(a)||p.y>ABOVE&&upstairs(a)){
    keepOnDeck(a)
    return
  }
  keepAshore(p,2)
  if(crowd.looseObstacles&&!a.dead){
    const bin=crowd.bins.get(tile(p.x,p.z))
    if(bin)for(let i=bin.fixed;i<bin.movers;i++){
      const item=bin[i]
      if(!item.piece||!blocksWalker(item,p,crowd.arena))continue
      clearFallen(item,a)
      if(!item.piece.rubble&&fallenDepth(item,p)>-.3)wreck=item
    }
  }
  if(crowd.pileBounds.length&&!a.dead)climbFace(crowd,a,p)
  const block=crowd.blocks.get(cell(p.x,p.z))
  if(!block)return
  if(block.solids&&!a.dead)block.solids.keepOut(a,crowd.arena.structures)
  for(const b of block.towers){
    const dx=p.x-b.x,dz=p.z-b.z,rx=b.w*.5+.53,rz=b.d*.5+.53
    if(dx>=rx||dx<=-rx||dz>=rz||dz<=-rz)continue
    if(!b.rows.length || p.y>b.top)continue
    if(b===a.soldier?.inside){holdInside(a,b);continue}
    if(b===a.indoor)continue
    pushOutside(a,b.x,b.z,rx,rz)
    // Nobody fits between the wall and a wreck. They stop, and turn back.
    if(wreck&&fallenDepth(wreck,p)>PINCHED)a.v.set(0,0,0)
  }
}
