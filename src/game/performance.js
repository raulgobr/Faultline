// Holds 60 frames per second by spending less where the time really goes.
// A busy graphics card gets fewer pixels first and a lower quality tier
// after that. A busy processor gets a simpler crowd, fewer effects and
// plainer distant models, and keeps its pixels: they would not help it.
//
// A new image size reallocates every render target, so there are few sizes,
// changes are rare, and each one makes the next recovery wait longer.
const target=1000/60
const late=.022
const rungs={
  high:[[1,'high'],[.8,'high'],[.64,'high'],[.64,'medium'],[.5,'medium'],[.5,'low']],
  medium:[[1,'medium'],[.8,'medium'],[.64,'medium'],[.64,'low'],[.5,'low']],
  low:[[1,'low'],[.8,'low'],[.64,'low']],
  software:[[1,'low'],[.75,'low'],[.5,'low']]
}
export const tiers=['low','medium','high']
const weight={high:1,medium:.62,low:.36}      // graphics cost of a tier
const cost=([scale,tier])=>scale*scale*weight[tier]
const calm=1                                  // seconds without changes after a cut
const pixelWait=10,workWait=8,longestWait=600 // in windows of half a second
const gain=.87                                // of the old frame time, or a smaller image was no help
const doubt=40                                // windows without another try after that, at first

export class FrameBudget{
  constructor(){this.reset()}
  reset(){
    this.level=0             // rungs down from the requested quality
    this.load=0              // simulation detail given up, 0 to 2
    this.wait=pixelWait
    this.loadWait=workWait
    this.trial=null          // the last smaller image, until it has won some time
    this.blocked=0
    this.doubt=doubt
    this.fps=this.shown=this.shownTime=0
    this.quiet=0
    this.clearSamples()
  }
  clearSamples(){
    this.card=this.processor=this.unclear=this.clean=0
    this.held=0
    this.clearWindow()
    this.recorded=false
  }
  clearWindow(){
    this.frames=this.elapsed=this.late=this.lateTime=this.lateWork=0
    this.simulation=this.drawing=this.measured=0
    this.waiting=this.checked=0
  }
  // Start of play, a teleport, a respawn, another look: the first frames
  // say nothing about the ones that follow.
  cut(){
    this.trial=null
    this.clearSamples()
    this.quiet=calm
  }
  // Processor time of the last frame. The graphics card works in parallel.
  record(simulation,drawing){
    this.sim=Math.max(0,simulation)
    this.draw=Math.max(0,drawing)
    this.recorded=true
  }
  // Whether the card was still busy with the last frame when this one
  // began, and how long it needs to finish one. See card.js.
  observe(waiting,milliseconds=0){
    this.checked++
    if(waiting)this.waiting++
    this.cardMs=milliseconds
  }
  readout(seconds){
    this.shown++
    this.shownTime+=seconds
    if(this.shownTime<.48)return
    this.fps=Math.max(1,Math.round(this.shown/this.shownTime))
    this.shown=this.shownTime=0
  }
  sample(seconds,adaptive=true){
    if(!(seconds>0)||!Number.isFinite(seconds))return
    this.readout(seconds)
    if(!adaptive){
      this.level=this.load=0
      this.trial=null
      this.clearSamples()
      return
    }
    if(this.quiet>0){
      this.quiet-=seconds
      this.clearWindow()
      this.recorded=false
      return
    }
    this.elapsed+=seconds
    this.frames++
    const work=this.recorded?Math.min((this.sim+this.draw)/1000,seconds):0
    if(seconds>late){
      this.late++
      this.lateTime+=seconds
      this.lateWork+=work
    }
    if(this.recorded){
      this.simulation+=this.sim
      this.drawing+=this.draw
      this.measured++
      this.recorded=false
    }
    if(this.elapsed>=.48)this.judge()
  }
  // Fewer pixels help the software renderer too, unless the time goes into
  // the simulation.
  cause(ms){
    const sim=this.measured?this.simulation/this.measured:0
    const work=sim+(this.measured?this.drawing/this.measured:0)
    if(this.software)return sim>ms*.5?'processor':'card'
    if(work>ms*.7||this.lateWork>this.lateTime*.62)return 'processor'
    // Work that is longer than a beat of the display makes every picture late,
    // whatever the card does. Ease it first, as long as there is a way.
    if(work>target*.9&&this.load<Math.min(2,this.most))return 'processor'
    if(!this.checked)return 'card'
    return this.waiting>this.checked*.4?'card':'unclear'
  }
  judge(){
    const {frames,elapsed}=this,ms=elapsed*1000/frames,fps=frames/elapsed
    const share=this.late/frames
    // One frame in ten that misses its turn is a visible stutter. A single
    // long one is a hitch, and lowering anything would only add another.
    const slow=fps<56&&this.late>1&&(share>.09||this.lateTime>elapsed*.17)
    const why=slow?this.cause(ms):null
    for(const name of ['card','processor','unclear'])this[name]=why===name?this[name]+1:0
    this.clean=!slow&&share<.05?this.clean+1:0
    this.work=(this.simulation+this.drawing)/Math.max(1,this.measured)
    this.fenced=this.checked>0
    this.idle=!this.fenced||this.waiting<=this.checked*.1
    this.clearWindow()
    if(this.blocked)this.blocked--
    const patience=fps<24?1:2
    if(this.trial&&(slow||this.clean>1)&&this.review(ms,slow))return
    if(this.card>=patience)this.blocked?this.lighten():this.lower(ms)
    else if(this.processor>=patience)this.lighten()
    // Neither side is busy. Something outside the game takes the time, or a
    // slow browser compositor. Fewer pixels help only the latter: try once.
    else if(this.unclear>=4&&!this.blocked)this.lower(ms,target,longestWait)
    else this.recover()
  }
  // Go straight to the size that fits, but change the tier only once the
  // image is as small as this tier allows.
  lower(ms,needed=ms,pause=this.doubt){
    const {list,level:from,wait}=this,now=list[from]
    let next=from+1
    if(next>=list.length)return this.lighten()
    const goal=cost(now)*target/needed
    while(next+1<list.length&&list[next+1][1]===now[1]&&cost(list[next])>goal)next++
    this.trial=this.fenced?{from,ms,wait,pause,failed:0}:null
    this.level=next
    this.wait=Math.min(longestWait,wait*2.5)
    this.settle()
    return true
  }
  lighten(){
    if(this.load>=2||this.load>=this.most)return false
    this.load++
    this.loadWait=Math.min(120,this.loadWait*1.5)
    this.settle(.25)
    return true
  }
  // Give a change time to act before judging again.
  settle(seconds=.6){
    this.clearSamples()
    this.quiet=seconds
  }
  // A smaller image has to win time. In Firefox a driver thread without a free
  // core holds the fences back just like a busy card does, and only the
  // result tells them apart. Returns true while that is open or was undone.
  review(ms,slow){
    const {trial}=this
    if(!slow||ms<trial.ms*gain){
      this.trial=null
      this.doubt=doubt
      return false
    }
    if(++trial.failed<2)return true
    this.trial=null
    this.level=trial.from
    this.wait=trial.wait
    this.blocked=trial.pause
    this.doubt=Math.min(longestWait,this.doubt*3)
    this.settle()
    return true
  }
  recover(){
    if(this.load&&this.clean>=this.loadWait&&this.work<target*.62){
      this.load--
      this.clean=0
      return
    }
    if(this.level&&this.clean>=this.wait&&this.hasRoom()){
      this.level--
      this.held=0
      this.settle()
      return
    }
    // Two quiet minutes are forgiven.
    if(this.clean&&++this.held>=240){
      this.held=0
      this.wait=Math.max(pixelWait,this.wait/2)
      this.loadWait=Math.max(workWait,this.loadWait/2)
    }
  }
  // The measured time includes the way to the card and back, so refuse only
  // when the next size clearly does not fit.
  hasRoom(){
    if(!this.idle)return false
    const {list,level}=this
    return !(this.cardMs>0)||this.cardMs*cost(list[level-1])/cost(list[level])<target*1.4
  }
  // `quality` is auto, high, medium or low. Only auto and the software
  // renderer adapt. `start` is where auto begins.
  settings(quality,software=false,start='high'){
    const first=software?'software':quality==='auto'?start:quality
    if(this.first!==first){
      this.first=first
      this.list=rungs[first]
      // What the other renderer or quality has shown says nothing about this.
      this.level=this.blocked=0
      this.trial=null
      this.clearSamples()
    }
    this.software=software
    const [scale,tier]=this.list[Math.min(this.level,this.list.length-1)]
    const rank=tiers.indexOf(tier)
    this.most=rank
    const detail=Math.max(0,Math.min(rank,tiers.indexOf(software?'low':first)-this.load))
    return {scale,quality:tier,detail,lod:tiers[detail]}
  }
}
