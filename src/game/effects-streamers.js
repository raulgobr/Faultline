import {vec,clamp} from './common.js'
import {Ring,STRIDE} from './effects-shards.js'
import {displayed} from './motion.js'

// The smoke of a rocket motor, vapour off the wings and the soot of a hit jet
// hang in the air as long lines. A line is a chain of short pieces, each
// written once. The shader in src/render/particles-streamers.js and streamAt()
// below work out from the age of a piece how far it has drifted and widened.
//   0 start xyz, time                4 end xyz, time
//   8 way of flight at the start,   12 way of flight at the end,
//     kind + .98 x strength there       strength there
export const STREAM={ROCKET:0,GLIDE:1,TIP:2,ROOT:3,SOOT:4}
// Life in seconds, first radius, widening in the first second (metres), and
// how much the fresh line hides, as optical depth through its middle.
export const streams=[[9,.24,.92,3.4],[3.2,.09,.3,.75],[.9,.045,.17,1.2],[.062,.3,3.4,1.5],[9,.8,2.3,4.4]]
// sRGB colours. Only the simple renderer reads them, see `tones` in the shader.
const paints=[0xf0f1f0,0xe9ecee,0xf6f8fa,0xf6f8fa,0x2c2a29]
// Metres between two fixed points, and the wind that carries everything.
const GAP=8
export const WIND=[2.4,.32,-.7]

const point=vec(),head=vec()
export class Streamers{
  constructor(detail=2){
    this.ring=new Ring(detail?2048:1024)
    this.heads=[]
    this.spare=[]
    this.known=new WeakMap()
    this.beat=0
  }
  // Between begin() and end() every flying thing names the lines it draws.
  // `slot` tells the lines of one body apart, `local` is where it starts.
  begin(){this.beat++}
  feed(body,slot,kind,local,strength,time){
    let lines=this.known.get(body)
    if(!lines)this.known.set(body,lines=[])
    point.copy(local).applyQuaternion(body.q).add(body.p)
    let h=lines[slot]
    if(h&&(h.body!==body||h.slot!==slot))h=null
    // A motor that burns out goes on as a thinner line from the same point.
    const from=h&&h.kind!==kind?this.close(h):h?null:point
    if(from)h=lines[slot]=this.open(body,slot,kind,local,from,strength,time)
    else if(h.last.distanceToSquared(h.start)>GAP*GAP){
      this.write(h,h.last,h.lastTime)
      h.start.copy(h.last)
      h.startWay.copy(h.way)
      h.startTime=h.lastTime
      h.startStrength=h.strength
      h.at=this.ring.slot()
    }
    const moved=head.subVectors(point,h.last).length()
    if(moved>.01)h.way.copy(head).multiplyScalar(1/moved)
    h.last.copy(point)
    h.lastTime=time
    h.strength=strength
    h.beat=this.beat
  }
  // Lines that nobody named in this step end where they were.
  end(){
    const {heads}=this
    for(let i=heads.length-1;i>=0;i--)if(heads[i].beat!==this.beat)this.close(heads[i])
  }
  open(body,slot,kind,local,from,strength,time){
    const h=this.spare.pop()??{start:vec(),last:vec(),way:vec(),startWay:vec(),local:vec()}
    h.start.copy(from)
    h.last.copy(from)
    h.way.set(0,0,-1).applyQuaternion(body.q)
    h.startWay.copy(h.way)
    h.local.copy(local)
    Object.assign(h,{body,slot,kind,startTime:time,lastTime:time,startStrength:strength,strength,at:this.ring.slot()})
    this.heads.push(h)
    return h
  }
  close(h){
    this.write(h,h.last,h.lastTime)
    this.heads.splice(this.heads.indexOf(h),1)
    this.spare.push(h)
    h.body=null
    return h.last
  }
  write(h,p,time){
    const a=this.ring.array,o=h.at,{start:s,startWay:v,way:w}=h
    a[o]=s.x;a[o+1]=s.y;a[o+2]=s.z;a[o+3]=h.startTime
    a[o+4]=p.x;a[o+5]=p.y;a[o+6]=p.z;a[o+7]=time
    a[o+8]=v.x;a[o+9]=v.y;a[o+10]=v.z;a[o+11]=h.kind+clamp(h.startStrength,0,1)*.98
    a[o+12]=w.x;a[o+13]=w.y;a[o+14]=w.z;a[o+15]=clamp(h.strength,0,1)
    this.ring.touch(o/STRIDE)
    this.ring.until=Math.max(this.ring.until,time+streams[h.kind][0])
  }
  // The newest piece reaches up to where its body is drawn, which lies
  // between the last two steps.
  reach(view,time){
    for(const h of this.heads){
      const {p,q}=displayed(h.body,view)
      this.write(h,point.copy(h.local).applyQuaternion(q).add(p),Math.max(time,h.startTime))
    }
  }
  // For the simple renderer and tests: calls draw(a,b,radius,opacity,colour)
  // for every piece that can still be seen.
  each(time,draw){
    const {array:a,count}=this.ring
    for(let o=0;o<count*STRIDE;o+=STRIDE){
      const kind=Math.floor(a[o+11]),age=time-a[o+7]
      if(!a[o+7]||age>=streams[kind][0])continue
      const radius=streamAt(a,o,time,from),other=streamAt(a,o+4,time,to)
      const strength=((a[o+11]-kind)/.98+a[o+15])*.5
      draw(from,to,(radius+other)*.5,hides(kind,age)*strength,paints[kind])
    }
  }
}
const from=vec(),to=vec()
// How far a point of a line has drifted, and how wide the line is there. The
// same as `carried` and `girth` in the shader, without the slow swirls.
function streamAt(a,o,time,out){
  const kind=Math.floor(a[o-o%STRIDE+11]),age=Math.max(0,time-a[o+3])
  out.set(a[o]+WIND[0]*age,a[o+1]+WIND[1]*age,a[o+2]+WIND[2]*age)
  return widthAt(kind,age)
}
export const widthAt=(kind,age)=>streams[kind][1]+streams[kind][2]*age**.6
export function hides(kind,age){
  const [life,first,,depth]=streams[kind],fade=clamp((1-age/life)/.5,0,1)
  return 1-Math.exp(-depth*(first/widthAt(kind,age))**.45*fade*fade*(3-2*fade))
}
