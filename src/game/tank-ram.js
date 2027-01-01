import R from '@dimforge/rapier3d-simd-compat'
import {vec,quat,clamp,UP,MAT} from './common.js'
import {breakTile,nearestTile} from './structure.js'
import {writeOff} from './car-wreck.js'
import {driverImpact} from './drivers.js'
import {floorPlan} from './floor-plan.js'
import {clearRooms,inWell} from './tank-rooms.js'
import {smash,sweep} from './tank-timber.js'

// What a heavy hull does to whatever stands in its way. A guided car, a lamp post
// or the wall of a shop has no mass for the solver until something sets it free,
// so the first touch would stop 57 tonnes dead. Settle that a moment before the
// contact: cars go flat under the tracks, posts and trees go over, light walls
// break. Whatever is strong enough stays where it is, and the hull stops there.
const LOOK=.3             // metres ahead of the bow
const FLAT=.5             // height of a car that was run over, as it looks
const BED=.36             // and as the hull meets it: it has to pass under the belly
const LOW=2.1,THIN=3.6    // taller or heavier vehicles are shoved, not run over
const HOLD=.35            // metres of a car that have to be in the way, or it is only brushed
const ROLL=1.1            // m/s from which the tracks climb instead of pushing
const CRUSHED=6           // how bad that looks to other drivers, see driver-alarm.js
const SCRAP=.35           // tonnes: anything lighter is thrown aside and never stops the hull
const LITTER=1.6          // tonnes: a tree or a lamp post up to this lies under the tracks, not against the bow
const STUCK=.7            // seconds without progress until it clears its way
const SHOVE=2.2           // m/s at which a truck or the wreck of a tank slides ahead of the bow
// What a bay takes, by its strength: 1 for a front between two piers, 2 for a column
// inside, 2.4 for the corner of a building. Below that speed the hull stops there.
const TOUGH=[[1,2.9],[2,7],[9,9.4]]
const LEAN=.6             // seconds at full power until a front gives way as well
const SCRAPE=.45          // seconds of crawling until the bays beside the hull count as well

// The group of light debris in physics.js.
const SCATTERED=(128<<16)|(0xffff&~(64|128))

// From here on the hull passes over it, see HULL in tank-drive.js.
const letUnder=o=>{for(const c of o.colliders)c.setCollisionGroups(SCATTERED)}

const inverse=quat(),up=vec(),axisOf=vec(),dir=vec(),side=vec(),at=vec(),push=vec(),from=vec()
const AXES=['x','y','z']
const longest=v=>Math.abs(v.y)>=Math.abs(v.x)&&Math.abs(v.y)>=Math.abs(v.z)?'y':Math.abs(v.x)>Math.abs(v.z)?'x':'z'

// Squeezes parts along one axis of their owner towards the side it lies on.
// `floor` is that side, as a coordinate on the axis pointing up.
function squeeze(parts,axis,sign,floor,by){
  if(parts)for(const a of parts){
    a.p[axis]=sign*((sign*a.p[axis]-floor)*by+floor)
    axisOf.set(0,0,0)[axis]=1
    if(a.q)axisOf.applyQuaternion(inverse.copy(a.q).invert())
    a.s[longest(axisOf)]*=by
  }
}
const upright=o=>{
  up.copy(UP).applyQuaternion(inverse.copy(o.q).invert())
  const axis=longest(up)
  return {axis,sign:Math.sign(up[axis])||1}
}

// The solver gets the flat shape at once, or the bow would run into the car. What
// is seen follows with the tracks, see flatten().
function yieldTo(arena,car){
  const {axis,sign}=upright(car),height=car.s[axis],bed=Math.min(height,BED)
  car.squeeze={axis,sign,by:Math.min(1,FLAT/height),done:1}
  squeeze(car.hulls,axis,sign,0,bed/height)
  const drop=(height-bed)*.5
  for(const list of [car.full,car.cabin,car.caster&&[car.caster]])if(list)for(const a of list)a.p[axis]+=sign*drop
  car.s[axis]=bed
  car.p.y-=drop
  car.body.setTranslation(car.p,true)
  arena.physics.reshape(car)
  arena.emit('crumple',at.copy(car.p).clone(),4.6,UP,car)
}
// `share` of the way down, 0 to 1.
function flatten(arena,car,share){
  const s=car.squeeze,goal=1+(s.by-1)*clamp(share,0,1)
  if(goal>s.done-.012&&!(goal===s.by&&s.done>goal))return
  const floor=-car.s[s.axis]*.5,by=goal/s.done
  s.done=goal
  squeeze(car.full,s.axis,s.sign,floor,by)
  squeeze(car.cabin,s.axis,s.sign,floor,by)
  if(car.caster)squeeze([car.caster],s.axis,s.sign,floor,by)
  // The renderer packs a car again when its damage changes.
  if(car.vehicle)car.damage=Math.min(1,Math.max(car.damage,.5)+.001)
  if(share>.35&&!s.dead)finish(arena,car,s)
}
const SHATTERED=2.95,FOLDS=[-.12,.2,.17,-.14]
// Nobody gets out of this one, and nothing in it is left to burn.
function finish(arena,car,s){
  s.dead=true
  for(const a of car.full){
    // Panes crack from edge to edge, see glassSurface() in vehicles.js.
    if(a.mat===MAT.GLASS)Object.assign(a,{param:SHATTERED,cabin:undefined})
    if(a.mat===MAT.GLOW){a.mat=MAT.PLAIN;a.color=0x20232b}
    // The sheet folds towards both ends, see bendCorners() in traffic.js.
    if(a.coachwork&&!a.loose){a.bends=[...FOLDS];a.param=FOLDS.reduce((n,x,i)=>n|Math.round(x*32)+32<<6*i,0)}
  }
  arena.emit('crumple',car.p.clone(),6.4,UP,car)
  if(!car.vehicle||car.wrecked)return
  car.cabinDamage=1
  car.fuse=undefined
  driverImpact(arena,car,true)
  // Everybody who sees that leaves the street, and nobody else drives into it.
  arena.alarm?.hear('impact',car.p,CRUSHED)
  car.wrecked=true
  writeOff(arena,car)
}

// Something far heavier has come down on a car. Returns whether it is flat now.
export function crushCar(arena,car){
  if(!flat(car)||car===arena.held||car===arena.physics.driven)return false
  // A car that still follows its lane has a single shape for all of its hulls.
  if(!car.active)arena.activate(car)
  if(!car.body)return false
  if(!car.squeeze)yieldTo(arena,car)
  flatten(arena,car,1)
  return true
}

// Where the box of a vehicle is, seen from the hull: how far the bow is past its
// near end, and how much of it is in the way. `ahead` is false for what stands
// beside the hull or behind it. The result is shared.
const lane={depth:0,length:0,across:0,ahead:false}
function inLane(o,u,reach,half){
  const dx=o.p.x-u.p.x,dz=o.p.z-u.p.z
  // The middle of a haul truck is higher above a flat car than that of a tank.
  if(Math.abs(dx)>14||Math.abs(dz)>14||Math.abs(o.p.y-u.p.y)>Math.max(2.4,u.s.y*.6))return false
  const {q,s}=o
  let hz=0,hx=0
  for(const k of AXES){
    const size=s[k]*.5
    axisOf.set(0,0,0)[k]=1
    axisOf.applyQuaternion(q)
    hz+=Math.abs(axisOf.x*dir.x+axisOf.z*dir.z)*size
    hx+=Math.abs(axisOf.x*side.x+axisOf.z*side.z)*size
  }
  const along=dx*dir.x+dz*dir.z
  lane.length=hz*2
  lane.depth=reach-(along-hz)
  lane.across=half+hx-Math.abs(dx*side.x+dz*side.z)
  lane.ahead=along>0
  return lane.depth>0&&lane.across>0&&along+hz>-reach
}

// Too tall to be run over: it slides along in front of the bow, and off to the side
// that it already stands on. Fifty tonnes on dry asphalt would hold the tank.
function shove(o,speed){
  const v=o.body.linvel(),pace=v.x*dir.x+v.z*dir.z,goal=Math.min(SHOVE,speed+.6)
  if(pace>=goal)return
  const aside=(o.p.x-from.x)*side.x+(o.p.z-from.z)*side.z
  push.copy(dir).multiplyScalar(goal-pace).addScaledVector(side,Math.sign(aside)*goal*.06).add(v)
  o.body.setLinvel(push,true)
}

const flat=o=>o.s.y<LOW&&o.mass<THIN&&(!!o.vehicle||o.wrecked)&&!!o.full
// Something far heavier than a tank rolls over it. False if it is too big for that.
export function press(arena,car){
  if(car.squeeze)return true
  if(!car.active)arena.activate(car)
  if(!car.body||car===arena.held||!flat(car))return false
  yieldTo(arena,car)
  flatten(arena,car,1)
  car.body.setLinvel(push.set(0,0,0),true)
  car.body.setAngvel(push,true)
  return true
}
function meetCar(arena,u,car,speed,step,pressing){
  if(!car.active)arena.activate(car)
  if(!car.body||car===arena.held)return
  if(!car.squeeze){
    if(!lane.ahead||speed<ROLL&&!pressing||lane.across<HOLD)return
    if(!flat(car)){
      if(pressing&&lane.depth>LOOK)shove(car,speed)
      return
    }
    yieldTo(arena,car)
    // Folding it up takes some of the momentum.
    u.body.applyImpulse(push.copy(dir).multiplyScalar(-u.mass*Math.min(.5,speed*.06)),true)
  }
  flatten(arena,car,(lane.depth-LOOK-step)/(lane.length*.55))
  // Pinned under the tracks, it goes nowhere.
  car.body.setLinvel(push.set(0,Math.min(0,car.body.linvel().y),0),false)
  car.body.setAngvel(push.set(0,0,0),false)
}
function meetUnit(arena,u,o,speed,pressing){
  if(o.squeeze||o.wrecked)return meetCar(arena,u,o,speed,0,pressing)
  if(!o.active){
    arena.activate(o)
    o.body?.setLinvel(o.v,true)
    o.dislodged=true
    o.stopped=false
    o.route=null
  }
  if(lane.ahead&&pressing&&lane.depth>LOOK)shove(o,speed)
  if(!lane.ahead||speed<2||arena.time<(o.rammedAt??0))return
  o.rammedAt=arena.time+.6
  at.copy(o.p).addScaledVector(dir,-lane.length*.4)
  arena.emit('crumple',at.clone(),4,dir,o)
  arena.response.damage(o,at.clone(),speed*speed*1.9+speed*4,dir)
  // A patrol car goes under the tracks. There is nothing left of it to blow up.
  if(o.wrecked&&flat(o))for(const w of arena.response.wrecks)if(w.u===o)w.burst=false
}

const found=[],loose=[]
let owners=null
const collect=c=>{
  const o=owners.get(c.handle)
  if(!o||!o.s||o.vehicle||o.military||o.kind==='section')return true
  const list=o.rubble||o.toppled?loose:found
  if(list.length<40&&!list.includes(o))list.push(o)
  return true
}
const box=new R.Cuboid(1.86,.62,3.9),middle=vec(),spin=vec()
const NEAR=(2<<16)|(1|2|128),NEAR_HEAVY=NEAR|4
// Street furniture, lamps, trees and debris around the hull. It clears its sides
// as well, or a parking meter would stop it from turning.
const bow={dir,side,half:0,speed:0,stuck:false}
function clearStreet(arena,u,reach,half,step,stuck){
  const {scene,targets}=arena.physics
  owners=targets
  box.halfExtents.x=half+.1
  box.halfExtents.z=reach+.1+step*.6
  // Lower under a haul truck, whose middle is above everything that stands in a street.
  const low=Math.max(0,u.s.y*.5-1.5)
  box.halfExtents.y=.62+low*.4
  middle.copy(u.p).addScaledVector(dir,step*.6).y-=.1+low*.9
  scene.intersectionsWithShape(middle,u.q,box,collect,undefined,stuck?NEAR_HEAVY:NEAR,undefined,u.body)
  owners=null
  if(found.length){
    spin.copy(u.body.angvel())
    Object.assign(bow,{half,speed:Math.abs(u.v.dot(dir)),stuck})
    for(const o of found)if(o.kind!=='structure'||!smash(arena,u,o,bow,letUnder))topple(arena,u,o)
  }
  sweep(arena,u,letUnder)
  for(const o of loose)plough(arena,u,o,stuck)
  found.length=loose.length=0
}
// Debris rolls aside in front of the bow. A slab that is jammed between the hull
// and a heap is torn loose after a while.
function plough(arena,u,o,stuck){
  if(!o.body||o===arena.held||arena.time<(o.ploughedAt??0))return
  const heavy=o.mass>=SCRAP
  if(heavy&&!(stuck&&o.rubble&&o.mass<9))return
  at.subVectors(o.p,u.p)
  const across=at.dot(side),ahead=at.dot(dir)
  if(heavy&&ahead<1)return
  o.ploughedAt=arena.time+(heavy?.9:.22)
  if(heavy&&o.mass<LITTER)letUnder(o)
  const pace=Math.max(1.4,Math.abs(u.v.dot(dir)))
  push.copy(dir).multiplyScalar(heavy?2.6:pace*.7).addScaledVector(side,(across<0?-1:1)*(heavy?1.2:1+pace*.3))
  push.y=heavy?2.1:.5+pace*.12
  o.body.setLinvel(push,true)
}
function topple(arena,u,o){
  if(o.kind==='structure')return arena.structures?.press(o,u)
  if(o.toppled||o===arena.held||o.kind==='ground'||o.kind==='ruin'||o.kind==='tower'||o.kind==='bridge'||o.kind==='boat')return
  arena.activate(o)
  if(!o.body)return
  o.toppled=true
  const light=o.mass<SCRAP,tall=o.s.y>2.4
  // An old spruce weighs three tonnes, and a tank still rolls over its trunk.
  if(o.mass<LITTER||o.wild)letUnder(o)
  // It leaves with the speed of the part of the hull that it meets.
  at.subVectors(o.p,u.p).setY(0)
  const lateral=Math.sign(at.dot(side))||1
  push.crossVectors(spin,at).add(u.v).setY(0)
  const speed=Math.max(1.5,push.length())
  if(push.lengthSq()<.04)push.copy(at)
  push.setLength(speed*(light?1.05:.55)).addScaledVector(side,light?lateral*speed*.3:0)
  push.y+=light&&!tall?.9:0
  // The roots and the foot hold on longest: it falls away from the tank.
  at.copy(o.p)
  at.y+=tall?o.s.y*.26:0
  arena.kick(o,push.multiplyScalar(o.mass),at)
  if(!o.hit)arena.award(o.p,60)
  o.hit=true
  arena.emit('impact',at.setY(u.p.y-.5).clone(),light?1.1:2,dir)
}
// Small things that end up under the hull are flat afterwards.
function trample(arena,u,step){
  for(const o of arena.active){
    if(!o.toppled||o.squeeze||!o.body||o.mass>SCRAP||o.s.y>2.4)continue
    if(!inLane(o,u,2.6+step,1.5)||lane.depth>6)continue
    const {axis,sign}=upright(o),height=o.s[axis],by=clamp(.14/height,.08,1)
    o.squeeze={axis,sign,by,done:by}
    squeeze(o.parts,axis,sign,0,by)
    squeeze(o.streetDetail,axis,sign,0,by)
    squeeze(o.hulls,axis,sign,0,by)
    // Their close-ups are lists of their own and would stay upright.
    for(const list of [o.parts,o.streetDetail])if(list?.closeUp)list.closeUp=null
    o.s[axis]*=by
    o.p.y-=(height-o.s[axis])*.5
    if(o.hulls)arena.physics.reshape(o)
    else{
      o.collider.setHalfExtents(push.copy(o.s).multiplyScalar(.5))
      o.body.recomputeMassPropertiesFromColliders()
    }
    o.body.setTranslation(o.p,true)
    o.body.setLinvel(push.set(0,0,0),true)
  }
}

// Bars and frames that dangle in a hole bend out of the way. They stay in the picture,
// but the solver forgets them. Returns whether there were any.
function bend(b,p){
  let any=false
  for(let f=0;f<2;f++)for(const tile of b.rows[f]?.tiles??[]){
    if(tile.p.distanceToSquared(p)>64)continue
    for(const a of tile.parts)if(a.detail&&!a.cosmetic&&a.p.y-a.s.y*.5<p.y+1.6)any=a.cosmetic=true
  }
  return any
}
// The wall in front of the bow.
// What the hull has just broken out of a wall flies ahead of it and lands under the
// tracks. Between the bow and the lintel one panel would hold fifty tonnes.
function scatter(arena,p,speed){
  for(const o of arena.rubble){
    if(!o.body||o.mass>LITTER||o.p.distanceToSquared(p)>12)continue
    letUnder(o)
    o.body.setLinvel(push.copy(dir).multiplyScalar(speed*1.1+1.6).add(at.set(0,-.6,0)),true)
  }
}
// The walls around the stairs of an open tower are as strong as its corners.
const well={row:null,tile:null,strength:2.4}
function stairwell(b,p){
  if(!b.well)return null
  const {core}=floorPlan(b)
  if(!inWell(core,p))return null
  well.row=b.rows[0]
  well.tile=well.row.tiles[core.i*b.nz+core.j]
  return well.tile.alive?well:null
}
// Close enough together that no pier fits between two of them.
const lanes=[0,-1/3,1/3,-2/3,2/3,-1,1]
function breach(arena,u,b,ahead,half,speed,step,throttle,dt,state){
  let leaning=false
  // A hole of one bay is hardly wider than the hull. When it scrapes along its
  // neighbours, they are in the way too.
  state.scrape=throttle>.5&&speed<TOUGH[0][1]*.6?(state.scrape??0)+dt:0
  const reach=state.scrape>SCRAPE?half+.24:half+.02
  for(const k of lanes){
    from.copy(u.p).addScaledVector(side,k*reach)
    from.y-=.1
    const hit=arena.physics.ray(from,dir,ahead+.22+step,u,false,true)
    if(hit?.obj.kind!=='tower')continue
    const bay=stairwell(hit.obj,hit.p)??(hit.tile?.alive&&hit.row?hit:nearestTile(hit.obj,hit.p))
    if(!bay)continue
    const strength=bay.strength??bay.tile.strength,light=strength<=1
    leaning||=light
    if(speed<TOUGH.find(([most])=>strength<=most)[1]&&!(light&&state.lean>LEAN))continue
    if(!breakTile(bay.row,bay.tile))continue
    crash(arena,u,hit,bay,light?Math.min(1.7,speed*.3):speed*.74,state)
    speed*=light?.8:.26
    state.lean=0
  }
  state.lean=leaning&&throttle>.5&&speed<TOUGH[0][1]?(state.lean??0)+dt:0
  // Somebody else made this hole.
  if(leaning||state.scrape<SCRAPE*2)return
  state.scrape=SCRAPE
  if(!bend(b,at.copy(u.p).addScaledVector(dir,ahead)))return
  arena.changed.add(b)
  arena.rebuild()
}
// The bay is gone. `loss` is the speed that it cost.
function crash(arena,u,hit,bay,loss,state){
  arena.wound(hit.obj,[bay.tile],hit.p,'cut')
  bend(hit.obj,hit.p)
  arena.rebuild()
  scatter(arena,hit.p,Math.abs(u.v.dot(dir)))
  arena.emit('impact',hit.p.clone(),3.4+loss*.5,push.copy(dir).negate().clone(),hit.obj)
  u.body.applyImpulse(push.copy(dir).multiplyScalar(-u.mass*loss),true)
  if(loss>3)state.jolt=(state.jolt??0)+loss*7
}
function nearTower(arena,u){
  for(const b of arena.city.towers)if(Math.abs(b.x-u.p.x)<b.w*.5+6&&Math.abs(b.z-u.p.z)<b.d*.5+6&&b.rows.length)return b
  return null
}

// The cars that could be in the way within the next moments. Most of the others are
// streets away, so the whole city is only gone through a few times a second.
const CLOSE=28,AGAIN=12
function carsAround(arena,u,state){
  const list=state.cars??=[]
  if(state.scan-->0)return list
  state.scan=AGAIN
  list.length=0
  for(const car of arena.cars)if(Math.abs(car.p.x-u.p.x)<CLOSE&&Math.abs(car.p.z-u.p.z)<CLOSE)list.push(car)
  return list
}

// One step, before the solver moves the hull. `reach` is half of its length.
export function ram(arena,u,ground,throttle,turning,dt,state){
  const {speed}=ground,way=Math.abs(speed)>.25?Math.sign(speed):Math.sign(throttle)
  if(!way&&!turning)return
  dir.set(0,0,-(way||1)).applyQuaternion(u.q).setY(0).normalize()
  side.set(-dir.z,0,dir.x)
  from.copy(u.p)
  const pace=Math.abs(speed),step=pace*dt,reach=u.s.z*.5,half=u.s.x*.5,pressing=Math.abs(throttle)>.3
  state.stuck=pressing&&pace<.4?(state.stuck??0)+dt:0
  for(const car of carsAround(arena,u,state))if(car.body&&inLane(car,u,reach+LOOK+step,half))meetCar(arena,u,car,pace,step,pressing)
  const {response}=arena
  if(response){
    // What stands on a landing craft belongs to it, see landing-deck.js.
    for(const o of response.units)if(o!==u&&o.body&&!o.rotor&&o.kind!=='fighter'&&!o.aboard&&inLane(o,u,reach+LOOK+step,half))meetUnit(arena,u,o,pace,pressing)
    for(const o of response.parked)if(o!==u&&o.body&&!o.rotor&&inLane(o,u,reach+LOOK+step,half))meetUnit(arena,u,o,pace,pressing)
    for(const {u:o} of response.wrecks)if(o!==u&&o.body&&inLane(o,u,reach+LOOK+step,half))meetCar(arena,u,o,pace,step,pressing)
  }
  clearStreet(arena,u,reach,half,step,state.stuck>STUCK)
  if(state.stuck>STUCK)state.stuck=STUCK*.4
  if(pace<.4&&Math.abs(throttle)<.2)return
  trample(arena,u,step)
  const b=nearTower(arena,u)
  if(!b)return
  const loss=Math.min(pace*.4,clearRooms(arena,u,b,dir,pace))
  if(loss){
    scatter(arena,at.copy(u.p).addScaledVector(dir,reach),pace)
    u.body.applyImpulse(push.copy(dir).multiplyScalar(-u.mass*loss),true)
  }
  breach(arena,u,b,reach,half,pace,step,Math.abs(throttle),dt,state)
}
