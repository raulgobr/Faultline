import {clamp,pick,rand,vec,TAU} from './common.js'
import {SMOKE} from './effects-kinds.js'
import {binSort,sortBuffer} from './effects-sprites.js'

// The columns over a forest fire. The clouds of effects-sprites.js are small,
// many and gone after ten seconds. These here are few and as large as houses.
// They rise for more than a minute, lean with the wind and flow together, so that
// the whole city sees where it burns. Every plume of the fire feeds one column.
const MOST=[80,190,340]     // clouds by detail
const LIFE=[78,125]         // seconds
const EVERY=.27             // seconds between two clouds of a large fire
const RISE=[10.5,2.9]       // m/s at the foot and up there
const COOLS=24              // seconds until it rises slowly
const DRAWN=.028            // share of the way to the middle of the column in a second, near the ground
const LEAN=1.6             // of the wind over the roofs, further up it blows harder
const SEEN=2600             // metres
const COVER=[3,6,10]        // screens full of smoke in one picture, nearest first
const NEAR=26               // metres in front of the eye where a large cloud gets thin
const TONES=[0x5b5047,0x6a5c50,0x4b423b,0x776a5d,0x574b42]
const PALE=[0x9a9184,0xa79f93,0x8d8578]
const delta=vec()

export class Columns{
  constructor(){
    this.list=[]
    this.spare=[]
    this.shown=[]
    this.next=0
  }
  // It leaves the ground anywhere along the front, over one square in flames, and
  // is drawn towards the middle of the column, where the air rises fastest.
  add({front,land,plumes},wind){
    let n=0,k=-1
    for(let tries=0;tries<4;tries++){
      n=Math.floor(Math.random()*front.count)
      if(front.power[n]>.3){k=front.k[n];break}
    }
    if(k<0)return
    const x=land.x(k),z=land.z(k),at=plumes.nearest(delta.set(x,0,z))
    if(!at)return
    const heavy=clamp(at.strength/40,.1,1),wood=front.high[n]>5,c=this.spare.pop()??{p:vec()}
    c.p.set(x+rand(-6,6),land.heights[k]+front.high[n]*rand(.5,1)+3,z+rand(-6,6))
    c.pull=at
    c.pullKey=at.key
    c.age=0
    c.life=rand(...LIFE)*(.5+.5*heavy)
    c.size=rand(15,25)*(.6+.8*heavy)*(wood?1:.75)
    c.grow=rand(1.6,2.9)*(.65+.55*heavy)
    c.rise=rand(.8,1.25)*(.62+.48*heavy)
    c.seed=Math.random()
    c.angle=rand(0,TAU)
    c.spin=rand(-1,1)*.5
    c.dense=rand(.6,.86)*(.42+.58*heavy)*(wood?1:.6)
    c.hot=clamp(front.high[n]/20,.1,1)
    c.color=pick(wood?TONES:PALE)
    c.sway=rand(-1,1)
    this.list.push(c)
  }
  move(c,dt,wind){
    c.age+=dt
    const cool=Math.exp(-c.age/COOLS),up=(RISE[1]+(RISE[0]-RISE[1])*cool)*c.rise
    const lean=LEAN*(1-.72*Math.exp(-c.age/9)),swirl=Math.sin(c.age*.13+c.seed*TAU)*1.1+c.sway*.8
    let vx=wind.x*lean+swirl*.5,vz=wind.z*lean+swirl*.7
    if(c.age<30&&c.pull.key===c.pullKey){
      const k=DRAWN*(1-c.age/30)
      vx+=(c.pull.p.x-c.p.x)*k
      vz+=(c.pull.p.z-c.p.z)*k
    }
    c.p.x+=vx*dt
    c.p.y+=up*dt
    c.p.z+=vz*dt
  }
  step(dt,fire,wind,quality){
    const {list}=this,most=MOST[quality]
    let n=0
    for(let i=0;i<list.length;i++){
      const c=list[i]
      this.move(c,dt,wind)
      if(c.age<c.life)list[n++]=c
      else this.spare.push(c)
    }
    list.length=n
    if(!fire.front.count||(this.next-=dt)>0)return
    this.next=EVERY/(.14+.86*Math.min(1,fire.front.count/80))*(quality===2?1:quality?1.7:3.8)
    if(list.length<most)this.add(fire,wind)
  }
  // Into the list of all soft things, the farthest first. `ahead` is the part of
  // a tick that has passed.
  draw(fx,view,camera,night){
    const {list,shown}=this,{forward,right,up,tanX,tanY}=camera,{eye}=view
    let count=0
    for(let i=0;i<list.length;i++){
      const c=list[i],t=c.age/c.life
      delta.subVectors(c.p,eye)
      const depth=delta.dot(forward)
      c.d=c.size*(.5+.5*(1-Math.exp(-c.age*.9)))+c.grow*c.age
      const bound=c.d*.62
      if(depth<-bound||Math.abs(delta.dot(right))>tanX*Math.max(0,depth)+bound*1.3||Math.abs(delta.dot(up))>tanY*Math.max(0,depth)+bound*1.3)continue
      const far=delta.length()
      if(far>SEEN)continue
      c.alpha=c.dense*Math.min(1,c.age*.6)*(1-t)**.8*Math.min(1,(1-t)*3.2)*(1-clamp((far-SEEN*.8)/(SEEN*.2),0,1))
      // Whoever stands inside sees only as far as in any thick smoke.
      if(far<bound+NEAR)c.alpha*=clamp((far-bound*.35)/(bound*.65+NEAR),.1,1)
      if(c.alpha<.015)continue
      c.far=far
      shown[count++]=c
    }
    if(!count)return
    const keys=sortBuffer(count)
    for(let i=0;i<count;i++)keys[i]=shown[i].far
    const sorted=binSort(count,0,SEEN)
    let left=COVER[fx.quality]
    for(let i=0;i<count;i++){
      const c=shown[sorted[i]]
      c.alpha*=clamp(left,0,1)
      left-=Math.min(1,(c.d/(2*tanY*Math.max(c.far,c.d*.5)))**2)*.6
    }
    const out=fx.writer(fx.alpha,'billboard',count)
    for(let i=count-1;i>=0;i--){
      const c=shown[sorted[i]]
      if(c.alpha<.015)continue
      const o=out.count++*16,b=out.array,t=c.age/c.life
      b[o]=c.p.x;b[o+1]=c.p.y;b[o+2]=c.p.z;b[o+3]=c.angle+c.spin*t
      b[o+4]=c.d;b[o+5]=c.d*.86;b[o+6]=c.d;b[o+7]=SMOKE
      // The flames light it from below, at night far up.
      b[o+8]=t*.75;b[o+9]=c.seed;b[o+10]=c.hot*(.2+.03*night)*Math.exp(-c.age/(4+2.5*night));b[o+11]=.55+.45*Math.min(1,c.age/18)
      b[o+12]=(c.color>>16&255)/255;b[o+13]=(c.color>>8&255)/255;b[o+14]=(c.color&255)/255;b[o+15]=Math.min(.96,c.alpha)
    }
  }
}
