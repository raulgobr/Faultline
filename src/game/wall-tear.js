import {vec,rot,ID,MAT as M,TAU} from './common.js'
import {ROOM,COVER,finish,cutWall} from './room-kinds.js'

// Holes in partitions and hung ceilings. A sheet is divided into narrow
// columns that share nothing with their neighbours. Each one stands up to
// `low` and hangs down from `high`, so whatever is cut off on both sides has
// fallen, and a wall never needs more than two boxes for a column however
// often it is hit.
const COLUMN=.1        // metres
const LEAST=.24        // shorter stumps do not stay
const STUD=.6          // metres between two posts in the wall
const RAGGED=.42       // how much the rim differs from column to column
const EVEN=.25         // a rim ragged by less than this is straight for a shot or a shoulder

export class Sheet{
  constructor(width,height,column=COLUMN,grain=0){
    const n=Math.max(1,Math.round(width/column))
    this.width=width
    this.height=height
    this.step=width/n
    this.grain=grain                       // panels fall as a whole
    this.low=new Float32Array(n).fill(height)
    this.high=new Float32Array(n).fill(height)
  }
  // Tears an opening around (u, v), `wide` and `tall` to each side, and
  // returns how many square metres fell out of it.
  open(u,v,wide,tall,rng){
    const {low,step,height}=this,n=low.length,group=this.grain?1:Math.max(1,Math.round(wide*.17/step))
    let area=0
    for(let i=0;i<n;i+=group){
      const off=((Math.min(n,i+group)+i)/2*step-u)/wide
      if(Math.abs(off)>=1)continue
      const half=tall*Math.sqrt(1-off*off)
      const from=v-half*(1-RAGGED*rng()),to=v+half*(1-RAGGED*rng())
      if(to<=0||from>=height-.02)continue
      for(let k=i;k<Math.min(n,i+group);k++)area+=this.cut(k,from,to)*step
    }
    return area
  }
  cut(k,from,to){
    const {low,high,height,grain}=this,whole=low[k]>=height,was=whole?0:high[k]-low[k]
    if(grain){from=Math.floor(from/grain+.5)*grain;to=Math.ceil(to/grain-.5)*grain}
    if(to-from<.05)return 0
    let a=Math.min(low[k],Math.max(0,from)),b=whole?Math.min(height,to):Math.max(high[k],Math.min(height,to))
    if(a<LEAST)a=0
    if(height-b<LEAST)b=height
    low[k]=a
    high[k]=b
    return b-a-was
  }
  // The gap over one place along the sheet: [from, to], or null.
  gap(u){
    const {low,high,step,height}=this,k=Math.min(low.length-1,Math.max(0,Math.floor(u/step)))
    return low[k]>=height?null:[low[k],high[k]]
  }
  // Somebody else has taken this stretch away.
  clear(from,to){
    const {low,high,step,height}=this
    for(let i=0;i<low.length;i++)if((i+.5)*step>from&&(i+.5)*step<to){low[i]=0;high[i]=height}
  }
  // Neighbours that differ by no more than `even` metres: [first, end, mean].
  // What is gone altogether, or still whole, is a run of its own.
  runs(values,even){
    const {height}=this,list=[],kind=v=>v<=0?0:v>=height?2:1
    for(let i=0,k;i<values.length;i=k){
      let sum=0
      for(k=i;k<values.length&&Math.abs(values[k]-values[i])<=even&&kind(values[k])===kind(values[i]);k++)sum+=values[k]
      list.push([i,k,sum/(k-i)])
    }
    return list
  }
  // What is left, as [from, to, bottom, top].
  rects(even=0){
    const {low,high,step,height}=this,list=[]
    for(const [i,k,top] of this.runs(low,even))if(top>0)list.push([i*step,k*step,0,Math.min(top,height)])
    for(const [i,k,bottom] of this.runs(high,even))if(bottom<height)list.push([i*step,k*step,bottom,height])
    return list
  }
}

// A partition as it was drawn, with the sheet that keeps its holes.
export class TornWall{
  constructor(a){
    const {p,s}=a
    this.part=a
    this.thinX=s.x<s.z
    this.from=this.thinX?p.z-s.z/2:p.x-s.x/2
    this.y=p.y-s.y/2
    this.head=s.y<3.5                      // over a door
    this.sheet=new Sheet(this.thinX?s.z:s.x,s.y)
    const front=Math.floor(a.param/64)%128,back=Math.floor(a.param/8192)%128
    this.brick=[front,back].some(code=>code>>4===COVER.BRICK)
    this.paint=front%16
  }
  // Where a point lies on the wall, along it and up.
  at(p){return [(this.thinX?p.z:p.x)-this.from,p.y-this.y]}
  spot(u,v,out=0){
    const {p}=this.part,along=this.from+u
    return this.thinX?vec(p.x+out,this.y+v,along):vec(along,this.y+v,p.z+out)
  }
  // The stretch that this box covered has gone.
  clear({p,s}){
    const u=(this.thinX?p.z:p.x)-this.from,half=(this.thinX?s.z:s.x)/2
    this.sheet.clear(u-half,u+half)
  }
  box(u0,u1,v0,v1,thick,kind,color,param=finish(kind)){
    const w=u1-u0,h=v1-v0,{thinX}=this
    return {p:this.spot((u0+u1)/2,(v0+v1)/2),s:thinX?vec(thick,h,w):vec(w,h,thick),q:ID,color,mat:M.ROOM,shape:'box',param,piece:0}
  }
  // What still stands and hangs, exactly or in fewer boxes for collisions. The
  // lower half of a door head has nothing to rest on.
  pieces(even=0){
    const {part:a,sheet,head,thinX}=this,thick=thinX?a.s.x:a.s.z,list=[]
    for(const [u0,u1,v0,v1] of sheet.rects(even)){
      const hangs=v1>=sheet.height
      if(head&&!hangs)continue
      list.push(this.box(u0,u1,v0,v1,thick,ROOM.WALL,a.color,cutWall(a.param,thinX)))
    }
    return list
  }
  blocks(){return this.pieces(EVEN)}
  // Posts in the opening, and shards along its rim that break up the steps.
  // The same hole always looks the same.
  trim(rng){
    const {sheet,brick,thinX}=this,{step,height,low,high}=sheet,list=[]
    const thick=(thinX?this.part.s.x:this.part.s.z)
    if(!brick&&!this.head)for(let u=STUD/2;u<sheet.width;u+=STUD){
      const gap=sheet.gap(u),chance=rng(),up=.1+.5*rng()
      if(!gap||gap[1]-gap[0]<.12)continue
      const [a,b]=gap,open=b-a,bar=(v0,v1)=>list.push(this.box(u-.022,u+.022,v0,v1,thick*.6,ROOM.STEEL,0x9c9e9d))
      if(open<.75){bar(a,b);continue}
      if(a>0||chance<.5)bar(a,Math.min(b,a+up))
      if(b<height&&chance>.3)bar(Math.max(a,b-up*.8),b)
    }
    for(let i=0;i<low.length;i++){
      if(low[i]>=height)continue
      for(const [v,edge] of [[low[i],low[i]>0],[high[i],high[i]<height]]){
        const chance=rng(),size=.07+.13*rng(),turn=rng()*TAU
        if(!edge||chance>.42||list.length>26)continue
        const p=this.spot((i+.5)*step,v,(rng()-.5)*thick*.5),q=thinX?rot(turn,0,0):rot(0,0,turn),s=[size,size*(.5+.5*rng())]
        list.push({p,s:thinX?vec(thick*.8,s[0],s[1]):vec(s[0],s[1],thick*.8),q,
          color:brick?0x9a5644:0xd9d6cc,mat:M.ROOM,shape:'rock',param:finish(ROOM.RAW,1),piece:0})
      }
    }
    return list
  }
}

// The panels of a hung ceiling, one box of the size of a bay.
const PANEL=.6
export class TornCeiling{
  constructor(a){
    this.part=a
    this.x=a.p.x-a.s.x/2
    this.z=a.p.z-a.s.z/2
    this.sheet=new Sheet(a.s.x,a.s.z,PANEL,PANEL)
  }
  pieces(){
    const {part:a,sheet}=this
    return sheet.rects().map(([x0,x1,z0,z1])=>({...a,p:vec(this.x+(x0+x1)/2,a.p.y,this.z+(z0+z1)/2),s:vec(x1-x0,a.s.y,z1-z0)}))
  }
  // Panels at the rim that hang by one side.
  trim(rng){
    const {part:a,sheet}=this,{low,high,height,step}=sheet,list=[]
    for(let i=0;i<low.length;i++){
      if(low[i]>=height||rng()>.45)continue
      const near=low[i]>0,z=near?low[i]:high[i],tilt=(.5+.9*rng())*(near?1:-1)
      if(!near&&high[i]>=height)continue
      const reach=PANEL/2*Math.cos(tilt),fall=PANEL/2*Math.sin(Math.abs(tilt))
      list.push({...a,p:vec(this.x+(i+.5)*step,a.p.y-fall,this.z+z+(near?reach:-reach)),s:vec(step*.96,.016,PANEL*.96),q:rot(tilt)})
    }
    return list
  }
}
