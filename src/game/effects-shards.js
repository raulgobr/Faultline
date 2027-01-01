import {clamp,TAU} from './common.js'
import {NATURE,onLand,WATER} from './world.js'
import {inCountry,surfaceAt} from './terrain-contact.js'
import {weight} from './gravity.js'

// Fragments that are never simulated. The launch values of each one are
// written once, and both the vertex shader (particles-shards.js) and
// shardAt() below work out the same flight from them: drag and gravity to
// the first contact, then up to three hops and a short slide.
//   0 position xyz, launch time     4 velocity xyz, life in seconds
//   8 size, seconds to the first contact, kind + random fraction, width
//  12 colour rgb, how much heavier everything is than on the earth, see gravity.js
export const STRIDE=16
export const SHARD={STONE:0,METAL:1,GLASS:2,SPARK:3,ION:4,EMBER:5,WATER:6}
// Gravity, drag, bounce, share of sideways speed kept in a bounce.
export const laws=[
  [9.81,.09,.30,.66],[9.81,.07,.36,.72],[9.81,.52,.13,.62],
  [9.81,1.05,.42,.70],[2,1.18,.3,.6],[-3.1,1.35,0,0],[9.81,1.2,0,0]
]
const NEVER=1e6
// Sparks of the ion beam and embers float.
const burden=kind=>kind===SHARD.ION||kind===SHARD.EMBER?0:weight-1
const capacities=[[1024,768,1024],[2048,1536,2048],[4096,3072,4096]]

// Seconds until a fragment launched at height `h` above its floor lands.
export function landing(h,vy,g,k){
  if(g<=0)return NEVER
  let t=(vy+Math.sqrt(vy*vy+2*g*Math.max(h,0)))/g
  // Newton steps on the exact curve with drag, from the drag-free guess.
  const fall=g/k
  for(let i=0;i<3;i++){
    const e=Math.exp(-k*t)
    const y=h+(vy+fall)*(1-e)/k-fall*t,slope=(vy+fall)*e-fall
    if(slope>-1e-3)break
    t=Math.max(0,t-y/slope)
  }
  return t
}

export class Ring{
  constructor(capacity){
    this.capacity=capacity
    this.array=new Float32Array(capacity*STRIDE)
    this.next=this.count=0
    // Range written since the renderer last read the ring. `wrapped` means
    // the write position passed the end, so everything is sent again.
    this.from=Infinity
    this.to=0
    this.until=-1
  }
  slot(){
    const i=this.next
    this.next=(i+1)%this.capacity
    this.count=Math.min(this.capacity,this.count+1)
    this.touch(i)
    return i*STRIDE
  }
  touch(i){
    if(i<this.from)this.from=i
    if(i>=this.to)this.to=i+1
  }
  sent(){this.from=Infinity;this.to=0}
  live(time){
    const a=this.array
    let n=0
    for(let o=0;o<this.count*STRIDE;o+=STRIDE)if(time-a[o+3]<a[o+7])n++
    return n
  }
}

export class Shards{
  constructor(detail=2){
    const [solid,glass,spark]=capacities[detail]
    this.solid=new Ring(solid)
    this.glass=new Ring(glass)
    this.spark=new Ring(spark)
    this.rings=[this.solid,this.glass,this.spark]
    this.seed=7321
  }
  // A private generator. Visual fragments must not shift the random
  // sequence that the simulation draws from.
  random(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
    return this.seed/4294967296
  }
  ring(kind){return kind===SHARD.GLASS?this.glass:kind<SHARD.GLASS?this.solid:this.spark}
  add(kind,x,y,z,vx,vy,vz,size,life,color,time,craters,width=1){
    const ring=this.ring(kind),o=ring.slot(),a=ring.array,[pull,k]=laws[kind],extra=burden(kind),g=pull*(1+extra)
    let land=NEVER
    if(g>0&&kind!==SHARD.ION){
      let floor=0,dry=true
      if(z<NATURE.bottom&&inCountry(x,z)){
        // On a slope it comes down lower or higher than where it left.
        floor=surfaceAt(craters,x,z)
        for(let i=0;i<3;i++){
          land=landing(y-floor,vy,g,k)
          const reach=(1-Math.exp(-k*land))/k,next=surfaceAt(craters,x+vx*reach,z+vz*reach)
          if(Math.abs(next-floor)<.05)break
          floor=(floor+next)*.5
        }
        land=landing(y-floor,vy,g,k)
        dry=floor>WATER
      }else{
        land=landing(y-floor,vy,g,k)
        const reach=(1-Math.exp(-k*land))/k,tx=x+vx*reach,tz=z+vz*reach
        dry=onLand(tx,tz)
        floor=surfaceAt(craters,tx,tz)
        if(floor)land=landing(y-floor,vy,g,k)
      }
      // Nothing lies on the harbour. Water drops end where they land.
      if(!dry||kind===SHARD.WATER)life=Math.min(life,land+.02)
    }
    a[o]=x;a[o+1]=y;a[o+2]=z;a[o+3]=time
    a[o+4]=vx;a[o+5]=vy;a[o+6]=vz;a[o+7]=life
    a[o+8]=size;a[o+9]=land;a[o+10]=kind+this.random()*.98;a[o+11]=width
    a[o+12]=(color>>16&255)/255;a[o+13]=(color>>8&255)/255;a[o+14]=(color&255)/255;a[o+15]=extra
    ring.until=Math.max(ring.until,time+life)
  }
  // A cone or a full sphere of fragments. `normal` pushes them away from
  // the surface they broke out of.
  burst(kind,p,count,{spread=.3,speed=10,normal=null,up=.24,size=[.03,.12],life=[2,5],colors,time=0,craters=null,drift=null}){
    const r=()=>this.random()
    for(let i=0;i<count;i++){
      const y=r()*2-1,a=r()*TAU,q=Math.sqrt(1-y*y)
      let dx=q*Math.cos(a),dy=y,dz=q*Math.sin(a)
      if(normal){
        const push=.65+.62*r()
        dx+=normal.x*push;dy+=normal.y*push;dz+=normal.z*push
      }
      dy+=up
      const inv=1/Math.max(.05,Math.hypot(dx,dy,dz)),out=spread*r()*inv
      const x=p.x+dx*out,z=p.z+dz*out
      let height=p.y+dy*out
      const ground=surfaceAt(craters,x,z)
      if(height<ground+.05)height=ground+.05
      // Few fast pieces and many slow ones, as in a real fracture.
      const v=speed*(.22+1.05*r()**1.6)*inv
      const s=size[0]+(size[1]-size[0])*r()**2.4
      this.add(kind,x,height,z,dx*v+(drift?.x??0),dy*v+(drift?.y??0),dz*v+(drift?.z??0),
        s,life[0]+(life[1]-life[0])*r(),colors[Math.min(colors.length-1,Math.floor(r()*colors.length))],time,craters)
    }
  }
  live(time=0){return this.rings.reduce((n,ring)=>n+ring.live(time),0)}
  // Launch resting and flying pieces again from where they are now, with a
  // velocity given by `push(x,y,z,v)`. Used by blasts and fresh craters.
  relaunch(x,y,z,reach,time,craters,push){
    for(const ring of [this.solid,this.glass]){
      const a=ring.array
      for(let i=0;i<ring.count;i++){
        const o=i*STRIDE,age=time-a[o+3]
        if(age>=a[o+7]||age<0)continue
        // Launch point first: most pieces are nowhere near this event.
        if(Math.abs(a[o]-x)>reach+60||Math.abs(a[o+2]-z)>reach+60)continue
        shardAt(ring,i,time,at)
        const dx=at.x-x,dy=at.y-y,dz=at.z-z
        if(dx*dx+dy*dy+dz*dz>reach*reach)continue
        push(at,Math.hypot(dx,dy,dz))
        const kind=Math.floor(a[o+10]),[pull,k]=laws[kind]
        a[o+15]=burden(kind)
        const floor=surfaceAt(craters,at.x,at.z)
        a[o]=at.x;a[o+1]=Math.max(at.y,floor+.02);a[o+2]=at.z;a[o+3]=time
        a[o+4]=at.vx;a[o+5]=at.vy;a[o+6]=at.vz;a[o+7]-=age
        a[o+9]=landing(a[o+1]-floor,at.vy,pull*(1+a[o+15]),k)
        ring.touch(i)
      }
    }
  }
}
const at={x:0,y:0,z:0,vx:0,vy:0,vz:0,rest:false}

// The flight of one fragment, line for line the same as `flight()` in
// particles-shards.js.
export function shardAt(ring,i,time,out={}){
  const a=ring.array,o=i*STRIDE,[pull,k,bounce,keep]=laws[Math.floor(a[o+10])],g=pull*(1+a[o+15])
  const t=Math.max(0,time-a[o+3]),land=a[o+9],s=Math.min(t,land),e=Math.exp(-k*s),fall=-g/k
  out.x=a[o]+a[o+4]*(1-e)/k
  out.y=a[o+1]+fall*s+(a[o+5]-fall)*(1-e)/k
  out.z=a[o+2]+a[o+6]*(1-e)/k
  out.vx=a[o+4]*e;out.vy=fall+(a[o+5]-fall)*e;out.vz=a[o+6]*e
  out.rest=false
  let left=t-land
  if(left<=0)return out
  for(let j=0;j<3;j++){
    out.vx*=keep;out.vz*=keep;out.vy*=-bounce
    const hop=2*out.vy/g
    if(left<hop){
      out.x+=out.vx*left;out.z+=out.vz*left
      out.y+=(out.vy-.5*g*left)*left
      out.vy-=g*left
      return out
    }
    out.x+=out.vx*hop;out.z+=out.vz*hop
    left-=hop
    out.vy=-out.vy
  }
  const slide=Math.exp(-6*left)
  out.x+=out.vx*(1-slide)/6;out.z+=out.vz*(1-slide)/6
  out.vx*=slide;out.vz*=slide;out.vy=0
  out.rest=left>.6
  return out
}
export const shardShare=(distance,detail)=>clamp(1.25-distance/(170+90*detail),.12,1)
