// Pixels that Auto starts with. Large screens get a slightly softer image
// instead of a slow one. A quality chosen by hand always means what it says.
const comfortable={high:2350000,medium:1450000}
const most=4096*2304, software=355000

// Size of the image for a window of w x h CSS pixels. `scale` is the
// player's choice, `level` what the frame budget currently allows.
export function renderSize(w,h,dpr,{auto=null,scale=1,level=1,compatible=false,maxDimension=4096}={}){
  const x=Math.max(2,w*Math.max(.1,dpr||1)),y=Math.max(2,h*Math.max(.1,dpr||1)),area=x*y
  let factor=1
  if(compatible)factor=Math.min(.74/Math.max(.1,dpr||1),Math.sqrt(software/area))*level
  else{
    if(auto)factor=Math.min(1,Math.sqrt(comfortable[auto]/area))
    factor*=scale*level
  }
  factor=Math.min(factor,Math.sqrt(most/area),maxDimension/Math.max(x,y))
  // Whole windows keep their exact size, so no pixel is resampled.
  return {width:Math.max(2,Math.floor(x*factor+.001)),height:Math.max(2,Math.floor(y*factor+.001))}
}

const ms=value=>value.toFixed(1)
// A fixed-size set of counters. The diagnostics never retain frames or
// references to an arena and include stalls in the displayed frame time.
export class FrameMeter{
  constructor(){this.reset()}
  reset(){
    this.time=this.frames=this.stalls=this.worst=0
    this.simulation=this.drawing=0
  }
  // `simulation` and `drawing` are processor milliseconds of this frame.
  add(seconds,{simulation=0,drawing=0,card=0}={}){
    if(!(seconds>0))return
    this.time+=seconds
    this.frames++
    this.simulation+=simulation
    this.drawing+=drawing
    if(seconds>.1)this.stalls++
    this.worst=Math.max(this.worst,seconds)
    if(this.time<2)return
    const {frames}=this
    let text=Math.round(frames/this.time)+' FPS  ·  Longest '+Math.round(1000*this.worst)+' ms  ·  '+this.stalls+' over 100 ms'
    if(this.simulation||this.drawing)text+='\nSimulation '+ms(this.simulation/frames)+' ms  ·  Drawing '+ms(this.drawing/frames)+' ms'+
      (card?'  ·  Graphics card '+Math.round(card)+' ms':'')
    this.reset()
    return text
  }
}
