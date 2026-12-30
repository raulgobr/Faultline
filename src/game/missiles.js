import {Matrix4} from 'three'
import {vec,quat,clamp,UP} from './common.js'
import {onLand,waterPoint} from './world.js'
import {buildMissile,poseMissile,RAILS} from './fighter-model.js'
import {cover} from './spawn-sight.js'

// Guided missiles of the F-16s. The seeker follows the player along a clear line
// and otherwise makes for the place where it last saw them. It cannot turn as
// tightly as a player can: a late dodge or a building in between saves them, and
// the building pays for it.
const DROP=.17,BURN=2.5       // seconds until the motor lights, and how long it burns
const THRUST=88,TOP=250,DRAG=12
const TURN=1.7                // rad/s
const FUSE=8.5                // it goes off this far from the player: near enough to
const BLAST=7.4,HARM=8        // hurt, far enough to leave something to be seen
const PUSH=8,HURT=14
const LIFE=8.5
const LOOK=.1                 // seconds between two looks of the seeker
const DIVE=135,LEAD=70        // it dives at the target from this far out and up
const NEAR=42                 // a wall this close to the target is worth a missile too
const WARNED=640
const CAUGHT=1.7              // a round that passes this close destroys it
const swings=[0,.36,-.36,.72,-.72]
const aim=vec(),dir=vec(),axis=vec(),gap=vec(),path=vec(),up=vec(),side=vec(),basis=new Matrix4()

function face(m){
  dir.copy(m.v).normalize()
  side.crossVectors(dir,UP)
  if(side.lengthSq()<1e-4)side.set(1,0,0)
  up.crossVectors(side.normalize(),dir)
  m.q.setFromRotationMatrix(basis.makeBasis(side,up,dir.negate()))
}

// The way to the target: straight if nothing is in between, else over the roofs
// and down along the street. Between towers there is often no clear line at all.
// Then the nearest wall gets it, as long as that wall is close to the target.
export function approach(arena,u,target){
  const d=aim.subVectors(target,u.p).length()
  if(!cover(arena,u.p,aim.divideScalar(d),d-1,u))return {direct:true}
  const bearing=Math.atan2(u.p.x-target.x,u.p.z-target.z)
  let second=null
  for(const swing of swings){
    const via=vec(target.x+Math.sin(bearing+swing)*DIVE,Math.max(target.y+DIVE*.95,u.p.y),target.z+Math.cos(bearing+swing)*DIVE)
    const way=aim.subVectors(via,u.p).length()
    if(cover(arena,u.p,aim.divideScalar(way),way,u))continue
    const drop=aim.subVectors(target,via).length(),wall=cover(arena,via,aim.divideScalar(drop),drop-1,u)
    if(!wall)return {via}
    if(!second&&wall.p.distanceTo(target)<NEAR)second={via}
  }
  return second
}

export function launchMissile(response,u,{via=null}={}){
  const m=Object.assign(buildMissile(),{p:RAILS[RAILS.length-u.stores].clone().applyQuaternion(u.q).add(u.p),
    v:u.v.clone().addScaledVector(u.top,-6),q:quat(),unit:u,age:0,burning:false,homing:false,struck:false,
    goal:response.lastKnown.clone(),via,lookAt:0})
  face(m)
  poseMissile(m)
  response.missiles.push(m)
  u.lastShot=response.arena.time
  response.arena.emit('missileLaunch',m.p.clone(),1,m.v.clone().normalize(),m)
  return m
}

// The seeker sees the player or it does not. Vanishing always shakes it off.
function seek(response,m,t){
  const {arena,player}=response
  if(t>=m.lookAt){
    m.lookAt=t+LOOK
    const d=aim.subVectors(player.eye,m.p).length()
    m.homing=!response.hidden&&!(player.arrival>0)&&(d<4||!cover(arena,m.p,aim.divideScalar(d),d-1,m.unit.body?m.unit:null))
  }
  if(!m.homing)return
  m.goal.copy(player.eye)
  // Lead a little. The rest is left to the turn rate.
  if(player.velocity)m.goal.addScaledVector(player.velocity,Math.min(.8,m.p.distanceTo(player.eye)/m.v.length())*.6)
}

function guide(m,dt){
  const speed=m.v.length()
  dir.copy(m.v).divideScalar(speed)
  if(m.age>DROP){
    // Turn in early at the corner above the roofs: it needs room to come round.
    if(m.via&&m.p.distanceToSquared(m.via)<LEAD*LEAD)m.via=null
    aim.subVectors(m.via??m.goal,m.p).normalize()
    const angle=Math.acos(clamp(dir.dot(aim),-1,1)),most=TURN*dt
    if(angle>1e-4&&axis.crossVectors(dir,aim).lengthSq()>1e-9)dir.applyAxisAngle(axis.normalize(),Math.min(angle,most))
  }
  m.v.copy(dir).multiplyScalar(m.burning?Math.min(TOP,speed+THRUST*dt):Math.max(90,speed-DRAG*dt))
}

// What responders blow up earns the player nothing, not even stars.
function explode(response,m,p,way,hit){
  const {arena,player}=response,{missiles}=response,before=arena.unpaid
  missiles.splice(missiles.indexOf(m),1)
  arena.unpaid=true
  try{
    arena.blast(p.clone(),BLAST,way,hit,null,m)
    const bowl=hit?.obj?.kind==='ground'&&onLand(p.x,p.z)&&arena.craters?.hit(p,BLAST,false)
    if(bowl)arena.excavate(bowl,p)
  }finally{arena.unpaid=before}
  const d=gap.subVectors(player.eye,p).length()
  if(d>HURT||response.hidden)return
  gap.divideScalar(Math.max(.1,d))
  if(d>1.6&&cover(arena,p,gap,d-.4,null))return
  const near=clamp((HURT-d)/(HURT-FUSE-.5),0,1)
  response.hurt({v:way,power:Math.max(1,HARM*near)})
  player.velocity?.addScaledVector(gap,PUSH*near)
}

// Faster and faster beeps while one is on its way to the player.
function warn(response,m,d,t){
  if(!m.homing||d>WARNED)return
  response.incoming=Math.min(response.incoming,d)
  if(t<response.beepAt)return
  response.beepAt=t+clamp(d/900,.08,.5)
  response.arena.emit('missileWarning',response.player.eye.clone(),1-d/WARNED)
}

// How far along this step it comes within reach of the player, or -1.
function reached(m,way,eye,step){
  const along=gap.subVectors(eye,m.p).dot(way),aside=gap.lengthSq()-along*along
  if(aside>FUSE*FUSE)return -1
  const at=along-Math.sqrt(FUSE*FUSE-aside)
  return at<=step&&along>-FUSE?Math.max(0,at):-1
}

export function advanceMissiles(response,dt){
  const {arena,player,missiles}=response,t=arena.time
  response.incoming=Infinity
  for(let i=missiles.length-1;i>=0;i--){
    const m=missiles[i]
    m.age+=dt
    m.burning=m.age>DROP&&m.age<DROP+BURN
    seek(response,m,t)
    guide(m,dt)
    const step=m.v.length()*dt,way=path.copy(m.v).normalize()
    if(m.struck||m.age>LIFE){explode(response,m,m.p,way.clone(),null);continue}
    const hit=arena.physics.ray(m.p,way,step,m.age<.7&&m.unit.body?m.unit:null,true)
    const sea=waterPoint(m.p,way,hit?.dist??step)
    const near=reached(m,way,player.eye,sea?0:hit?.dist??step)
    if(near>=0&&!response.hidden&&!(player.arrival>0)){
      explode(response,m,m.p.clone().addScaledVector(way,near),way.clone(),null)
    }else if(sea){
      arena.emit('splash',sea,6)
      explode(response,m,sea,way.clone(),null)
    }else if(hit)explode(response,m,hit.p,way.clone(),hit)
    else{
      m.p.addScaledVector(m.v,dt)
      face(m)
      poseMissile(m)
      warn(response,m,m.p.distanceTo(player.eye),t)
    }
  }
}

// A shot of the player that crosses the path of a missile. Both move in this
// step, so compare them in the frame of the missile. Returns where it was hit.
export function intercept(arena,p,way,reach,dt){
  const list=arena.response?.missiles
  if(!list?.length)return null
  for(const m of list){
    if(m.struck)continue
    axis.copy(way).multiplyScalar(reach).addScaledVector(m.v,-dt)
    gap.subVectors(m.p,p)
    const s=clamp(gap.dot(axis)/Math.max(1e-6,axis.lengthSq()),0,1)
    if(gap.addScaledVector(axis,-s).lengthSq()>CAUGHT*CAUGHT)continue
    m.struck=true
    arena.award(m.p,450)
    return m.p.clone()
  }
  return null
}
// An explosion takes missiles nearby with it, on their next step.
export function upset(response,p,size){
  for(const m of response.missiles)if(m.age>.4&&m.p.distanceToSquared(p)<size*size)m.struck=true
}
