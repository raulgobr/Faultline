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

export function updateSignals(lamps,time) {
  for(const lamp of lamps) {
    // A standing lamp never moves or turns, so its place in the cycle is fixed.
    if(lamp.beat===undefined){
      const axis=Math.abs(1-2*lamp.q.y*lamp.q.y)>.5 ? 1:0
      lamp.beat=junctionOffset(lamp.p.x,lamp.p.z)+axis*11
    }
    const state=lamp.active||lamp.pile?-1:shown(wrap(time+lamp.beat))
    if(lamp.state===state)continue
    lamp.state=state
    for(const disc of lamp.parts)if(disc.signal||disc.shape==='rod'&&disc.s.x===.26) {
      disc.color=disc.param===state?colors[state]:0x202327
      disc.mat=disc.param===state?M.GLOW:M.PLAIN
    }
  }
}
