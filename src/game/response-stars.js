import {clamp} from './common.js'
import {LONGER} from './lifelines.js'
import {UNSEEN} from './response-sight.js'

// When the next star comes. Six of them come from what is reported, see response.js. The
// seventh belongs to the last act and has nothing to do with points.
export const RATINGS=[0,1,205,430,745,1130,1650,2600]
export const TOP=6,GOLIATH=7
const DELAYS=[15,30,42,45,51,60]
// Someone who tears down a lot of the city does not have to wait for the next
// star. From about three buildings on every interval shrinks, down to these
// seconds at about six. Three are just enough for the beeps before a star.
const BEEPS=3,HASTY=[5,3,3,3,3,3],RUIN=[450,950]
// But every star lasts at least so long, or nobody would get to know it. This counts
// from the moment when it came. The wait above begins anew whenever they find the
// player again.
const LASTS=[0,20,25,30,35,40]

export function dueAt(response){
  const {level,points,since,starAt,called,calledAt}=response
  if(level>=TOP)return Infinity
  // Without the fort nobody asks for more as quickly.
  const longer=level&&response.lines.dead('command')?LONGER:0,lasts=starAt+LASTS[level]+longer
  if(called===level+1)return Math.max(since+BEEPS,calledAt+BEEPS,lasts)
  // Keep the 15 second first report. Multiple serious incidents can
  // shorten later dispatches, with a lower limit on each interval.
  const rate=1+(level?clamp((points/RATINGS[level+1]-1)*.78,0,1.5):0),wait=DELAYS[level]/rate
  const haste=clamp((points-RUIN[0])/(RUIN[1]-RUIN[0]),0,1)
  const later=level||response.witness.seen?longer:UNSEEN
  return Math.max(since+wait+(Math.min(wait,HASTY[level])-wait)*haste+later,lasts)
}

// A rock from the sky calls the next star, whatever it hits. That one comes as soon as the
// present one has lasted its time.
export function callNext(response){
  const {level}=response
  if(!level||level>=TOP||response.held>=0||response.called===level+1)return
  response.called=level+1
  response.calledAt=response.arena.time
  response.points=Math.max(response.points,RATINGS[level+1])
  response.schedule()
}

// From the ninth fallen district on everybody is after the player until Goliath lies in the
// street, see ending.js.
const FELLED={falling:true,wreck:true}
export const lastAct=({ending,boss})=>ending?.state==='act'&&!ending.goliath&&!FELLED[boss?.state]
