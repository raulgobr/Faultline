import {clamp} from './common.js'
import {smooth} from './crowd-gait.js'
import {chance} from './crowd-attitude.js'

// Sudden things that pass over whatever somebody is doing: the start at a
// bang, a look back while running, a stumble, and going down on hands and
// knees. All of it follows from the clock and from when it happened.
const START=.1,HOLD=.24,OVER=.85
export const fright={jolt:0,side:0,ahead:0,back:0,stumble:0,down:0,up:0}
const ramp=x=>smooth(clamp(x,0,1))

// Where the bang came from, seen from this person: 1 is their left or ahead.
function bearing(a,face){
  const x=a.threat.x-a.p.x,z=a.threat.z-a.p.z,d=Math.sqrt(x*x+z*z)||1
  fright.side=(x*face.z-z*face.x)/d
  fright.ahead=(x*face.x+z*face.z)/d
}
export function frighten(a,pose,who,now){
  fright.jolt=fright.back=fright.stumble=fright.down=0
  const age=a.jolt>0?now-a.jolt:OVER
  if(age>=0&&age<OVER){
    bearing(a,pose.face)
    fright.jolt=(a.role==='civilian'?.7+.5*who.habit:.45)*ramp(age/START)*(1-ramp((age-HOLD)/(OVER-HOLD)))
  }
  if(a.down>0){
    const since=now-a.fell
    fright.down=ramp(since/.42)*ramp(a.down/.75)
    fright.up=ramp((1.35-a.down)/.6)
    return
  }
  if(!(a.panic>0)||pose.speed<2.2||!a.threat)return
  const hurry=clamp((pose.speed-2.2)/1.4,0,1)
  // About every fourth second somebody who runs looks back, as long as what
  // they run from is behind them.
  const t=now/(3.9*who.beat)+who.habit*7,p=t-Math.floor(t)
  if(p<.27){
    bearing(a,pose.face)
    const turn=chance((Math.floor(t)*31+who.seed*4096)|0)<.5?-1:1
    fright.back=turn*hurry*ramp(p/.07)*ramp((.27-p)/.08)*clamp(-fright.ahead*2,0,1)
  }
  if(who.habit>.62){
    const trip=now*.105*who.beat+who.seed,e=trip-Math.floor(trip)
    if(e<.1)fright.stumble=hurry*Math.sin(e*10*Math.PI)
  }
}
