import {vec,quat,clamp,damp} from './common.js'
import {hang,wrap} from './boss-walk.js'
import {poseChin,heat,joints} from './boss-model.js'
import {fireMain,fireRocket,fireChin} from './boss-shots.js'

// Everything of Goliath that turns: the deck on its ring, the great gun, the radiators,
// the head and the cannons under the bow. The great gun follows one rhythm that can be
// learned: it winds up for two seconds while the radiators stand open, holds still for
// the last of it, and then goes through whatever is in the way.
export const CHARGE=2.1           // seconds from the first glow to the shot
export const HELD=1.45            // from here on the gun does not follow any more
const RELOAD=8.4,VENTING=1.7      // seconds until the next one, and the radiators after it
const RANGE=430,CLOSE=17          // metres
const TRAVERSE=.62,ELEVATE=.45,SPIN=1.1 // rad/s and rad/s²
const PITCH=[-.62,.95]            // down over the bow, and up
const AIMED=.14                   // rad: it does not wind up before it looks that way
const RECOIL=1.15,SETTLE=1.5
const OPEN=1.42                   // rad, a radiator swung out
const NECK=1.35,NOD=[-1.05,.6],LOOK=1.6
const SALVO=5,GAP=.17,BETWEEN=14.5 // rockets
const ROCKETS=[48,420]
const BURST=8,ROUND=.085,PAUSE=[1.9,3.4],SHORT=235 // the cannons under the bow
const ARC=2.1
const GLANCE=.2,MEMORY=6          // seconds between two looks, and how long it knows
const SIGHT=460,WALLS=(1<<16)|1

const aim=vec(),local=vec(),eye=vec(),lead=vec()
const inverse=quat(),spin=quat(),tip=quat(),Y=vec(0,1,0),X=vec(1,0,0)
export const createGuns=t=>({yaw:0,turn:0,pitch:.05,vents:0,charge:0,from:0,line:vec(),held:false,recoil:0,idle:.12,
  mainAt:t+7,cooledAt:0,salvoAt:t+11,rockets:0,rocketAt:0,burstAt:t+4,rounds:0,roundAt:0,chin:0,
  look:0,nod:-.1,known:vec(),seenAt:-Infinity,lookAt:0,sees:false,shots:0})

const roll=(boss,a,b)=>a+(b-a)*boss.random()
// Whether anything stands between its mast and the player. Dust and cars do not count.
function glance(boss,t){
  const {arena,player,guns:g,model:{deck}}=boss
  g.lookAt=t+GLANCE
  g.sees=false
  if(!boss.engaged)return
  eye.set(-1.9,7.8,3.5).applyQuaternion(deck.q).add(deck.p)
  const d=aim.subVectors(player.eye,eye).length()
  g.sees=d<SIGHT&&!arena.physics.first?.(eye,aim.divideScalar(d),d-1.5,WALLS,null,null,true)
  if(g.sees)g.seenAt=t
}
// It knows what the others know, and it remembers for a while.
function remember(boss,t){
  const {guns:g,player,arena:{response}}=boss
  if(t>=g.lookAt)glance(boss,t)
  if(g.sees)g.known.copy(player.eye)
  else if(response&&!response.searching&&response.lostAt===undefined&&response.level>0)g.known.copy(response.lastKnown)
}

const angles={yaw:0,pitch:0}
// Where a direction lies, seen from a body: turn and height.
function seen(q,dir){
  local.copy(dir).applyQuaternion(inverse.copy(q).invert())
  angles.yaw=Math.atan2(-local.x,-local.z)
  angles.pitch=Math.atan2(local.y,Math.hypot(local.x,local.z))
  return angles
}
export const mouth=(boss,out,back=0)=>hang(boss.model.gun,lead.copy(joints.bore).setZ(joints.bore.z+back),out)
export const barrel=(boss,out)=>out.set(0,0,-1).applyQuaternion(boss.model.gun.q)

function train(boss,dt,dir){
  const {guns:g,model}=boss,{yaw,pitch}=seen(model.hull.q,dir),off=wrap(yaw-g.yaw)
  const most=boss.broken>1?TRAVERSE*.6:TRAVERSE
  g.turn+=clamp(clamp(off*2.4,-most,most)-g.turn,-SPIN*dt,SPIN*dt)
  g.yaw=wrap(g.yaw+g.turn*dt)
  g.pitch+=clamp(clamp(pitch,...PITCH)-g.pitch,-ELEVATE*dt,ELEVATE*dt)
  return Math.hypot(off,clamp(pitch,...PITCH)-g.pitch)
}

function mainGun(boss,dt,t){
  const {guns:g,arena,model}=boss
  g.recoil=Math.max(0,g.recoil-dt/SETTLE)
  aim.subVectors(g.known,model.gun.p)
  const range=aim.length(),off=train(boss,dt,g.held?g.line:aim.divideScalar(range))
  if(!g.charge){
    const knows=boss.engaged&&t-g.seenAt<MEMORY&&range<RANGE&&range>CLOSE
    if(!knows||t<g.mainAt||off>AIMED||g.rockets||boss.stamping>=0)return
    g.from=t
    g.charge=1e-3
    g.held=false
    arena.emit('bossCharge',mouth(boss,vec()),1,barrel(boss,vec()),boss)
    return
  }
  if(!boss.engaged){
    // The player is gone. It lets the charge go to waste.
    g.charge=Math.max(0,g.charge-dt*.8)
    if(!g.charge){g.held=false;g.mainAt=t+2.5}
    g.from=t-g.charge*CHARGE
    return
  }
  g.charge=Math.min(1,(t-g.from)/CHARGE)
  if(!g.held&&t-g.from>=HELD){g.held=true;barrel(boss,g.line)}
  if(g.charge<1)return
  fireMain(boss,mouth(boss,vec()),barrel(boss,vec()))
  g.charge=0
  g.held=false
  g.recoil=1
  g.shots++
  g.cooledAt=t+VENTING
  g.mainAt=t+RELOAD*roll(boss,.92,1.2)*(boss.hp<boss.maxHp*.4?.85:1)
}

function rockets(boss,t){
  const {guns:g,model}=boss
  if(!g.rockets){
    if(t<g.salvoAt||g.charge||!boss.engaged||t-g.seenAt>MEMORY)return
    const d=g.known.distanceTo(model.deck.p)
    if(d<ROCKETS[0]||d>ROCKETS[1]){g.salvoAt=t+1.5;return}
    g.rockets=SALVO
    g.rocketAt=t
  }
  if(t<g.rocketAt)return
  g.rocketAt=t+GAP
  fireRocket(boss,SALVO-g.rockets)
  if(!--g.rockets)g.salvoAt=t+BETWEEN*roll(boss,.85,1.25)
}

// The cannons follow the player on their own, first the one and then the other.
function cannons(boss,dt,t){
  const {guns:g,model,player}=boss,chins=model.hull.chins
  for(let i=0;i<2;i++){
    const c=chins[i],near=boss.engaged&&g.sees
    hang(model.hull,c.origin,eye)
    aim.subVectors(near?player.eye:g.known,eye)
    const d=aim.length()
    if(near&&player.velocity)aim.addScaledVector(player.velocity,Math.min(.9,d/SHORT))
    const {yaw,pitch}=seen(model.hull.q,aim.normalize())
    const wanted=near&&Math.abs(yaw)<ARC?yaw:0
    c.yaw=damp(c.yaw,wanted,3.4,dt)
    c.pitch=damp(c.pitch,near?clamp(pitch,-.95,1.15):-.12,3.4,dt)
    c.flash=Math.max(0,c.flash-dt*11)
    c.ready=near&&d<SHORT&&Math.abs(yaw)<ARC&&Math.abs(c.yaw-yaw)<.09
    c.q.copy(spin.setFromAxisAngle(Y,c.yaw)).multiply(tip.setFromAxisAngle(X,c.pitch))
    poseChin(c)
  }
  if(!g.rounds){
    if(t<g.burstAt)return
    // A flyer gets most of it. Somebody on foot has other worries.
    const i=chins[0].ready?0:chins[1].ready?1:-1
    if(i<0||!player.flying&&!player.craft&&boss.random()<.5){g.burstAt=t+(i<0?.3:1.2);return}
    g.chin=chins[1].ready&&boss.random()<.5?1:i
    g.rounds=BURST
    g.roundAt=t
  }
  if(t<g.roundAt)return
  g.roundAt=t+ROUND
  const c=chins[g.chin]
  if(c.ready)fireChin(boss,c,g.rounds&1?1:-1)
  if(!--g.rounds)g.burstAt=t+roll(boss,...PAUSE)*(player.flying?.6:1)
}

function head(boss,dt){
  const {guns:g,model,arena}=boss
  hang(model.hull,joints.neck,eye)
  const {yaw,pitch}=seen(model.hull.q,aim.subVectors(g.known,eye).normalize())
  // Nobody there: the light wanders over the street.
  const idle=!boss.engaged||arena.time-g.seenAt>MEMORY
  const to=idle?Math.sin(arena.time*.5)*.9:clamp(yaw,-NECK,NECK)
  g.look+=clamp(to-g.look,-LOOK*dt,LOOK*dt)
  g.nod+=clamp((idle?-.42:clamp(pitch,...NOD))-g.nod,-LOOK*.7*dt,LOOK*.7*dt)
}

// Puts everything above the ring where it belongs.
export function poseGuns(boss){
  const {guns:g,model:{hull,deck,gun,wings,head}}=boss
  deck.q.copy(hull.q).multiply(spin.setFromAxisAngle(Y,g.yaw))
  hang(hull,joints.ring,deck.p)
  gun.q.copy(deck.q).multiply(tip.setFromAxisAngle(X,g.pitch))
  hang(deck,joints.trunnion,gun.p)
  // The barrel jumps back at once and creeps forward again.
  gun.p.add(lead.set(0,0,RECOIL*g.recoil**2).applyQuaternion(gun.q))
  const open=OPEN*(g.vents*g.vents*(3-2*g.vents))
  for(let i=0;i<2;i++){
    wings[i].q.copy(deck.q).multiply(spin.setFromAxisAngle(Y,-wings[i].side*open))
    hang(deck,joints.hinges[i],wings[i].p)
  }
  head.q.copy(hull.q).multiply(spin.setFromAxisAngle(Y,g.look)).multiply(tip.setFromAxisAngle(X,g.nod))
  hang(hull,joints.neck,head.p)
}

export function advanceGuns(boss,dt){
  const {guns:g,arena}=boss,t=arena.time
  remember(boss,t)
  mainGun(boss,dt,t)
  rockets(boss,t)
  cannons(boss,dt,t)
  head(boss,dt)
  // The radiators open for the charge and close when the barrel has cooled down.
  const open=g.charge>0||t<g.cooledAt
  g.vents=clamp(g.vents+(open?dt*2.3:-dt*.9),0,1)
  g.idle=damp(g.idle,open?.95:.12,open?1.6:.5,dt)
  heat(boss.model,Math.max(g.charge,g.vents*g.idle),g.charge||g.recoil*.5,g.idle)
}

