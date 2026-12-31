import R from '@dimforge/rapier3d-simd-compat'
import {vec,quat,clamp,H,UP,ID} from './common.js'
import {onLand,WATER} from './world.js'
import {fracture} from './structure.js'
import {bridgeBlast} from './bridge-damage.js'
import {crushCar} from './tank-ram.js'
import {groundAt} from './boss-walk.js'

// What three hundred tonnes do to the city that they walk through: cars go flat under
// the feet, lamps and trees fall over, the corner of a building that is in the way
// comes off, and every now and then a foot leaves its print in the street. Everything
// here has a budget, or an hour of walking would take the city apart by itself.
const PAD=2.7                      // radius of a foot with its toes
const PRINT=2.95,PRINTS=36,APART=6,EVERY=3
const SWEEP=.1,SURVEY=.6,NEAR=46    // seconds, seconds, metres
const BITE=.36,RIP=2.9,BITES=90
const FRAMES=.7                    // seconds between two blows at a steel structure
const SCARED=62                    // metres in which people run from a footstep
const RAMMED=1.2
const FIXED={ground:true,ruin:true,tower:true,bridge:true,boat:true,boss:true,falling:true,section:true,structure:true,train:true}

const at=vec(),point=vec(),away=vec()
const found=[]
let owners=null
const collect=c=>{
  const o=owners.get(c.handle)
  if(o?.s&&!o.toppled&&!o.vehicle&&!o.military&&!o.rubble&&!FIXED[o.kind]&&found.length<24&&!found.includes(o))found.push(o)
  return true
}
const sole=new R.Cylinder(1.2,PAD),limb=new R.Cylinder(5.2,1.5)
const LOOSE=(2<<16)|(1|2|128)
function standing(boss,shape,p,q){
  found.length=0
  owners=boss.arena.physics.targets
  boss.arena.physics.scene.intersectionsWithShape(p,q,shape,collect,undefined,LOOSE)
  owners=null
  return found
}

// Lamps, trees, kiosks and hydrants fall away from the leg.
function topple(arena,o,from){
  if(o===arena.held)return
  arena.activate(o)
  if(!o.body)return
  const tall=o.s.y>2.4
  o.toppled=o.hit=true
  away.subVectors(o.p,from).setY(0)
  if(away.lengthSq()<.01)away.set(1,0,0)
  away.setLength(tall?2.6:4.2).y=tall?.2:1.6
  point.copy(o.p).y+=tall?o.s.y*.26:0
  arena.kick(o,away.multiplyScalar(o.mass),point)
  arena.emit('impact',o.p.clone(),tall?2.4:1.2,UP)
}

const reaches=(o,p,extra=0)=>{
  const r=PAD+extra+Math.max(o.s.x,o.s.z)*.34
  return (o.p.x-p.x)**2+(o.p.z-p.z)**2<r*r&&Math.abs(o.p.y-p.y)<3.4
}
// Traffic does not see it as a part of the street. Whoever drives into a foot
// crashes, and what was parked under it is flat.
function meetTraffic(boss,p,landing){
  const {arena}=boss,cars=arena.cars
  for(let i=cars.length-1;i>=0;i--){
    const car=cars[i]
    if(!car||car===arena.held||!reaches(car,p))continue
    if(!landing){
      if(!car.active&&car.speed){car.unpaid=true;arena.activate(car)}
      continue
    }
    // It may blow up later. That is not the doing of the player either.
    car.unpaid=true
    if(!car.active)arena.activate(car)
    if(!crushCar(arena,car))arena.damageVehicle(car,point.copy(p).setY(car.p.y+car.s.y*.5),UP,1)
    else if(car.body){
      car.body.setLinvel(away.set(0,0,0),false)
      car.body.setAngvel(away,false)
    }
  }
  if(!landing)return
  const {response}=arena
  for(const u of response?.units??found)if(u.body&&u.hp>0&&u.kind!=='boss'&&reaches(u,p))response.damage(u,point.copy(u.p),420,UP)
  const own=boss.player.craft?.obj
  if(own?.body&&reaches(own,p))response?.damage(own,point.copy(own.p),130,UP)
}

// Just before a foot comes down: the street gives way under it.
export function press(boss,leg){
  const {arena}=boss,{to}=leg
  if(!arena.craters||boss.prints.length>=PRINTS||to.y<WATER-1||!onLand(to.x,to.z,PRINT+1.4)||++boss.strides%EVERY)return
  if(boss.prints.some(a=>(a.x-to.x)**2+(a.z-to.z)**2<APART*APART)||Math.abs(to.y-arena.streetHeight(to))>.3)return
  const bowl=arena.craters.hit(at.copy(to),PRINT,false)
  if(!bowl)return
  boss.prints.push({x:to.x,z:to.z})
  arena.excavate(bowl,at)
  to.y=groundAt(arena,to.x,to.z)
}

// A foot has come down with everything above it.
export function tread(boss,leg){
  const {arena,player}=boss,p=leg.ground,wet=p.y<WATER-1
  at.copy(p)
  if(wet)at.y=WATER
  arena.emit('bossStep',at.clone(),wet?.6:1,UP,boss)
  if(wet)return
  for(const o of standing(boss,sole,point.copy(p).setY(p.y+1.3),ID))topple(arena,o,p)
  breakSteel(boss,point.copy(p).setY(p.y+1.6),3.8,8)
  meetTraffic(boss,p,true)
  arena.crowd?.impact?.(p,PAD,9,p)
  arena.crowd?.nearby?.(p,SCARED,a=>{if(a.role==='civilian'&&!a.panic)arena.crowd.alarm?.(a,p,true)})
  if(!player.craft&&Math.hypot(player.eye.x-p.x,player.eye.z-p.z)<PAD&&player.eye.y<p.y+4){
    arena.response?.hurt({v:vec(0,-9,0),power:24,p:p.clone()})
  }
  // The deck of a bridge was not made for this.
  if(!onLand(p.x,p.z))bridgeBlast(arena,at.copy(p),3.6,null,false,boss.model.hull)
}

// Between the steps: legs brush against what stands beside the street, and people
// are not caught inside of them.
export function brush(boss){
  const {arena,model}=boss,leg=model.legs[boss.turn=(boss.turn+1)&3]
  if(leg.ground.y<WATER-1)return
  at.set(0,-7,0).applyQuaternion(leg.shin.q).add(leg.shin.p)
  for(const o of standing(boss,limb,at,leg.shin.q))topple(arena,o,leg.ground)
  breakSteel(boss,at,3.4,8)
  if(leg.planted)meetTraffic(boss,leg.ground,false)
}
const inside=vec()
export function pushPlayer(boss){
  const {arena,player,model}=boss
  if(player.craft||!player.eye)return
  for(const {foot,ground} of model.legs){
    const dx=player.eye.x-foot.p.x,dz=player.eye.z-foot.p.z,d=Math.hypot(dx,dz),need=PAD+.5-d
    if(need<=0||player.eye.y>foot.p.y+2.2||player.eye.y<ground.y)continue
    const s=Math.min(need,.5)/Math.max(d,.01)
    arena.physics.move(player.eye,inside.set(dx*s,0,dz*s))
  }
}

export function survey(boss){
  const {arena,towers}=boss,{x,z}=boss.walk.at
  towers.length=0
  for(const b of arena.city.towers){
    if(b.rows.length&&Math.abs(b.x-x)<NEAR+b.w*.5&&Math.abs(b.z-z)<NEAR+b.d*.5)towers.push(b)
  }
}

// Places on it that run into walls: knees, shins, the corners of the hull and the muzzle.
const HARD=[[4,-.6,-7.4],[-4,-.6,-7.4],[4.1,0,0],[-4.1,0,0],[3.4,0,7.6],[-3.4,0,7.6]]
const roofOf=b=>b.base+b.rows.length*H
function bite(boss,p,margin){
  const {arena}=boss
  for(const b of boss.towers){
    if(!b.rows.length||Math.abs(p.x-b.x)>b.w*.5+margin||Math.abs(p.z-b.z)>b.d*.5+margin||p.y>roofOf(b)+margin)continue
    const tiles=fracture(b,p,RIP)
    if(!tiles.length)continue
    boss.bites++
    boss.biteAt=arena.time+BITE
    arena.wound(b,tiles,p.clone(),'impact')
    arena.emit('impact',p.clone(),4.6,UP)
    return true
  }
  return false
}
export function gnaw(boss){
  const {arena,model}=boss
  if(!boss.towers.length||boss.bites>=BITES||arena.time<boss.biteAt)return
  // In turns, so that one wall does not keep the other side waiting.
  for(let n=0;n<4;n++){
    const k=boss.gnawed=(boss.gnawed+1)%19
    let margin=1.1
    if(k<4)at.copy(model.legs[k].knee)
    else if(k<12){
      const leg=model.legs[k&3]
      at.lerpVectors(leg.knee,leg.ankle,k<8?.45:.92)
    }else if(k<18){
      at.set(...HARD[k-12]).applyQuaternion(model.hull.q).add(model.hull.p)
      margin=.4
    }else{
      at.set(0,0,-12).applyQuaternion(model.gun.q).add(model.gun.p)
      margin=.5
    }
    if(bite(boss,at,margin))return
  }
}
// Cranes, tracks and tanks break by their own rules. See steelwork.js.
function breakSteel(boss,p,radius,strength){
  const steel=boss.arena.structures
  if(steel?.near(p,radius).length)steel.blast(p.clone(),radius,strength,boss.model.hull)
}
const turn=quat()
const covers=(car,p,play)=>{
  inside.subVectors(p,car.p).applyQuaternion(turn.copy(car.q).conjugate())
  return Math.abs(inside.x)<car.s.x*.5+play&&Math.abs(inside.y)<car.s.y*.5+play&&Math.abs(inside.z)<car.s.z*.5+play
}
// The leg that stands in the way of a car, or the hull while it kneels.
function inTheWay({legs,hull},car){
  for(const {knee,ankle,shin} of legs){
    const share=clamp((knee.y-car.p.y)/Math.max(.1,knee.y-ankle.y),0,1)
    if(covers(car,point.lerpVectors(knee,ankle,share),1.1))return shin
  }
  return covers(car,hull.p,2.6)?hull:null
}
// A train at full speed does not stop for it either. Both regret it.
export function meetTrains(boss){
  const {arena,model}=boss,line=arena.train
  if(!line||arena.time<boss.rammedAt)return
  for(const {v,cars} of line.trains)if(Math.abs(v)>6)for(const car of cars){
    if(!car.rail||car.p.distanceToSquared(boss.p)>400)continue
    const o=inTheWay(model,car)
    if(!o)continue
    boss.rammedAt=arena.time+RAMMED
    arena.emit('impact',car.p.clone(),6,UP)
    boss.struck(o,car.p,clamp(v*v*4,300,1500),UP,null,true)
    away.subVectors(car.p,o.p).setY(0).setLength(car.mass*5).y=car.mass*2
    line.push(car,away.clone(),car.p.clone())
    return
  }
}

export function crush(boss){
  const {arena}=boss,t=arena.time
  if(t>=boss.surveyAt){boss.surveyAt=t+SURVEY;survey(boss)}
  if(t>=boss.sweepAt){boss.sweepAt=t+SWEEP;brush(boss);meetTrains(boss)}
  if(t>=boss.steelAt){boss.steelAt=t+FRAMES;breakSteel(boss,boss.model.hull.p,6,5)}
  gnaw(boss)
  pushPlayer(boss)
}
