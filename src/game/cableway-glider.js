import {vec,quat,rot,clamp,UP} from './common.js'
import {gravity} from './gravity.js'
import {TAG} from './tracks.js'
import {groundAt,limitToWorld} from './world.js'
import {normalAt} from './terrain.js'
import {RAMP,summitAt,SUMMIT} from './cableway-summit.js'
import {shaped} from './cableway-shapes.js'

// Hang gliding from the ramp on the summit. Whoever runs over its end has a wing above
// him. It turns to where he looks, W pulls the bar in for speed, S pushes it out to
// climb or to land softly. Height and speed are one account: what the wing gains in the
// one it pays from the other, less what it always sinks. Wind that blows up a slope and
// the air over a fire carry it. Space or F lets go, and the wing falls down by itself.
const TRIM=12.5,FAST=27,SLOW=8.4         // metres a second
const SINK=.85,EDGE=.0125                // metres a second at best, and what speed adds
const HANG=1.02,AHEAD=.42                // from the eye up and forward to the keel
const BANK=.78,TURNS=1.7
const LIFT=6,CALM=70                     // most that a slope gives, and how high that reaches
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const keel=vec(),turn=quat(),spare=quat(),move=vec(),was=vec(),normal=vec(),X=vec(1),Z=vec(0,0,1)
const start=summitAt(RAMP.x,0,RAMP.z),YAW=SUMMIT.yaw+RAMP.turn
const PAINT=0xc7402f
const parts=[shaped('cableGlider',PAINT)]

export class Glider{
  constructor(line,player){
    this.line=line
    this.player=player
    this.on=false
    this.onRamp=-9                  // when his feet were last on the boards
    this.yaw=this.bank=this.nose=0
    this.v=0
    this.sink=0
    this.height=0
    this.last=vec()                 // where his eye was after the last step
  }
  // Metres beside the middle of the ramp, over its foot, and along its run.
  place(p,out){return out.copy(p).sub(start).applyQuaternion(spare.setFromAxisAngle(UP,-YAW))}
  get ramp(){
    const s=this.line.arena.structures?.list.find(a=>a.name==='Glider Ramp')
    return s?.ids.get('deck')?.standing??false
  }
  // Called once a step while he is near the summit.
  watch(){
    const {player,line}=this,{arena}=line
    if(this.on||!player||player.craft||player.flying||line.ride.cabin)return
    const {x,y,z}=this.place(player.eye,move)
    if(Math.abs(x)>RAMP.wide*.5+.8||z>1||z<-RAMP.long-5||y<1||y>6)return
    if(-z<RAMP.long-.4){if(player.grounded)this.onRamp=arena.time;return}
    if(arena.time-this.onRamp<1.2&&!player.grounded&&this.ramp)this.launch()
  }
  launch(){
    const {player,line}=this,{velocity:v}=player
    this.on=true
    this.yaw=YAW
    this.bank=this.nose=0
    this.v=Math.max(SLOW+1.5,Math.hypot(v.x,v.z))
    player.flying=true
    player.gliding=false
    player.grounded=false
    this.last.copy(player.eye)
    line.arena.emit('gliderStart',player.eye.clone(),1)
  }
  // Instead of Player.move().
  fly(player,dt,input){
    if(!this.on||player!==this.player)return false
    const {arena}=this.line,held=k=>Number(input.held(k))
    if(!player.flying||player.craft||player.tether||held('Space')||held('KeyC')||held('KeyQ')){this.release();return false}
    const side=held('KeyD')-held('KeyA')+(input.stickX||0),pull=held('KeyW')-held('KeyS')-(input.stickY||0)
    const {wind,storm=0}=arena.weather??{},eye=player.eye,rough=storm*(Math.sin(arena.time*2.3)+Math.sin(arena.time*3.7))*.12
    const bank=clamp(wrap(this.yaw-player.yaw)*1.5+side*.55+rough,-BANK,BANK)
    this.bank+=(bank-this.bank)*(1-Math.exp(-dt*2.6))
    this.yaw=wrap(this.yaw-gravity*Math.tan(this.bank)/Math.max(SLOW,this.v)*TURNS*dt)
    // Keys move the bar, and so does a look far up or down.
    const look=clamp((player.pitch??0)*-1.1-.18,-.4,1),wanted=clamp(TRIM+(pull>0?pull*(FAST-TRIM):pull*(TRIM-SLOW))+Math.max(0,look)*9,SLOW,FAST)
    const gain=clamp((wanted-this.v)*.9,-4.2,5.5)
    this.v+=gain*dt
    this.height=eye.y-groundAt(eye.x,eye.z)
    const paid=this.v*gain/gravity,own=SINK+EDGE*(this.v-TRIM)**2+1.6*(1/Math.cos(this.bank)-1)
    this.sink+=(own+paid-this.lift(eye,wind)-this.sink)*(1-Math.exp(-dt*3))
    this.nose+=(clamp(-Math.atan2(this.sink,this.v)*.8,-.6,.5)-this.nose)*(1-Math.exp(-dt*4))
    move.set(-Math.sin(this.yaw)*this.v+(wind?.x??0)*.5,-this.sink,-Math.cos(this.yaw)*this.v+(wind?.z??0)*.5)
    player.velocity.copy(move)
    limitToWorld(eye,1)
    was.copy(eye)
    player.grounded=arena.physics?.scene?arena.physics.move(eye,move.multiplyScalar(dt),false):(eye.add(move.multiplyScalar(dt)),eye.y<groundAt(eye.x,eye.z)+1.7)
    const went=was.distanceTo(eye)/dt
    this.last.copy(eye)
    if(player.grounded||eye.y<1.2)this.land()
    else if(went<this.v*.45)this.release()
    return true
  }
  lift(eye,wind){
    const {arena}=this.line,fade=Math.exp(-Math.max(0,this.height)/CALM)
    let up=0
    if(wind){
      normalAt(eye.x,eye.z,normal)
      up=clamp(-(wind.x*normal.x+wind.z*normal.z)/Math.max(.2,normal.y)*.8,0,LIFT)*fade
    }
    const heat=arena.wildfire?.heat?.(eye.x,eye.z)??0
    return up+heat*7*Math.exp(-Math.max(0,this.height)/160)
  }
  land(){
    const {player}=this
    this.release()
    player.flying=false
    player.velocity.set(-Math.sin(this.yaw)*3,0,-Math.cos(this.yaw)*3)
  }
  // The map has taken him somewhere else, without his wing.
  jumped(p){if(this.on&&p.distanceToSquared(this.last)>25){this.on=false;this.onRamp=-9}}
  // The wing comes off and is a thing of its own from now on.
  release(){
    const {player,line}=this,{arena}=line
    this.on=false
    this.onRamp=-9
    if(!arena.physics?.scene||!arena.addRubble)return
    this.pose(player.eye)
    const o={kind:'rubble',ride:true,rubble:true,active:true,p:keel.clone().add(vec(0,.5,0)),q:turn.clone(),s:vec(10.2,.5,4),mass:.05,parts,
      hulls:[{p:vec(0,.2,.2),s:vec(9.6,.2,1.6),q:quat()},{p:vec(0,-.7,-.1),s:vec(1.5,1.5,.1),q:quat()}]}
    arena.addRubble(o,player.velocity.clone().multiplyScalar(.6),false)
  }
  pose(eye){
    turn.copy(rot(0,this.yaw)).multiply(spare.setFromAxisAngle(X,this.nose)).multiply(spare.setFromAxisAngle(Z,-this.bank))
    keel.set(0,HANG,-AHEAD).applyQuaternion(turn).add(eye)
  }
  draw(scene,cast){
    if(!this.on)return
    this.pose(scene.eye)
    scene.moving.close.place(scene.model(parts),keel,turn,scene.tracks.follow(this,keel,turn)*TAG)
    if(cast)scene.shadowObjects.place(scene.model(parts),keel,turn)
  }
  hud(){
    if(this.on)return {id:'cableway',title:'Hang glider',text:`${Math.max(0,Math.round(this.height))} m up, ${Math.round(this.v*3.6)} km/h. W faster, S slower, Space lets go`,tone:'info'}
    const {player}=this
    if(player&&!player.craft&&player.grounded&&this.line.arena.time-this.onRamp<.5)return {id:'cableway',title:'Glider ramp',text:'Run over the end to fly',tone:'info'}
    return null
  }
}
