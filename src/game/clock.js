import {clamp} from './common.js'

const window=48,settled=12
const longest=.05            // the world pauses during a hitch, it never leaps
const comfortable=1/60, tolerable=1/30
const mostSteps=4
const attempt=4              // frames with a single step, to get back to full rate
const firstRest=1,longestRest=8 // seconds between attempts that fail

// Turns uneven display times into whole simulation steps. The solver always
// advances 1/60 s at a time and the picture blends its last two states, so
// displays of 60, 120, 144 and 165 Hz all show even motion.
export class StepClock{
  constructor(step=1/60){
    this.step=step
    this.recent=new Float32Array(window)
    this.sorted=new Float32Array(window)
    this.reset()
  }
  reset(){
    this.count=this.at=0
    this.period=0            // measured display interval, 0 while unknown
    this.typical=this.step
    this.cost=.005           // recent price of one step, in seconds
    this.drawing=.004
    this.trial=0             // frames left in an attempt
    this.rest=0
    this.nextRest=firstRest
    this.resume()
  }
  // After a pause the display rate still holds. Only the backlog goes.
  resume(){
    this.pool=this.step      // simulated time not yet shown, in (0, step]
    this.alpha=1
    this.dt=0
    this.dropped=0
  }
  // Browsers round timestamps, Firefox to a whole millisecond. The mean of
  // many intervals is exact. A late frame counts as several intervals.
  measure(seconds){
    this.recent[this.at]=seconds
    this.at=(this.at+1)%window
    this.count=Math.min(window,this.count+1)
    if(this.count<settled||this.at%4)return
    const list=this.sorted.subarray(0,this.count)
    list.set(this.recent.subarray(0,this.count))
    list.sort()
    this.typical=list[this.count>>1]
    const base=list[this.count>>2]
    let time=0,beats=0,odd=0
    for(const v of list){
      const n=Math.max(1,Math.round(v/base))
      if(Math.abs(v-n*base)>base*.3)odd++
      else{time+=v;beats+=n}
    }
    // A variable refresh display has no fixed beat. Use its times as given.
    this.period=odd>this.count*.25?0:this.exact(time/beats)
  }
  // Rates that divide the simulation evenly are locked to it. A 59.94 Hz
  // screen then never needs a frame with two steps.
  exact(period){
    const ratio=period/this.step
    for(let k=1;k<=4;k++){
      if(Math.abs(ratio-k)<.015*k)return this.step*k
      if(Math.abs(ratio*k-1)<.015)return this.step/k
    }
    return period
  }
  // Half the display rate can keep itself up: frames are late because they
  // run two steps, and run two steps because they are late. When one step
  // would do, run single steps for a moment and see whether the display
  // follows. It does not when the graphics card is what takes so long.
  escape(seconds){
    if(this.trial){
      if(seconds<comfortable*1.3){
        this.trial=this.count=this.at=this.period=0
        this.typical=comfortable
        this.nextRest=firstRest
      }else if(!--this.trial){
        this.rest=this.nextRest
        this.nextRest=Math.min(longestRest,this.rest*2)
      }
    }else if(this.rest>0)this.rest-=seconds
    else if(this.trapped())this.trial=attempt
  }
  trapped(){
    const {cost,drawing}=this,room=comfortable*.92
    return this.typical>comfortable*1.5&&cost+drawing<room&&2*cost+drawing>room
  }
  // How many steps this frame may run. Two steps are welcome when they fit
  // into the frame. When they do not, a short moment of slower time looks
  // better than a second late frame, and work can never pile up.
  allowance(){
    if(this.trial)return 1
    const frame=clamp(this.typical,comfortable,tolerable)
    return clamp(Math.floor((frame*.86-this.drawing)/this.cost),1,mostSteps)
  }
  // `seconds` since the last displayed frame, `rate` below 1 in slow motion.
  // Returns the steps to run now. Then `dt` is the time that passed for the
  // player and `alpha` says how far to blend from the previous step.
  advance(seconds,rate=1){
    if(!(seconds>0)||!Number.isFinite(seconds)){this.dt=0;return 0}
    this.measure(seconds)
    this.escape(seconds)
    let dt=seconds
    if(this.period){
      const beats=Math.round(seconds/this.period),even=beats*this.period
      if(beats&&Math.abs(seconds-even)<this.period*.35)dt=even
    }
    this.dt=dt=Math.min(dt,Math.max(longest,Math.min(.1,this.typical*1.5)))
    this.pool+=dt*rate
    const {step}=this
    const due=Math.max(0,Math.ceil(this.pool/step-1-1e-6))
    const steps=Math.min(due,this.allowance())
    this.pool-=steps*step
    if(this.pool>step*(1+1e-6)){
      this.dropped+=this.pool-step
      this.pool=step
    }
    // On a locked display, drift back to showing the newest state.
    if(rate===1&&this.period&&this.period>=step*.999)this.pool=Math.min(step,this.pool+step*.02)
    this.alpha=clamp(this.pool/step,0,1)
    return steps
  }
  // Prices rise at once and fall slowly, so one expensive step is followed
  // by a light frame.
  record(steps,simulating,drawing){
    if(steps){
      const cost=simulating/steps
      this.cost=Math.max(.0005,this.cost+(cost-this.cost)*(cost>this.cost?.5:.12))
    }
    this.drawing+=(drawing-this.drawing)*.2
  }
}
