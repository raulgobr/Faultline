import {vec,rot,clamp,FORWARD,TOOLS} from './common.js'
import {clearAerial} from './navigation.js'
import {weight} from './gravity.js'
import {attachGrapple,followGrapple} from './grapple.js'
import {limitToWorld,onLand} from './world.js'
import {PlayerTraffic} from './player-traffic.js'
import {board,alight,bearing} from './pilot.js'
import {toggleMask,easeMask,maskShare} from './mask.js'
import {inputLabel} from './input-names.js'
import {stride,swim} from './footing-walk.js'
import {inCountry,skyLift} from './terrain-contact.js'

// Radians per second at which X still keeps up with what crosses the view.
const KEEPS_UP=3
// Metres per second ahead after a jump out of an aircraft, and how high one can fly.
const GLIDE=9,CEILING=232
const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))

// Keys that mean nothing to somebody who sits in a vehicle.
const onFoot=new Set(['KeyF','KeyE','KeyQ','Space'])

export class Player {
  constructor(){
    this.weapon=0
    this.slow=false
    this.cleanView=false
    this.vanished=false
    this.arrival=0
    this.mask=false
    this.visor=0
    this.traffic=new PlayerTraffic()
    this.craft=null
    this.sight=null           // where X pointed last
    this.respawn()
  }
  respawn(arena){
    const plaza=vec(3,66,96)
    const safe=arena?clearAerial(arena,plaza):plaza
    if(!safe)return false
    arena?.indoors?.ride.reset()
    this.eye=safe
    this.velocity=vec()
    this.liftSample=null
    this.waterRescue=0
    this.waterGuard=false
    this.yaw=-.335
    this.pitch=-.28
    this.flying=true
    this.gliding=this.swimming=false
    this.sliding=0
    this.tether=null
    this.grounded=false
    this.dx=this.dy=0
    this.orient()
    return true
  }
  // How fast the city runs compared with the player.
  get rate(){return this.slow?.25:1}
  // What a look at the map must not change. Only a jump ends in the air or
  // grants a moment of safety.
  // What the open map changes, to be put back when it closes. Whoever was thrown out
  // of a vehicle in the meantime keeps the flight and the shield of that.
  stance(){return {seat:this.craft,vanished:this.vanished,flying:this.flying,arrival:this.arrival}}
  resume({seat,...stance}){if(seat===this.craft)Object.assign(this,stance)}
  get tether(){return this.anchor?.p??null}
  set tether(p){this.anchor=p?{p,blocked:0}:null}
  followAnchor(craters){
    if(!this.anchor)return
    const support=this.anchor.obj
    // A ground grapple has no moving body. Release it if a crater cuts
    // away its patch, while leaving grips across town undisturbed.
    if(craters&&support?.kind==='ground'&&this.anchor.groundRevision!==craters.revision){
      const {x,y,z}=this.anchor.p
      const floor=craters.heightAt(x,z)
      this.anchor.groundRevision=craters.revision
      if(floor!=null&&Math.abs(floor-y)>.12||floor==null&&y<-.12){
        this.tether=null
        return
      }
    }
    if(!followGrapple(this.anchor)||support?.kind==='bridge'&&!support.standing)this.tether=null
  }
  orient(){
    this.q=rot(this.pitch,this.yaw)
    this.dir=FORWARD.clone().applyQuaternion(this.q)
  }
  // Out of the vehicle, if there is one.
  dismount(arena){return alight(arena,this)}
  // Back to the plaza. That is a jump like the one on the map, and costs the same while
  // somebody watches, see cloak.js. Whoever has to wait stays in the vehicle.
  goBack(arena,ui){
    const {cloak}=arena,costs=cloak?.seen,wait=cloak?.refusal(inputLabel('KeyR'),cloak.jumpIn)
    if(wait)return ui.notify(wait)
    this.dismount(arena)
    if(!this.respawn(arena))return ui.notify('Plaza obstructed')
    if(costs)cloak.spend()
    ui.notify('Back at the plaza')
  }
  action(key,arena,ui,audio){
    if(key==='KeyZ'){
      if(!this.dismount(arena)&&!board(arena,this))ui.notify('No vehicle in reach')
      return
    }
    if(key==='KeyR')return this.goBack(arena,ui)
    if(this.craft){
      if(onFoot.has(key))return
      // No room for a swing, see command() in pilot.js.
      else if((key==='Fire'||key==='Enter')&&!this.craft.armed&&TOOLS[this.weapon]?.reach)ui.notify('Blades stay stowed in vehicles')
    }
    if(key.startsWith('Digit')){
      // The key 0 lies to the right of 9: it is the tenth tool.
      const index=(Number(key.slice(5))+9)%10
      if(!TOOLS[index]||this.weapon===index)return
      arena.melee=null
      this.weapon=index
      audio.play('equip')
    }else if(key==='KeyE'){
      if(!arena.grab(this.eye,this.dir))ui.notify('Aim at a vehicle, object or building')
    }else if(key==='KeyT'){
      this.slow=!this.slow
      audio.play('slow')
    }else if(key==='KeyH'){
      this.cleanView=!this.cleanView
    }else if(key==='KeyN'){
      toggleMask(this,arena)
    }else if(key==='KeyF'){
      this.flying=!this.flying
      if(this.flying){
        if(this.velocity.y<0)this.velocity.y*=.36
        this.grounded=false
      }
    }else if(key==='Space'){
      if(!this.flying||this.grounded)this.velocity.y=14
      this.flying=true
    }else if(key==='KeyQ'){
      const hit=arena.physics.ray(this.eye,this.dir,290*(arena.perks?.grapple??1),arena.held)
      if(!hit){this.tether=null;ui.notify('Aim at a surface to grapple');return}
      this.anchor=attachGrapple(hit)
      // Recheck the exact attachment when one half-lane is torn away,
      // even if the remaining width of the same panel is still standing.
      if(hit.obj?.kind==='bridge')this.anchor.hulls=hit.obj.hulls
      if(hit.obj?.kind==='ground')this.anchor.groundRevision=arena.craters?.revision
      this.flying=true
      audio.play('grapple')
    }
  }
  look(dt,input,settings){
    const held=k=>Number(input.held(k))
    const speed=.00208*settings.sensitivity
    easeMask(this,dt)
    this.dx=input.lookX*speed+(held('ArrowRight')-held('ArrowLeft'))*dt*1.78
    this.dy=input.lookY*speed+(held('ArrowDown')-held('ArrowUp'))*dt*1.49
    input.lookX=input.lookY=0
    this.yaw-=this.dx
    this.pitch=clamp(this.pitch-this.dy,-1.546,1.546)
    this.orient()
  }
  // `steady` tells that X was on the same target a moment ago.
  focus(target,dt,steady=false){
    if(!target||target.distanceToSquared(this.eye)<.04)return
    const way=bearing(this,target),{yaw,pitch}=way
    // Move along with it first. To ease alone would trail behind whatever crosses
    // the view, and behind everything while the player flies.
    if(steady&&this.sight){
      const most=dt*KEEPS_UP
      this.yaw+=clamp(wrap(yaw-this.sight.yaw),-most,most)
      this.pitch+=clamp(pitch-this.sight.pitch,-most,most)
    }
    this.sight=way
    if(this.craft)this.craft.mark=target.clone()
    // Snap on a tap, then turn smoothly while X remains down.
    const turn=dt===undefined?1:1-Math.exp(-dt*17)
    this.yaw+=wrap(yaw-this.yaw)*turn
    this.pitch=clamp(this.pitch+(pitch-this.pitch)*turn,-1.546,1.546)
    this.orient()
  }
  move(dt,input,arena) {
    if(dt<=0)return
    // Keep driver perception independent of whether pursuit is enabled.
    if(arena.trafficGrid)arena.trafficGrid.player=this
    if(arena.indoors?.ride.holding)return
    if(arena.cableway?.walk(this,dt,input))return
    this.arrival=Math.max(0,this.arrival-dt)
    this.waterRescue=Math.max(0,this.waterRescue-dt)
    if((this.waterGuard||this.waterRescue)&&onLand(this.eye.x,this.eye.z)){
      this.waterGuard=false
      this.waterRescue=0
    }
    if(!input.held('KeyC'))this.waterGuard=false
    if(this.waterRescue>0)this.flying=true
    const held=k=>Number(input.held(k))
    const side=held('KeyD')-held('KeyA')+input.stickX
    const forward=held('KeyW')-held('KeyS')-input.stickY
    const ascend=held('Space')-(this.waterGuard?0:held('KeyC'))
    const sprint=held('ShiftLeft')||held('ShiftRight')
    const speed=this.flying?(sprint?57:22)*(arena.perks?.speed??1):(sprint?15:7.8)
    const v=this.velocity
    // A step or a rising terrace can lift the character. It contributes
    // to the measured speed for that frame, never to a second jump.
    if(v.y===this.liftSample)v.y=this.liftCarry
    this.liftSample=null
    if(!input.held('KeyQ'))this.tether=null
    else this.followAnchor(arena.craters)
    if(this.tether&&this.eye.distanceTo(this.tether)<3)this.tether=null
    const desired=vec(side,0,-forward).applyAxisAngle(vec(0,1,0),this.yaw)
    if(this.flying)desired.y=ascend
    desired.clampLength(0,1).multiplyScalar(speed)
    // Down from an aircraft with open arms, until a key is pressed or the feet touch.
    if(this.gliding){
      this.gliding=this.flying&&!this.grounded&&!side&&!forward&&!ascend
      if(this.gliding)desired.set(-Math.sin(this.yaw)*GLIDE,-GLIDE*.62,-Math.cos(this.yaw)*GLIDE)
    }
    if(this.eye.y>CEILING+skyLift(this.eye.z))desired.y=Math.min(desired.y,-14)
    if(this.tether)desired.multiplyScalar(.72).add(this.tether.clone().sub(this.eye).setLength(57*(arena.perks?.grapple??1)**.5))
    if(this.waterRescue>0){
      v.y=Math.max(0,v.y)
      desired.y=Math.max(this.eye.y<2.5?7.2:0,desired.y)
    }
    const hold=this.flying?1:stride(this,desired,v,dt,arena)
    const mix=(1-Math.exp(-dt*(this.tether?10:this.flying?6.6:14)))*hold
    v.x+=(desired.x-v.x)*mix
    v.z+=(desired.z-v.z)*mix
    v.y=this.flying ? v.y+(desired.y-v.y)*mix : Math.max(-55,v.y-26*weight*dt)
    // Aircraft fly on over the open water for a while. Whoever leaves one there is put
    // back to the edge of the world first: that jump must not count as speed below.
    limitToWorld(this.eye,1)
    const previous=this.eye.clone(),requestedY=v.y
    this.grounded=arena.physics.move(this.eye,v.clone().multiplyScalar(dt),this.grounded&&!this.flying)
    // Let a broken deck drop away first. Recover below road level, then
    // ease into a hover high enough to fly back over the seawall. Holding
    // descent during the fall cannot retrigger the rescue every half second.
    if(this.eye.y<=.15&&!onLand(this.eye.x,this.eye.z)&&!inCountry(this.eye.x,this.eye.z)){
      // Whoever swims out of the lake country is lifted, not thrown.
      this.eye.y=Math.min(.15,Math.max(this.eye.y,previous.y)+.2)
      this.waterGuard=true
      this.waterRescue=.5
      this.flying=true
      this.grounded=false
      this.tether=null
    }
    // Retain tangential motion after sliding. Stop pushing an accumulated
    // sprint speed into a wall and drive the HUD and sound from real travel.
    v.subVectors(this.eye,previous).divideScalar(dt)
    if(this.grounded&&requestedY<0&&ascend<0)this.flying=false
    swim(this,arena,-requestedY)
    if(v.y>Math.max(0,requestedY)+.03){
      this.liftSample=v.y
      this.liftCarry=Math.max(0,requestedY)
    }
    if(this.anchor){
      this.anchor.blocked=v.lengthSq()<4?this.anchor.blocked+dt:0
      if(this.anchor.blocked>.2)this.tether=null
    }
  }
  view(settings) {
    // Vehicles advance after player movement and before the effects pass.
    this.followAnchor()
    // Keep the camera exactly aligned with the ray used for aiming.
    return {eye:this.eye.clone(),q:this.q.clone(),fov:settings.fov,quality:settings.quality,slow:this.slow,mask:maskShare(this)}
  }
}

