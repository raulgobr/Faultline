import {vec,quat,rot,clamp,UP} from './common.js'
import {onLand,inWorld,waterPoint} from './world.js'
import {fracture} from './structure.js'
import {buildMissile,poseMissile} from './fighter-model.js'
import {cover} from './spawn-sight.js'
import {hang} from './boss-walk.js'
import {RACKS} from './boss-mesh.js'

// What leaves the barrels of Goliath. Whatever it breaks earns the player nothing,
// boss.js takes care of that for the whole step.
const SLUG=520                    // m/s
const WALLS=5,HOLE=6.6,DEEP=4.4   // bays in its way, and the tunnel through them
const LAST=8.6                    // the blast where it stops
const DIRECT=2.6,NEAR=8           // metres from its path
const HIT=15,GRAZED=5,IN_CRAFT=8  // armour, of 100. The player is meant to be hard to kill.
const FAR=760
const RANDOM=[0,14,22,11,26]      // metres by which the rockets of a salvo miss on purpose
const ROUND=238,SPREAD=.02
const WAVE=20,SLAM=15,THROW=15    // the stamp

const path=vec(),gap=vec(),side=vec(),place=vec(),way=vec(),raised=rot(.24)

export function fireMain(boss,p,dir){
  const {arena}=boss
  boss.slug={p:p.clone(),from:p.clone(),v:dir.clone().multiplyScalar(SLUG),walls:0,travel:0,met:false}
  boss.mark.lastShot=arena.time
  arena.emit('bossFire',p.clone(),1,dir.clone(),boss)
  boss.walk.vpitch+=.075*Math.cos(boss.guns.yaw)
  boss.walk.vroll+=.06*Math.sin(boss.guns.yaw)
}

// A direct hit goes right through the armour. Whoever is only close gets thrown.
// `last`: it stops here. Otherwise wait for the step in which it passes them.
function meet(boss,s,dir,length,last=false){
  const {arena,player}=boss,{response}=arena
  if(s.met||!boss.engaged)return
  const ahead=gap.subVectors(player.eye,s.p).dot(dir)
  if(ahead>length&&!last)return
  const along=clamp(ahead,0,length)
  const d=gap.addScaledVector(dir,-along).length()
  if(d>NEAR)return
  s.met=true
  const direct=d<DIRECT
  response.lastHurt=Math.min(response.lastHurt,arena.time-1)
  response.hurt({v:dir.clone(),power:direct?player.craft?IN_CRAFT:HIT:GRAZED*(1-(d-DIRECT)/(NEAR-DIRECT))+1,p:player.eye.clone()})
  if(!player.craft)player.velocity?.addScaledVector(d>.1?gap.divideScalar(d):UP,direct?24:13)
}

function stop(boss,s,p,dir,hit){
  const {arena}=boss
  meet(boss,s,dir,0,true)
  boss.slug=null
  arena.blast(p.clone(),LAST,dir.clone(),hit,boss.model.hull)
  if(hit?.obj?.kind!=='ground'||!onLand(p.x,p.z))return
  const bowl=arena.craters?.hit(p,LAST*.9,false)
  if(bowl)arena.excavate(bowl,p)
}
// One wall after the other, until there is something solid behind it.
export function advanceSlug(boss,dt){
  const s=boss.slug
  if(!s)return
  const {arena}=boss,dir=path.copy(s.v).normalize()
  let left=SLUG*dt
  for(let n=0;n<4&&left>0;n++){
    const hit=arena.physics.ray(s.p,dir,left,boss.model.hull,false),sea=waterPoint(s.p,dir,hit?.dist??left)
    const d=sea?s.p.distanceTo(sea):hit?.dist??left
    meet(boss,s,dir,d)
    if(sea){
      arena.emit('splash',sea,11)
      return stop(boss,s,sea,dir,null)
    }
    s.p.addScaledVector(dir,d)
    s.travel+=d
    left-=d
    if(!hit)break
    const {obj}=hit
    if(obj.kind==='tower'&&s.walls<WALLS){
      const tiles=fracture(obj,place.copy(s.p).addScaledVector(dir,DEEP*.45),HOLE*(1-s.walls*.08))
      arena.emit('pierce',s.p.clone(),6,hit.normal)
      if(tiles.length)arena.wound(obj,tiles,s.p.clone(),'blast')
      s.walls++
      s.p.addScaledVector(dir,DEEP)
      left-=DEEP
    }else if(obj.vehicle&&!obj.wrecked&&s.walls<WALLS){
      s.walls++
      obj.unpaid=true
      arena.damageVehicle(obj,s.p.clone(),dir.clone().negate(),1)
      s.p.addScaledVector(dir,DEEP)
    }else if(obj.boss)s.p.addScaledVector(dir,DEEP)
    else return stop(boss,s,s.p,dir,hit)
  }
  if(s.travel>FAR||!inWorld(s.p.x,s.p.z,-30)||s.p.y>190)boss.slug=null
}

// The first rocket of a salvo knows where it wants to go. The others come down
// around that place, so that standing still is a bad idea.
export function fireRocket(boss,n){
  const {arena,guns:g,model:{deck}}=boss,{response}=arena
  if(!response||response.missiles.length>=12)return
  const [x,y,z]=RACKS[n&1],q=quat().copy(deck.q).multiply(raised)
  const p=vec(x+((n>>1)%3-1)*.58,y+(n%3?.31:-.31)+.35,z-1.9).applyQuaternion(deck.q).add(deck.p)
  const goal=g.known.clone(),r=RANDOM[n%RANDOM.length],angle=boss.random()*Math.PI*2
  goal.x+=Math.cos(angle)*r
  goal.z+=Math.sin(angle)*r
  goal.y=Math.max(n?goal.y-3:goal.y,1)
  // Up first and then down on it, or the first roof would get them all.
  const far=Math.hypot(goal.x-p.x,goal.z-p.z)
  const via=vec((p.x+goal.x*2)/3,Math.max(p.y,goal.y)+clamp(far*.3,16,75),(p.z+goal.z*2)/3)
  const m=Object.assign(buildMissile(),{p,v:way.set(0,0,-1).applyQuaternion(q).multiplyScalar(46).clone(),q,unit:deck,
    age:0,burning:false,homing:false,blind:n>0,struck:false,goal,via,lookAt:0})
  poseMissile(m)
  response.missiles.push(m)
  arena.emit('missileLaunch',p.clone(),1,m.v.clone().normalize(),m)
}

export function fireChin(boss,chin,s){
  const {arena,model:{hull}}=boss
  way.set(0,0,-1).applyQuaternion(chin.q).applyQuaternion(hull.q)
  place.set(s*.26,-.05,-3).applyQuaternion(chin.q).add(chin.origin)
  hang(hull,place,side)
  chin.flash=1
  if(!arena.response?.launch(hull,side,way,ROUND,SPREAD,false,chin,0))return
  // Twenty millimetres. They count, where the bullets of a patrol do not.
  arena.response.shots.at(-1).power=.95
}

// The foot comes down on purpose. The wave runs along the ground: whoever is in the
// air at that moment does not feel it.
export function slam(boss,p){
  const {arena,player,model:{hull}}=boss
  arena.emit('bossStep',p.clone(),2.2,UP,boss)
  arena.shock(p.clone().setY(p.y+.6),WAVE,1,hull)
  arena.crowd?.impact?.(p,6.5,9,p)
  if(!boss.engaged)return
  const d=Math.hypot(player.eye.x-p.x,player.eye.z-p.z),high=player.eye.y-p.y
  if(d>WAVE+4||high>9||cover(arena,p.clone().setY(p.y+2),gap.set(player.eye.x-p.x,0,player.eye.z-p.z).divideScalar(Math.max(.1,d)),d-.5,hull)?.obj?.kind==='tower')return
  const share=clamp(1.15-d/(WAVE+4),0,1)*(high>3.2?.5:1)
  arena.response.hurt({v:gap.clone(),power:Math.max(1,(player.craft?4:SLAM)*share),p:p.clone()})
  if(!player.craft)player.velocity?.addScaledVector(gap.setY(.75).normalize(),THROW*share)
}
