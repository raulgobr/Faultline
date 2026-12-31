import {clamp} from './common.js'
import {smooth} from './crowd-gait.js'
import {chance} from './crowd-attitude.js'

// Sudden things that pass over whatever somebody is doing: the start at a
// bang, a look back while running, a stumble, and going down on hands and
// knees. All of it follows from the clock and from when it happened.
// At a bang the head goes down first, and the hands follow.
const START=.17,HANDS=.29,HOLD=.36,OVER=.95
export const fright={jolt:0,hands:0,side:0,ahead:0,back:0,stumble:0,down:0,up:0}
const ramp=x=>smooth(clamp(x,0,1))

// Nothing of the kind.
export function compose(){
  fright.jolt=fright.hands=fright.side=fright.ahead=fright.back=fright.stumble=fright.down=fright.up=0
}
export function frighten(a,pose,who,now){
  compose()
  const age=a.jolt>0?now-a.jolt:OVER
  if(age>=0&&age<OVER){
    // Where it came from, seen from this person: 1 is their left, or ahead.
    const {joltX:x,joltZ:z}=a,{face}=pose,k=Math.sqrt(x*x+z*z)||1
    fright.side=(x*face.z-z*face.x)/k
    fright.ahead=(x*face.x+z*face.z)/k
    const much=k*(a.role==='civilian'?.75+.4*who.habit:.45)*(1-ramp((age-HOLD)/(OVER-HOLD)))
    fright.jolt=much*ramp(age/START)
    fright.hands=much*ramp(age/HANDS)
  }
  if(a.down>0){
    const since=now-a.fell
    fright.down=ramp(since/.42)*ramp(a.down/.75)
    fright.up=ramp((1.35-a.down)/.6)
    return
  }
  if(!(a.panic>0)||!a.threat||pose.speed<2.2)return
  const hurry=clamp((pose.speed-2.2)/1.4,0,1)
  // About every fourth second somebody who runs from something looks back.
  const t=now/(3.9*who.beat)+who.habit*7,p=t-Math.floor(t)
  if(p<.27){
    const turn=chance((Math.floor(t)*31+who.seed*4096)|0)<.5?-1:1
    fright.back=turn*hurry*ramp(p/.07)*ramp((.27-p)/.08)
  }
  if(who.habit>.62){
    const trip=now*.105*who.beat+who.seed,e=trip-Math.floor(trip)
    if(e<.1)fright.stumble=hurry*Math.sin(e*10*Math.PI)
  }
}
