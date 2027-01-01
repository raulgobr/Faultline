import R from '@dimforge/rapier3d-simd-compat'
import {vec,quat,rot,clamp,UP} from './common.js'
import {WATER,groundAt} from './world.js'
import {clearAerial} from './navigation.js'
import {headingOf,stepOut} from './pilot-tools.js'
import {flyRotor,rotorState,FEEL as ROTOR_FEELS} from './pilot-air-rotor.js'
import {flyJet,jetState,FEEL as JET_FEELS} from './pilot-air-jet.js'
import {loadArms,workArms} from './pilot-air-arms.js'
import {follow} from './pilot-air-view.js'
import {seatPilot} from './airframe.js'
import {inputLabel} from './input-names.js'

// Helicopters and jets, see pilot.js for what a handler has to do. The ones that stand
// around come from hangar.js, which also takes over whatever is left of one in the air.
const NAMES={helicopter:'Helicopter',fighter:'Fighter jet'}
const WINGS={helicopter:'helicopter',fighter:'jet'}
// About seven times what the same machine takes in the hands of its crew. A missile
// that goes off right behind it costs a third of that.
const ARMOR={helicopter:900,fighter:820}
const REACH=5               // metres from the hull within which Z works
const SEAT={helicopter:vec(0,.55,-2.9),fighter:vec(0,.62,-4.6)}
const SEES=900              // metres that the crosshair reaches from the air
const SMOKES=.4             // of its strength, below which it trails smoke
const DOOMED=.25            // and below which it is time to get out
const HIGH=3.5              // metres above the ground from which one jumps out

const gap=vec(),inverse=quat(),puff=vec()
function outside(u,eye){
  gap.subVectors(eye,u.p).applyQuaternion(inverse.copy(u.q).invert())
  gap.set(Math.max(0,Math.abs(gap.x)-u.s.x*.5),Math.max(0,Math.abs(gap.y)-u.s.y*.5-1),Math.max(0,Math.abs(gap.z)-u.s.z*.5))
  return gap.length()
}
const usable=u=>!!NAMES[u.kind]&&!!u.body&&!!u.offDuty&&u.hp>0&&!u.wrecked&&!u.submerged&&!u.failing&&!u.rotorShed&&(!u.blades||u.blades.length===4)

// The jet is moved by its own rules, the helicopter by the solver.
function hold(arena,u){
  if(u.kind==='fighter'){
    arena.active.delete(u)
    u.active=false
    arena.physics.remove(u)
    // Upright again, in case it had come to rest on a kerb.
    u.q.copy(rot(0,headingOf(u.q)))
    arena.physics.attach(u,true)
  }else{
    arena.activate(u)
    u.body.setBodyType(R.RigidBodyType.Dynamic,true)
    u.body.setLinearDamping(.01)
    u.body.wakeUp()
    u.body.enableCcd(true)
  }
}
function release(arena,craft){
  const u=craft.obj
  u.driven=false
  u.mount=null
  u.speed=u.fired=u.burner=0
  craft.left=true
  seatPilot(u,false)
  if(u.kind==='fighter')u.v.copy(craft.v)
  else{
    u.rotorPower=0
    u.body?.setLinearDamping(.052)
  }
}

export const wings={
  find(arena,eye){
    let best=null
    if(arena.garage)for(const {obj:u} of arena.garage){
      if(!u||!NAMES[u.kind]||Math.abs(u.p.x-eye.x)>15||Math.abs(u.p.z-eye.z)>15||!usable(u))continue
      const dist=outside(u,eye)
      if(dist<(best?.dist??REACH))best={obj:u,name:NAMES[u.kind],dist}
    }
    return best
  },
  enter(arena,player,u){
    if(!usable(u)||!arena.hangar)return null
    // Whoever flies off with one of these is worth a patrol.
    arena.response?.report?.(0)
    u.v??=vec()
    u.driven=true
    seatPilot(u,true)
    hold(arena,u)
    const maxHp=ARMOR[u.kind],jet=u.kind==='fighter'
    const craft={obj:u,wings:WINGS[u.kind],maxHp,hp:Math.max(1,maxHp*u.hp/(u.maxHp||u.hp)),armed:true,range:SEES,carry:0,v:vec(),
      height:0,warning:'',smoke:0,flight:jet?jetState():rotorState()}
    u.craft=craft
    loadArms(craft)
    // Looking the way it points, so that it does not turn at once.
    player.yaw=headingOf(u.q)
    player.pitch=clamp(player.pitch,-.25,.1)
    player.orient()
    return craft
  },
  step(arena,player,craft,controls,dt){
    const u=craft.obj,jet=craft.wings==='jet'
    if(jet)flyJet(arena,player,craft,controls,dt)
    else flyRotor(arena,player,craft,controls,dt)
    if(player.craft!==craft)return
    craft.v.copy(jet?u.v:u.body.linvel())
    if(!jet)u.v.copy(craft.v)
    // Whatever is too far down for the ray that feels for the ground: the height over the
    // streets, or over the hill below.
    const {height}=craft.flight,feels=jet?JET_FEELS:ROTOR_FEELS
    craft.height=height<feels?height:Math.max(feels,u.p.y-Math.max(0,groundAt(u.p.x,u.p.z))-u.s.y*.5)
    if(!jet)craft.warning=craft.flight.blades<4?'Rotor damaged':''
    if(!craft.warning&&craft.hp<craft.maxHp*DOOMED)craft.warning=`On fire. ${inputLabel('KeyZ')} to bail out`
    u.viewDistance=0
    workArms(arena,player,craft,controls,dt)
    if(player.craft!==craft)return
    player.eye.copy(SEAT[u.kind]).applyQuaternion(u.q).add(u.p)
    trail(arena,craft,dt)
  },
  view(player,craft,view,arena){follow(arena,craft,view)},
  leave(arena,player,craft){
    const u=craft.obj,{flight:s}=craft,flying=jetFlies(s)||s.down===false&&s.height>HIGH
    release(arena,craft)
    if(!u.body)return void clear(arena,player,u)
    u.hp=clamp(u.maxHp*craft.hp/craft.maxHp,1,u.maxHp)
    if(!flying){
      if(!craft.thrown){
        arena.activate(u)
        arena.physics.sync()
        stepOut(arena,player,u)
      }
      return
    }
    // Out in mid-air. Nobody flies it any more.
    clear(arena,player,u)
    arena.hangar?.abandon(craft)
  },
  // At zero it is on fire. It falls on whatever is below, with all its weight.
  wreck(arena,u,p,dir){arena.hangar?.doom(u,p,dir??UP)},
  hurt(arena,player,craft,amount,p){
    arena.emit('spark',(p??craft.obj.p).clone(),clamp(amount*.03,.6,3),UP)
  }
}
const jetFlies=s=>s.ground===false

// A little above and behind the machine, falling slowly from there.
function clear(arena,player,u){
  const spot=vec(player.eye.x,Math.max(player.eye.y,u.p.y+u.s.y*.5)+4,player.eye.z)
  player.eye.copy(clearAerial(arena,spot)??spot)
  player.eye.y=Math.max(player.eye.y,WATER+4)
  player.flying=true
  player.grounded=false
  player.gliding=true
  player.velocity.set(0,3,0)
}
function trail(arena,craft,dt){
  const share=craft.hp/craft.maxHp
  if(share>SMOKES)return
  craft.smoke+=dt
  if(craft.smoke<.05+share*.16)return
  craft.smoke=0
  const u=craft.obj
  puff.set(0,craft.wings==='jet'?.1:1.3,craft.wings==='jet'?6.4:1.4).applyQuaternion(u.q).add(u.p)
  arena.emit('exhaust',puff.clone(),1.3-share,craft.v)
}
