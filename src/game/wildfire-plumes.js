import {vec} from './common.js'
import {CELL} from './terrain.js'
import {FUELS} from './wildfire-land.js'

// The fire as others see it: up to a few dozen squares in flames that lie close
// together are one plume with a middle, a strength and a height of flames. The
// smoke, the light, the sound, the crews and the animals follow these few.
const TILE=130              // metres
export const PLUMES=12
const SETTLE=.35            // share of the way that a plume moves in one look
const FADE=6                // seconds in which it dies down

export class Plumes{
  constructor(fire){
    this.fire=fire
    this.list=[]            // the strongest first
    this.bins=new Map()
    this.spare=[]
  }
  gather(seconds){
    const {fire,bins,list}=this,{front,land}=fire
    for(const b of bins.values())b.power=b.x=b.z=b.y=b.high=b.count=b.crowns=0
    for(let n=0;n<front.count;n++){
      const k=front.k[n],x=land.x(k),z=land.z(k),key=Math.floor(x/TILE)*512+Math.floor(z/TILE)
      let b=bins.get(key)
      if(!b){
        b=this.spare.pop()??{p:vec()}
        Object.assign(b,{key,seen:0,strength:0,power:0,x:0,y:0,z:0,high:0,count:0,crowns:0,tall:0,wide:0,smoke:0,called:0,fresh:true})
        bins.set(key,b)
      }
      const w=front.power[n]*FUELS[land.kind(k)].smoke*(front.crown[n]?1.7:1)+.02
      b.power+=w;b.x+=x*w;b.z+=z*w;b.y+=land.heights[k]*w
      b.high=Math.max(b.high,front.high[n]*front.power[n])
      b.count++
      b.crowns+=front.crown[n]
    }
    list.length=0
    for(const [key,b] of bins){
      if(b.power>0){
        const {p}=b,x=b.x/b.power,y=b.y/b.power,z=b.z/b.power
        if(b.fresh)p.set(x,y,z)
        else p.set(p.x+(x-p.x)*SETTLE,p.y+(y-p.y)*SETTLE,p.z+(z-p.z)*SETTLE)
        b.fresh=false
        b.strength+=(b.power-b.strength)*Math.min(1,seconds*.8)
        b.tall+=(b.high-b.tall)*Math.min(1,seconds)
        b.wide=Math.min(TILE*.5,Math.sqrt(b.count)*CELL*.6)
      }else{
        b.strength-=b.strength*seconds/FADE+.02
        b.tall*=.8
      }
      if(b.strength<=0){bins.delete(key);this.spare.push(b)}
      else list.push(b)
    }
    list.sort((a,b)=>b.strength-a.strength)
    if(list.length>PLUMES)list.length=PLUMES
  }
  nearest(p,most=Infinity){
    let best=null,least=most*most
    for(const b of this.list){
      const d=(b.p.x-p.x)**2+(b.p.z-p.z)**2
      if(d<least){least=d;best=b}
    }
    return best
  }
}
