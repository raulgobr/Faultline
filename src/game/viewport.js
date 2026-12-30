// Keep simulation-only slowdowns sharp. Once the frame budget has actually
// requested fewer pixels, also cap them at the current detail tier.
const limits={high:2350000,medium:1450000,low:750000}
const cpuLimits={high:850000,medium:600000,low:355000}
export function renderSize(w,h,dpr,requested,active,scale,software,maxDimension=4096){
  const caps=software?cpuLimits:limits
  const area=scale<1?Math.min(caps[requested]*scale*scale,caps[active]):caps[requested]
  const maxRatio=requested==='high'?1.5:requested==='medium'?1:.74
  const x=Math.max(2,w),y=Math.max(2,h)
  const ratio=Math.min(Math.max(.1,dpr),maxRatio)*scale
  const factor=Math.min(ratio,Math.sqrt(area/(x*y)),maxDimension/Math.max(x,y))
  return {width:Math.max(2,Math.floor(x*factor)),height:Math.max(2,Math.floor(y*factor))}
}

// A fixed-size set of counters. The diagnostics never retain frames or
// references to an arena and include stalls in the displayed frame time.
export class FrameMeter{
  constructor(){this.reset()}
  reset(){
    this.time=this.frames=this.stalls=this.worst=0
  }
  add(seconds){
    if(!(seconds>0))return
    this.time+=seconds
    this.frames++
    if(seconds>.1)this.stalls++
    this.worst=Math.max(this.worst,seconds)
    if(this.time<2)return
    const text=Math.round(this.frames/this.time)+' FPS  ·  Longest '+Math.round(1000*this.worst)+' ms  ·  '+this.stalls+' over 100 ms'
    this.reset()
    return text
  }
}
