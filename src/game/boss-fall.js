import R from '@dimforge/rapier3d-simd-compat'
import {vec,quat,clamp,MAT,H,UP} from './common.js'
import {groundAt,onLand,WATER} from './world.js'
import {above} from './terrain-contact.js'
import {gravity} from './gravity.js'
import {fracture} from './structure.js'
import {survey} from './boss-crush.js'
import {glowing} from './boss-model.js'
import {BURNT,WORN} from './boss-mesh.js'
import {REACH as LONGEST,follow,poseLegs} from './boss-walk.js'
import {poseGuns} from './boss-guns.js'

// The end of Goliath. It sinks to its knees, burning, and then goes over like a felled
// tree: slowly at first, about the edge that it leans to, then with all its weight.
// Where it hits, the solver gets it with that momentum, the trunk in one piece and the
// legs hanging from it by their joints. A moment later its magazines go up.
export const SINKING=3            // seconds until it tips over
const TIPPED=14                   // after this long it goes up, wherever it is
const FUSE=1.5                    // seconds from the impact to the explosion
const EDGE=2.4,PUSH=.34           // metres to the edge that it turns about, rad/s at first
const WEIGHT=.75                  // share of gravity that turns a tall body that falls over
const DOWN=1.3,LOW=6.3            // rad and metres at which the solver takes over
const SETTLED=[.25,2.6]           // seconds after that in which it comes to rest
const DRAG=.84                    // of its speed is left after every wall that it breaks
const REACHES=[14,19,25]          // metres to the building that it falls against
const TORN=5.2,TEARS=12,TEAR=.12  // what it breaks out of that building
const ROOM=3.4
const BOOM=15
const COOL=9                      // seconds in which the glow of the wreck fades

const at=vec(),v=vec(),w=vec(),axis=vec(),arm=vec(),back=quat(),over=quat()

// It always goes over its side: against a building if there is one, else into the
// water, and rather not on top of the player.
const inside=(towers,x,z)=>towers.some(b=>b.rows.length>1&&Math.abs(x-b.x)<b.w*.5&&Math.abs(z-b.z)<b.d*.5)
export function fallDirection(boss){
  const {walk,player}=boss,{x,z}=walk.at,c=Math.cos(walk.yaw),s=-Math.sin(walk.yaw)
  survey(boss)
  let best=1,least=Infinity
  for(const side of [1,-1]){
    let cost=60
    for(const r of REACHES){
      const u=x+c*side*r,w=z+s*side*r
      if(inside(boss.towers,u,w)){cost=r;break}
      if(!onLand(u,w)){cost=r+8;break}
    }
    if(Math.hypot(player.eye.x-x-c*side*12,player.eye.z-z-s*side*12)<15)cost+=30
    if(cost<least){least=cost;best=side}
  }
  return vec(c*best,0,s*best)
}

// Moves the parts of a body into the frame of another one that carries it from now on.
function weld(trunk,o){
  back.copy(trunk.q).invert()
  const q=back.clone().multiply(o.q),p=o.p.clone().sub(trunk.p).applyQuaternion(back)
  const into=a=>({...a,p:a.p.clone().applyQuaternion(q).add(p),q:q.clone().multiply(a.q)})
  o.rest={p,q}
  trunk.full.push(...o.full.map(into))
  trunk.distant.push(...o.distant.map(into))
  trunk.casters.push(...o.casters.map(into))
  trunk.hulls.push(...o.hulls.map(a=>({p:a.p.clone().applyQuaternion(q).add(p),q:q.clone().multiply(a.q),s:a.s.clone(),
    weight:a.s.x*a.s.y*a.s.z*.35})))
  trunk.mass+=o.mass
}
function burn(o){
  for(const a of new Set([...o.full,...o.distant])){
    if(a.mat===MAT.GLOW||a.mat===MAT.DEVICE){a.mat=MAT.PLAIN;a.param=0;a.color=0x141210;continue}
    a.color=((a.color&0xfcfcfc)>>>2)+0x120e0a
    // The finishes in its meshes do not follow that colour. They get their soot in the
    // shader, and the hull comes by here twice.
    if(a.param<=WORN.BODY&&a.param>WORN.BODY-BURNT)a.param-=BURNT
  }
}
function release(boss,o,pivot){
  const {arena}=boss
  // Debris like any other from here on: contacts slow it down and never throw it.
  Object.assign(o,{military:false,wrecked:true,hit:true,unpaid:true,crushed:true,v:null})
  arena.activate(o)
  if(!o.body)return
  arm.subVectors(o.p,pivot)
  o.body.setLinvel(v.crossVectors(axis,arm).multiplyScalar(boss.fall.spin),true)
  o.body.setAngvel(w.copy(axis).multiplyScalar(boss.fall.spin),true)
  o.body.enableCcd(true)
}
function hinge(boss,a,b,p){
  const {scene}=boss.arena.physics
  const local=o=>at.copy(p).sub(o.p).applyQuaternion(back.copy(o.q).invert()).clone()
  const joint=scene.createImpulseJoint(R.JointData.spherical(local(a),local(b)),a.body,b.body,true)
  joint.setContactsEnabled(false)
  boss.joints.push(joint)
}

// The legs on the far side push until it goes over.
function lean(boss){
  const {fall,model:{hull,legs},walk}=boss
  fall.tipped=true
  fall.angle=0
  fall.spin=PUSH
  fall.height=walk.ride
  fall.from={p:hull.p.clone(),q:hull.q.clone()}
  fall.pivot=hull.p.clone().addScaledVector(fall.dir,EDGE)
  fall.pivot.y-=fall.height
  // Its knees stay above the street, whatever the hull does.
  walk.upright=fall.from.q
  for(const leg of legs)leg.stamp=false
  boss.arena.emit('steelGroan',hull.p.clone(),4,fall.dir,hull)
}
function goOver(boss,dt){
  const {fall,model:{hull,legs}}=boss,{pivot,from,height}=fall
  fall.spin+=WEIGHT*gravity/Math.hypot(EDGE,height)*Math.sin(fall.angle-Math.atan2(EDGE,height))*dt
  fall.angle+=fall.spin*dt
  axis.crossVectors(UP,fall.dir).normalize()
  over.setFromAxisAngle(axis,fall.angle)
  hull.p.copy(from.p).sub(pivot).applyQuaternion(over).add(pivot)
  hull.q.copy(over).multiply(from.q)
  // Feet on the far side come off the ground when their legs are too short.
  for(const leg of legs)dragFoot(hull,leg)
  poseLegs(boss)
  poseGuns(boss)
  follow(boss,dt)
  if(tear(boss,hull,9))fall.spin*=DRAG
  const caught=fall.spin<.16&&fall.angle>.6
  if(fall.angle>DOWN||hull.p.y-pivot.y<LOW||caught){
    fall.looseAt=boss.arena.time
    clear(boss)
    tip(boss)
  }
}
function dragFoot(hull,leg){
  at.copy(leg.hip).applyQuaternion(hull.q).add(hull.p)
  arm.copy(leg.ground).sub(at)
  const d=arm.length()
  if(d<LONGEST)return
  leg.ground.copy(at).addScaledVector(arm,LONGEST/d)
  leg.planted=false
}
// The solver throws out whatever begins inside of a wall. So there must be none.
function clear(boss){
  const {hull,legs}=boss.model
  for(const probe of PROBES)breakOut(boss,at.set(...probe).applyQuaternion(hull.q).add(hull.p),ROOM)
  for(const leg of legs)for(const share of [0,.35,.7])breakOut(boss,at.lerpVectors(leg.knee,leg.ankle,share),ROOM)
}

// Hands it over to the solver, already on its way down.
function tip(boss){
  const {model,arena,fall}=boss,{hull,deck,gun,head,wings,legs}=model
  axis.crossVectors(UP,fall.dir).normalize()
  boss.apart=[deck,gun,head,...wings]
  hull.loose={full:hull.full.slice(),distant:hull.distant.slice(),casters:hull.casters.slice(),hulls:hull.hulls.slice(),mass:hull.mass}
  for(const o of boss.apart){
    weld(hull,o)
    arena.remove(o)
  }
  for(const o of model.bodies)burn(o)
  burn(hull)
  hull.plain=[...hull.plain,...boss.apart.flatMap(o=>o.plain.map(a=>({...a,p:a.p.clone().applyQuaternion(o.rest.q).add(o.rest.p),q:o.rest.q.clone().multiply(a.q)})))]
  const {pivot}=fall
  hull.s.set(8,6,16)
  release(boss,hull,pivot)
  for(const leg of legs){
    // Shin and foot stay together.
    weld(leg.shin,leg.foot)
    arena.remove(leg.foot)
    release(boss,leg.thigh,pivot)
    release(boss,leg.shin,pivot)
    if(!hull.body||!leg.thigh.body||!leg.shin.body)continue
    hinge(boss,hull,leg.thigh,leg.thigh.p.clone())
    hinge(boss,leg.thigh,leg.shin,leg.knee.clone())
  }
  boss.wreck=[hull,...legs.flatMap(a=>[a.thigh,a.shin])]
}

// The front of a building does not stop a hundred and fifty tonnes.
const PROBES=[[2.4,9.2,3.6],[-2.4,9.2,3.6],[2.9,6.6,1.2],[-2.9,6.6,1.2],[4,-1,-6],[-4,-1,-6],[4,-1,6],[-4,-1,6],[3.4,6,-3],[-3.4,6,-3],[3.4,6,4],[-3.4,6,4],[0,4,-14]]
function breakOut(boss,p,radius){
  const {arena}=boss
  for(const b of boss.towers){
    if(!b.rows.length||Math.abs(p.x-b.x)>b.w*.5+1.4||Math.abs(p.z-b.z)>b.d*.5+1.4||p.y>b.base+b.rows.length*H+1)continue
    const tiles=fracture(b,p,radius)
    if(!tiles.length)continue
    arena.wound(b,tiles,p.clone(),'impact')
    return true
  }
  return false
}
function tear(boss,hull,speed){
  const {arena,fall}=boss,t=arena.time
  if(t<fall.tearAt||fall.tears>=TEARS||speed<2.4)return false
  for(let n=0;n<PROBES.length;n++){
    at.set(...PROBES[(fall.probe+n)%PROBES.length]).applyQuaternion(hull.q).add(hull.p)
    if(!breakOut(boss,at,TORN))continue
    fall.probe+=n+1
    fall.tears++
    fall.tearAt=t+TEAR
    arena.emit('impact',at.clone(),4.7,fall.dir)
    return true
  }
  return false
}

// The magazines. What was one hull flies apart into what it was made of.
function burst(boss){
  const {arena,model:{hull}}=boss,{scene}=arena.physics,p=hull.p.clone(),gone=!hull.body
  boss.fall.burst=true
  boss.state='wreck'
  arena.emit('bossFall',p.clone(),3,UP,boss)
  // A run ends with him, see ending.js. In the sandbox the next one may come after AGAIN in
  // boss.js, and stars that it holds come back at once.
  if(arena.score.mode==='sandbox')arena.emit('notice',p.clone(),1,null,{text:'Goliath is down',
    sub:arena.response?.fixed<0?'The army falls back to four stars':'The next one needs seven minutes',tone:'good'})
  for(const j of boss.joints)if(scene.getImpulseJoint?.(j.handle)===j)scene.removeImpulseJoint(j,true)
  boss.joints.length=0
  if(!gone){
    const spin=hull.body.linvel(),{loose}=hull
    arena.remove(hull)
    Object.assign(hull,{full:loose.full,distant:loose.distant,casters:loose.casters,hulls:loose.hulls,mass:loose.mass,active:false,
      plain:null,parts:loose.full})
    throwOut(boss,hull,p,.25,spin)
    for(const o of boss.apart){
      o.p.copy(o.rest.p).applyQuaternion(hull.q).add(p)
      o.q.copy(hull.q).multiply(o.rest.q)
      throwOut(boss,o,p,1,spin)
    }
  }
  arena.blast(p.clone().setY(Math.max(p.y,WATER+1)),BOOM,null,null,null)
  if(!onLand(p.x,p.z))return arena.emit('splash',p.clone().setY(WATER),14)
  for(let i=0;i<4;i++){
    at.set(boss.random()*9-4.5,.5,boss.random()*13-6.5).applyQuaternion(hull.q).add(p)
    arena.emit('fire',at.clone().setY(Math.max(at.y,arena.streetHeight(at)+.6)),4.4,null,hull)
  }
  const bowl=above(p)<9&&arena.craters?.hit(at.copy(p).setY(groundAt(p.x,p.z)),8.4,false)
  if(bowl)arena.excavate(bowl,at)
}
function throwOut(boss,o,from,share,carried){
  const {arena}=boss
  Object.assign(o,{military:false,wrecked:true,hit:true,unpaid:true,crushed:true,active:false,parts:o.full,plain:null})
  if(!arena.objects.includes(o))arena.objects.push(o)
  arena.physics.attach(o)
  o.active=true
  arena.active.add(o)
  v.subVectors(o.p,from).setY(0)
  if(v.lengthSq()<.2)v.set(boss.random()-.5,0,boss.random()-.5)
  v.setLength(3+6*share).y=2+share*(4+boss.random()*5)
  o.body.setLinvel(v.add(at.copy(carried).multiplyScalar(.3)),true)
  o.body.setAngvel(w.set(boss.random()-.5,boss.random()-.5,boss.random()-.5).multiplyScalar(3.2*share),true)
  o.body.enableCcd(true)
}

export function advanceFall(boss,dt){
  const {arena,fall,model:{hull}}=boss,t=arena.time
  if(!fall||fall.burst)return cool(boss,t)
  const age=t-fall.at
  if(t>=fall.sparkAt&&age<TIPPED){
    fall.sparkAt=t+.32+boss.random()*.3
    at.set(boss.random()*8-4,boss.random()*6-1,boss.random()*13-6.5).applyQuaternion(hull.q).add(hull.p)
    arena.emit(boss.random()<.4?'fire':'spark',at.clone(),boss.random()<.4?2.6:3,UP)
  }
  if(age<SINKING)return
  if(!fall.tipped)lean(boss)
  if(!fall.looseAt)return goOver(boss,dt)
  if(!hull.body||!arena.active.has(hull)&&!hull.active){burst(boss);return}
  const u=hull.body.linvel(),speed=Math.hypot(u.x,u.y,u.z)
  tear(boss,hull,speed)
  // It has come down once its fall is broken.
  const down=t-fall.looseAt
  if(!fall.landedAt&&down>SETTLED[0]&&(-u.y<2||down>SETTLED[1]||hull.p.y<WATER+1))touchDown(boss,hull,t)
  if(fall.landedAt&&t>fall.landedAt+FUSE||age>TIPPED)burst(boss)
}
function touchDown(boss,hull,t){
  const {arena,fall}=boss,p=hull.p.clone()
  fall.landedAt=t
  arena.emit('bossFall',p.clone(),2,UP,boss)
  if(!onLand(p.x,p.z)){
    arena.emit('splash',p.setY(WATER),16)
    return
  }
  arena.crowd?.impact?.(p,9,10,p)
  const level=groundAt(p.x,p.z)
  arena.shock(p.clone().setY(level+1),15,.8,hull)
  const bowl=p.y<level+8&&arena.craters?.hit(p.clone().setY(level),6.4,false)
  if(bowl)arena.excavate(bowl,p)
}
function cool(boss,t){
  if(!boss.fall||t>boss.fall.at+TIPPED+COOL)boss.leaveWreck()
}
// What still glows while it sinks: the radiators flicker and go out.
export function flicker(boss,t){
  const share=clamp(1-(t-boss.fall.at)/SINKING,0,1),{wings,gun,hull}=boss.model
  const c=glowing(share*(.55+.45*Math.sin(t*31)*Math.sin(t*17)))
  for(const wing of wings)wing.glow.color=c
  for(const a of gun.coils)a.color=c
  hull.stern.color=glowing(share)
}
