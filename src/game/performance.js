// Measure displayed time independently of simulation time. User-visible FPS
// includes stutters. Quality decisions use several measurements and avoid
// cutting pixel count to pay for a CPU-heavy physics step.
const scale=[1,.87,.75,.65,.56,.49]
const qualityNames=['low','medium','high']
const recoveryWindows=7
export class FrameBudget {
  constructor(){this.reset()}
  reset(){
    this.scaleLevel=this.geometryLoss=this.fps=0
    this.changes=[]
    this.clearSamples()
  }
  get level(){return this.scaleLevel+this.geometryLoss}
  clearSamples(){
    this.under=this.over=this.graphicsOver=0
    this.previousPressure=false
    this.recoveryWait=recoveryWindows
    this.trial=0
    this.clearWindow()
    this.recorded=false
  }
  clearWindow(){
    this.frames=this.elapsed=this.late=this.simulation=this.drawing=this.measured=0
    this.lateTime=this.lateSimulation=0
  }
  // These are CPU measurements. GPU presentation can finish later. Keep
  // unaccounted frame time in the display budget to cover that wait.
  record(simMs,drawMs){
    this.simMs=Math.max(0,simMs)
    this.drawMs=Math.max(0,drawMs)
    this.recorded=true
  }
  reduceGeometry(){
    if(this.geometryLoss>=this.limit)return false
    this.geometryLoss++
    this.changes.push('geometryLoss')
    return true
  }
  reducePixels(){
    if(this.scaleLevel>=scale.length-1||scale[this.scaleLevel]<=this.floor)return false
    this.scaleLevel++
    this.changes.push('scaleLevel')
    return true
  }
  sample(seconds,adaptive=true){
    if(!(seconds>0)||!Number.isFinite(seconds))return
    this.elapsed+=seconds
    this.frames++
    const simTime=this.recorded?Math.min(this.simMs,seconds*1000):0
    if(seconds>.022){
      this.late++
      this.lateTime+=seconds
      this.lateSimulation+=simTime/1000
    }
    if(this.recorded){
      this.simulation+=simTime
      this.drawing+=this.drawMs
      this.measured++
      this.recorded=false
    }
    if(this.elapsed<.48)return
    this.fps=Math.max(1,Math.round(this.frames/this.elapsed))
    if(!adaptive){
      this.scaleLevel=this.geometryLoss=0
      this.changes.length=0
      this.clearSamples()
      return
    }
    const late=this.late/this.frames
    // Five quick frames and a 120 ms stall can average 30 FPS. Count the
    // time spent waiting too, but don't react to a single startup hitch.
    const pressure=this.fps<45&&(late>.32||this.lateTime>this.elapsed*.42)
    const slow=pressure&&(this.late>=2||this.previousPressure)
    this.previousPressure=pressure
    const ms=this.elapsed*1000/this.frames
    const sim=this.measured?this.simulation/this.measured:0
    const draw=this.measured?this.drawing/this.measured:0
    // Smooth frames can mask simulation spikes in the overall average.
    const graphicsBound=Math.max(draw,ms-sim)>=17&&sim<ms*.57&&this.lateSimulation<this.lateTime*.57
    this.clearWindow()
    this.over=slow?this.over+1:0
    this.graphicsOver=slow&&graphicsBound?Math.min(2,this.graphicsOver+1):0
    this.under=this.fps>=56&&late<.09?this.under+1:0
    if(this.over>=2 || slow&&this.fps<24){
      // A slow frame can change either geometry or the render target. Keep
      // the other stable until at least one full sampling window has passed.
      const canScale=this.graphicsOver>=2
      const preferScale=canScale&&(this.changes.at(-1)!=='scaleLevel'||this.geometryLoss>=this.limit)
      if(!preferScale||!this.reducePixels()){
        if(!this.reduceGeometry()&&canScale)this.reducePixels()
      }
      // Avoid repeatedly allocating a larger target that immediately
      // misses budget. Allow normal recovery after a successful trial.
      if(this.trial){
        this.recoveryWait=Math.min(recoveryWindows*4,this.recoveryWait*2)
        this.trial=0
      }
      this.over=0
    }else if(this.under>=this.recoveryWait){
      const axis=this.changes.pop()
      if(axis){
        this[axis]--
        this.trial=4
      }
      this.under=0
    }else if(this.trial&&--this.trial===0)this.recoveryWait=recoveryWindows
  }
  get limit(){return this.maxDetail??2}
  settings(requested,software=false){
    this.maxDetail=requested==='high'?2:requested==='medium'?1:0
    const detail=Math.max(0,this.limit-this.geometryLoss)
    this.floor=software?.5:this.limit===0?.73:this.limit===1?.59:.49
    return {detail,quality:qualityNames[detail],scale:Math.max(this.floor,scale[this.scaleLevel])}
  }
}
