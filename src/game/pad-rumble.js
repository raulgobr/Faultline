import {clamp} from './common.js'

// What the hands feel on a gamepad: the own shots, blasts nearby and hits. Lightly,
// and only while the pad is in use. On Linux Firefox has no way to move the motors
// of a pad (its bug 680289), there this file does nothing. Chrome has.
//
// [low motor, high motor, milliseconds]
const own={
  shoot:[.22,.4,110],auto:[.12,.3,55],shotgun:[.75,.6,150],throw:[.3,.35,110],grab:[.1,.25,60],
  meteor:[.25,.3,160],well:[.2,.4,180],bladeHit:[.25,.45,75],chargeSet:[0,.35,60],
  rocketFire:[.35,.4,120],bombDrop:[.3,.2,110]
}
// The same words are used for the guns of the others. These name the vehicle.
const mounted={tankShot:[1,.6,230],rifle:[.16,.34,60]}
// Whatever shakes the ground: metres of its reach for each metre of its size, and time.
const blows={blast:[4.5,210],collapse:[6,420],petrolBlast:[5,380],chargeBlow:[5,260],tankRupture:[6,350],
  gasBurst:[5,240],trackBreak:[6,250],trainDerail:[9,420],bossStep:[9,120],bossFall:[14,600],bossFire:[5,160],thunder:[2,260]}
const FULL=13             // metres of a blast that shakes with all it has
const LIGHT=.7            // of what the motors can do
const none=[0,0,0]

export class Rumble{
  // `gamepad` holds {active,pad}, `wanted()` is the switch in the settings.
  constructor(gamepad,wanted=()=>true){
    Object.assign(this,{gamepad,wanted})
    this.until=this.force=0
  }
  // Everything the city emits comes by here, so the way out is short.
  feel(kind,p,size,obj,player,now=performance.now()){
    if(!this.gamepad.active||!this.wanted())return
    if(kind==='armor')return this.play(.35+.4*size,.5,160,now)
    if(kind==='disabled')return this.play(1,1,450,now)
    if(kind==='quakeStart')return this.play(.6,.5,1400,now)
    const blow=blows[kind]
    if(blow){
      const share=1-p.distanceTo(player.eye)/(blow[0]*size+6)
      if(share>.06)this.play(share*clamp(size/FULL,.25,1),share*.5,blow[1],now)
      return
    }
    const shot=own[kind]??(obj&&obj===player.craft?.obj&&mounted[kind]||none)
    if(shot[2])this.play(...shot,now)
  }
  // A new effect ends the one before, so a light one waits for a strong one.
  play(low,high,ms,now){
    const force=low+high
    if(now<this.until&&force<this.force)return
    this.until=now+ms
    this.force=force
    const {pad}=this.gamepad,motor=pad?.vibrationActuator
    const strongMagnitude=clamp(low*LIGHT,0,1),weakMagnitude=clamp(high*LIGHT,0,1)
    const done=motor?motor.playEffect?.('dual-rumble',{startDelay:0,duration:ms,strongMagnitude,weakMagnitude}):
      pad?.hapticActuators?.[0]?.pulse?.(Math.max(strongMagnitude,weakMagnitude),ms)
    // Some pads have no motor and say so only now.
    done?.catch?.(()=>{})
  }
}
