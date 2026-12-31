import {MAT as M,PITCH,SIDE} from './common.js'

const colors=[0xff3f18,0xffbc22,0x3cee89]

// One clock per junction, shared by both approaches, every signal head
// and pedestrians. The green wave advances one block at avenue speed.
function junctionOffset(x,z){
  const col=Math.round(x/PITCH),row=Math.round(z/PITCH)
  // Give the southern bridge approach the offset of its incoming wave.
  // A second queue arrives here from the waterfront turn lanes.
  return col*5.25-row*4.91+(col===1&&row===-SIDE?6.1:0)
}
const wrap=t=>(t%22+22)%22
const shown=phase=>phase<8 ? 2 : phase<9.5 ? 1 : 0

export function signalPhase(time,axis,x=0,z=0) {
  return wrap(time+junctionOffset(x,z)+axis*11)
}

export function light(time,axis,x,z) {
  return shown(signalPhase(time,axis,x,z))
}

// Where the power is out, a crossing is a four-way stop: everybody halts at the
// line first. The two streets then still go in turns, in the rhythm of the dead
// lights, which is what people on foot count on. `gap` is the way to the line.
const STANDING=.35,AT_LINE=2.3,LOOKS=.7
export function halting(car,crossing,gap,time){
  if(car.halted===crossing)return time<car.haltedUntil
  if(gap<AT_LINE&&car.velocity<STANDING){
    car.halted=crossing
    car.haltedUntil=time+LOOKS
  }
  return true
}

// The city has about a thousand lamps. A run turns to a quarter of them in each
// step, always neighbours together, so that a block is only packed once for the
// picture. Nobody sees that a light changes three steps late.
export const SHARES=4
// `power` knows which crossings have electricity, null means all of them.
// With a `turn` only the share of the lamps whose turn it is gets looked at.
export function updateSignals(lamps,time,power=null,turn=-1) {
  const share=turn%SHARES,all=turn<0
  const from=all?0:Math.floor(lamps.length*share/SHARES),to=all?lamps.length:Math.floor(lamps.length*(share+1)/SHARES)
  for(let i=from;i<to;i++) {
    const lamp=lamps[i]
    // A standing lamp never moves or turns, so its place in the cycle is fixed.
    if(lamp.beat===undefined){
      const axis=Math.abs(1-2*lamp.q.y*lamp.q.y)>.5 ? 1:0
      lamp.beat=junctionOffset(lamp.p.x,lamp.p.z)+axis*11
    }
    const state=lamp.active||lamp.pile||power&&!power.signalled(lamp.p.x,lamp.p.z)?-1:shown(wrap(time+lamp.beat))
    if(lamp.state===state)continue
    lamp.state=state
    for(const disc of lamp.parts)if(disc.signal||disc.shape==='rod'&&disc.s.x===.26) {
      disc.color=disc.param===state?colors[state]:0x202327
      disc.mat=disc.param===state?M.GLOW:M.PLAIN
    }
  }
}
