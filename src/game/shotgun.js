import {vec,TOOLS,MAT,SHOT_OUT,TAU,clamp} from './common.js'
import {waterPoint} from './world.js'
import {resolveContact} from './outcomes.js'
import {bore,facing,bayAt} from './autocannon.js'
import {breakMix} from './debris.js'
import {bridgeShot} from './bridge-damage.js'
import {boatShot} from './boat-damage.js'
import {intercept} from './missiles.js'
import {markStrike} from './sighting.js'
import {markColumn} from './column-impact.js'
import {bite,pit,solidWall} from './wall-bite.js'
import {burstTyres,crackCabin,pepper} from './car-pellets.js'
import {ShellPool} from './shotgun-shells.js'
import {MUZZLE,PORT,onScreen} from './shotgun-model.js'

export const SLOT=8
export const PELLETS=9,RANGE=70
// Metres off the line of aim at one metre: three degrees from rim to rim.
export const CONE=Math.tan(Math.PI/120)
// Seconds after the shot at which the fore-end moves and the case flies out.
export const PUMP_AT=.3,EJECT_AT=.37
// Full strength up to CLOSE metres, then a third of it for every FADE metres.
const CLOSE=7,FADE=37
const GOLDEN=2.39996
// What a full close blast does. A 50 mm round counts as 1 to a wall, takes 45
// from a vehicle in service and dents a car by .315.
const BITE=.56,DENT=.21,KNOCK=1.6
// Metres around the middle within which pellets act on a wall as one.
const TIGHT=.42
const toll={patrol:19,engine:17,ambulance:18,truck:17,apc:6,tank:1.5,fighter:14}
// Shares of a full blast that a helicopter shrugs off.
const ROTOR_LUCK=.8

export const energyAt=metres=>metres<=CLOSE?1:Math.exp((CLOSE-metres)/FADE)

// Everything the gun remembers between two steps. Nothing here is replaced
// after the first shot.
class Action{
  constructor(){
    this.firedAt=-9
    this.pumped=this.ejected=true
    this.shells=new ShellPool()
    this.eye=vec()
    this.pace=vec()
    this.side=vec()
    this.up=vec()
  }
  // The view as three axes. Looking straight up or down keeps the last side.
  aim(dir){
    const {side,up}=this
    if(dir.x*dir.x+dir.z*dir.z>1e-6||!side.lengthSq())side.set(-dir.z,0,dir.x)
    if(!side.lengthSq())side.set(1,0,0)
    up.crossVectors(side.normalize(),dir).normalize()
  }
  // Where a part of the gun is in the world, for a player with an ordinary
  // field of view on a wide screen.
  place(origin,dir,part,age){
    const at=onScreen(part,age,16/9,72,vec())
    return origin.clone().addScaledVector(this.side,at.x).addScaledVector(this.up,at.y).addScaledVector(dir,-at.z)
  }
}

// One shell: nine heavy pellets that arrive within the same step.
export function fireShell(arena,origin,dir){
  const gun=arena.shotgun??=new Action()
  arena.cooldowns[SLOT]=TOOLS[SLOT].cooldown
  gun.firedAt=arena.time
  gun.pumped=gun.ejected=false
  gun.eye.copy(origin)
  gun.aim(dir)
  arena.emit('shotgun',gun.place(origin,dir,MUZZLE,0),1,dir)
  const groups=trace(arena,gun,origin,dir)
  if(!groups.length)return
  groups.sort((a,b)=>b.energy-a.energy)
  const best=groups.find(g=>g.contact||g.hit?.obj.vehicle)??groups[0]
  markStrike(arena,best.p,best.contact?{person:true}:best.hit?.obj)
  for(const g of groups)strike(arena,g)
}

// All pellets are traced before any of them does damage, so that the solver's
// broad phase is brought up to date only once.
function trace(arena,gun,origin,dir){
  const groups=[],turn=arena.random()*TAU,skip=arena.held
  for(let i=0;i<PELLETS;i++){
    const r=CONE*Math.sqrt((i+arena.random()*.98)/PELLETS),angle=turn+i*GOLDEN
    const way=dir.clone().addScaledVector(gun.side,Math.cos(angle)*r).addScaledVector(gun.up,Math.sin(angle)*r).normalize()
    const hit=arena.physics.ray(origin,way,RANGE,skip,true),reach=hit?.dist??RANGE
    if(intercept(arena,origin,way,reach,0))continue
    const contact=arena.crowd?.personRay?.(origin,way,reach)
    if(contact)gather(groups,contact.person,contact.dist,contact.p,way,{contact})
    else{
      const surface=waterPoint(origin,way,reach)
      if(surface)gather(groups,'water',origin.distanceTo(surface),surface,way,{surface})
      else if(hit)gather(groups,hit.obj.kind==='tower'&&bayAt(hit)?.tile||hit.obj,hit.dist,hit.p,way,{hit})
    }
  }
  return groups
}
const vital=part=>part!=='arm'&&part!=='leg'
// Pellets that strike the same person, bay or vehicle act as one blow.
function gather(groups,key,dist,p,way,what){
  const e=energyAt(dist)
  let g=groups.find(a=>a.key===key)
  if(!g)groups.push(g={key,energy:0,count:0,p:p.clone(),way,pits:[],...what})
  g.energy+=e
  g.count++
  g.p.lerp(p,e/g.energy)
  if(what.hit)g.pits.push(what.hit)
  // The worst wound decides.
  if(what.contact&&vital(what.contact.bodyPart)&&!vital(g.contact.bodyPart)){
    g.contact=what.contact
    g.way=way
  }
}

function strike(arena,g){
  const {hit,contact,surface,way}=g,share=g.energy/PELLETS
  if(contact){
    resolveContact(arena.crowd,contact,way,.8+.68*g.energy,'shotgun')
    arena.emit('contact',contact.p)
    return
  }
  if(surface)return arena.emit('splash',g.p,.7+.9*share)
  const {obj}=hit,normal=facing(hit,way),tower=obj.kind==='tower'
  arena.emit('pierce',g.p.clone(),tower?1+1.7*share:.8+share,normal)
  if(obj.kind==='ground'||obj.kind==='ruin')return
  // Both count in rounds of the 50 mm gun.
  if(obj.kind==='bridge')return bridgeShot(arena,hit,'round',way,.36*share)
  if(obj.kind==='boat')return boatShot(arena,hit,'round',way,.5*share)
  if(tower)wall(arena,g,share,normal)
  else if(obj.military)armour(arena,obj,g,share)
  else if(obj.kind==='falling')obj.damage?.(g.p,1+2.4*share,way,true)
  else loose(arena,obj,g,share,normal)
}

// --- walls ----------------------------------------------------------------------
// The first close blast takes the windows and pits the wall, the next one
// brings the bay down. Columns only lose their skin for a long time.
function wall(arena,g,share,normal){
  const {hit}=g,{obj}=hit,bay=bayAt(hit)
  if(!bay||bore(arena,hit,g.way,BITE*share,(at,tile,dir)=>scar(arena,g,share,tile,dir)))return
  const {row,tile}=bay,reach=.25+1.1*share
  let panes=0
  for(const t of row.tiles)if(t.alive&&t.wall)for(const a of t.parts)
    if(a.mat>=MAT.FACADE&&a.mat<MAT.ROOF&&!a.glassEdge&&(t===tile||within(a,g.p,reach))){
      a.glassEdge=SHOT_OUT
      panes++
    }
  if(!panes)return
  row.pitted=true
  arena.emit('shatter',g.p.clone(),clamp(.7+panes*.5+share,.8,2.6),normal,breakMix([tile],obj))
}
// Close pellets take one bite out of the wall, spread ones leave a pit each.
// Whatever meets a window is gone with the window. Returns whether a column
// was carved, so that its new shape also stops the next shot.
function scar(arena,g,share,tile,dir){
  const {hit,pits}=g
  if(hit.part?.pillar)return markColumn(hit,tile,dir)
  const {random}=arena,wide=Math.max(...pits.map(a=>a.p.distanceTo(g.p)))
  const at=pits.reduce((a,b)=>b.p.distanceToSquared(g.p)<a.p.distanceToSquared(g.p)?b:a)
  const middle=wide<TIGHT&&g.count>3&&at.tile&&solidWall(at)
  if(middle)bite(at,middle,share,random)
  else for(const a of pits){
    const solid=a.tile&&solidWall(a)
    if(solid)pit(a,solid,random)
  }
  return false
}
// Panels face along x or z, so their half width follows from the larger side.
function within(a,p,reach){
  const along=Math.abs(a.q.y)>.5&&Math.abs(a.q.y)<.8,half=a.s.x*.5
  const u=Math.max(0,Math.abs(along?p.z-a.p.z:p.x-a.p.x)-half),w=along?p.x-a.p.x:p.z-a.p.z
  const v=Math.max(0,Math.abs(p.y-a.p.y)-a.s.y*.5)
  return u*u+v*v+w*w<reach*reach
}

// --- vehicles and loose things ----------------------------------------------------
function armour(arena,unit,g,share){
  if(unit.kind==='helicopter'){
    // A single stray pellet must not bring one down.
    unit.peppered=(unit.peppered||0)+share
    if(unit.peppered>ROTOR_LUCK)arena.response?.damage(unit,g.p,30*share,g.way)
    return
  }
  if(unit.full)pepper(arena,unit,g.pits,g.way)
  arena.response?.damage(unit,g.p,(toll[unit.kind]??12)*share,g.way)
}
function loose(arena,obj,g,share,normal){
  arena.activate(obj)
  if(!obj.body)return
  obj.unpaid=!!arena.unpaid
  const m=Math.max(.008,obj.body.mass())
  obj.body.applyImpulseAtPoint(g.way.clone().multiplyScalar(Math.min(KNOCK*share,m*16)),g.p,true)
  if(obj.vehicle&&!obj.wrecked){
    for(const pit of g.pits)burstTyres(arena,obj,pit.p)
    pepper(arena,obj,g.pits,g.way)
    crackCabin(arena,obj,g.p,normal,share)
    arena.damageVehicle(obj,g.p,normal,DENT*share)
  }else if(obj.kind==='section'&&!obj.thrown&&share>.5)obj.breakAt=Math.min(obj.breakAt,arena.time+.12)
  if(!obj.hit){arena.award(g.p,75);obj.hit=true}
}

// --- between two shots ------------------------------------------------------------
// Runs in every step once the gun has been fired. The pump follows the
// simulation clock, so it slows down together with everything else.
export function advanceShotgun(arena,origin,dir,weapon,dt){
  const gun=arena.shotgun,age=arena.time-gun.firedAt
  if(!gun.ejected){
    // Cases leave with the speed of the player. A jump in place is not one.
    gun.pace.subVectors(origin,gun.eye).multiplyScalar(1/dt)
    if(gun.pace.lengthSq()>60*60)gun.pace.set(0,0,0)
    gun.eye.copy(origin)
    if(!gun.pumped&&age>=PUMP_AT){
      gun.pumped=true
      gun.aim(dir)
      if(weapon===SLOT)arena.emit('pump',gun.place(origin,dir,PORT,age),1,dir)
    }
    if(age>=EJECT_AT){
      gun.ejected=true
      if(weapon===SLOT)eject(arena,gun,origin,dir)
    }
  }
  if(gun.shells.moving)gun.shells.step(arena,dt)
}
function eject(arena,gun,origin,dir){
  gun.aim(dir)
  const v=gun.pace.clone().addScaledVector(gun.side,arena.range(2,2.7)).addScaledVector(gun.up,arena.range(1.3,1.9))
  v.addScaledVector(dir,arena.range(-.5,.1))
  gun.shells.launch(arena,gun.place(origin,dir,PORT,EJECT_AT),v,dir)
}
