import {vec,quat,clamp} from './common.js'
import {CABIN} from './cableway-line.js'

// The player in a cabin or on its roof. Inside he stands in the frame of the cabin:
// it takes him along, he walks about in it, looks and shoots out of its windows, and
// leaves by the open door. Whoever jumps or takes to the air is outside at once. In a
// cabin that falls he is thrown out where it strikes.
const EYE=1.68,FEET=1.67
const WALK=3,QUICK=4.6              // metres a second
const EDGE_X=CABIN.wide/2-.44,EDGE_Z=CABIN.long/2-.44
const DOOR=.62,SILL=EDGE_X+.36      // half of the doorway, and how far out it is that he has left
const AWAY=.7                       // seconds until a cabin takes him in again
const NEAR=36
const BESIDE=6                // metres: whoever is further away has gone somewhere else
const spot=vec(),turn=quat(),was=vec()

const inFrame=(body,p,out)=>out.copy(p).sub(body.p).applyQuaternion(turn.copy(body.q).conjugate())

export class Rider{
  constructor(line,player){
    this.line=line
    this.player=player
    this.cabin=null
    this.roof=null
    this.at=vec()                   // of his feet, in the frame of the cabin
    this.last=vec()
    this.away=0
  }
  // Once a step, after the cabins have moved.
  step(dt){
    const {player,cabin}=this
    if(!player)return
    this.away=Math.max(0,this.away-dt)
    if(player.craft){this.cabin=this.roof=null;return}
    if(cabin){
      if(cabin.state==='wreck'||player.flying||player.tether)return this.leave()
      return this.place()
    }
    this.roof=null
    for(const c of this.line.cabins)if(c.hanging&&c.p.distanceToSquared(player.eye)<NEAR){
      const {x,y,z}=inFrame(c,player.eye,spot)
      if(!this.away&&Math.abs(x)<EDGE_X+.12&&Math.abs(z)<EDGE_Z+.2&&Math.abs(y)<CABIN.high/2-.1)return this.board(c)
      if((!player.flying||player.grounded)&&Math.abs(x)<CABIN.wide/2+.2&&Math.abs(z)<CABIN.long/2+.2&&
        Math.abs(y-CABIN.high/2-FEET-.05)<.4)return this.carry(c)
    }
  }
  board(cabin){
    const {player,at}=this
    this.cabin=cabin
    inFrame(cabin,player.eye,at)
    at.x=clamp(at.x,-EDGE_X,EDGE_X)
    at.z=clamp(at.z,-EDGE_Z,EDGE_Z)
    player.flying=player.gliding=false
    player.grounded=true
    player.velocity.copy(cabin.velocity)
    // It does not wait any longer than it has to, and there is room for everybody.
    cabin.aboard=Math.min(cabin.aboard,9)
    this.line.call(cabin)
    this.place()
  }
  place(){
    const {player,at,cabin}=this,body=cabin.wreck??cabin
    spot.set(at.x,-CABIN.high/2+.12+EYE,at.z).applyQuaternion(body.q).add(body.p)
    player.eye.lerp(spot,player.eye.distanceToSquared(spot)>.09&&!cabin.wreck?.35:1)
    player.velocity.copy(cabin.velocity)
  }
  // On the roof the cabin takes him along by its own way in this step.
  carry(cabin){
    const {player}=this
    this.roof=cabin
    player.eye.addScaledVector(cabin.velocity,1/60)
    if(!player.flying)player.eye.y=cabin.p.y+CABIN.high/2+FEET+.05
  }
  // Instead of Player.move(). Returns false while he is not in a cabin.
  walk(player,dt,input){
    const {cabin,at}=this
    if(!cabin||player!==this.player||player.craft)return false
    if(player.flying||player.tether){this.leave();return false}
    if(cabin.wreck)return true
    const held=k=>Number(input.held(k)),side=held('KeyD')-held('KeyA')+(input.stickX||0),ahead=held('KeyS')-held('KeyW')+(input.stickY||0)
    const speed=(held('ShiftLeft')||held('ShiftRight')?QUICK:WALK)*dt/Math.max(1,Math.hypot(side,ahead))
    const yaw=player.yaw-cabin.yaw,sin=Math.sin(yaw),cos=Math.cos(yaw),door=-cabin.side
    at.x+=(side*cos+ahead*sin)*speed
    at.z=clamp(at.z+(ahead*cos-side*sin)*speed,-EDGE_Z,EDGE_Z)
    const open=cabin.doors>.7&&Math.abs(at.z)<DOOR
    if(open&&at.x*door>SILL){this.leave(true);return true}
    at.x=door>0?clamp(at.x,-EDGE_X,open?SILL+.05:EDGE_X):clamp(at.x,open?-SILL-.05:-EDGE_X,EDGE_X)
    player.grounded=true
    this.place()
    return true
  }
  // Out by the door, on foot or into the air.
  leave(walking=false){
    const {player,cabin,at}=this,body=cabin.wreck??cabin,door=-cabin.side
    this.cabin=null
    this.away=AWAY
    if(cabin.state==='wreck'||cabin.wreck){
      player.eye.copy(body.p);player.eye.y+=2.6
    }else{
      spot.set(door*(CABIN.wide/2+(walking?.5:1.1)),-CABIN.high/2+.12+EYE,walking?at.z:0).applyQuaternion(body.q).add(body.p)
      player.eye.copy(spot)
    }
    player.velocity.x=cabin.velocity.x;player.velocity.z=cabin.velocity.z
    player.grounded=walking
    if(!walking)player.flying=true
  }
  // The map or the pad has taken him somewhere else, which is an arrival as well as the
  // end of a cloak inside of a cabin.
  jumped(p){
    if(!this.cabin&&!this.roof||p.distanceToSquared((this.cabin??this.roof).p)<BESIDE*BESIDE)return
    this.cabin=this.roof=null
    this.away=AWAY
  }
  // The cabin has struck the ground with him in it.
  thrown(jolt){
    const {player,cabin,line}=this
    if(!cabin)return
    this.leave()
    player.flying=true
    player.velocity.set(cabin.velocity.x*.4,6,cabin.velocity.z*.4)
    // First the blow, then a moment in which nothing else can strike him.
    line.arena.response?.hurt?.({power:Math.min(18,jolt),v:player.velocity.clone()})
    player.arrival=Math.max(player.arrival,1.5)
  }
  // Between two steps of the solver he and the cabin are as far as the picture is.
  view(view){
    const cabin=this.cabin??this.roof
    if(cabin&&!cabin.wreck&&view.alpha!=null&&!view.resetMotion)view.eye.addScaledVector(was.copy(cabin.velocity),-(1-view.alpha)/60)
  }
}
