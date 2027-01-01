import {vec,part,link,ID,MAT as M,clamp} from '../common.js'

// The harvest in the bins. A wall that is shot through leaks: the grain runs out in an
// arc and a heap grows below it. A ring that is torn lets go of everything at once.
// Members with `grain` in their definition know how wide and how high their silo is.
export const LOOK=.4,MOST=8           // seconds between two looks, streams at a time
const LEAK=.72                        // share of its strength at which a wall lets grain through
const CORN=0xbd9a55,POUR=16,GUSH=5    // seconds that a leak runs, and that a torn ring does
const spot=vec(),off=vec()

export class Grain{
  constructor(arena,list){
    this.arena=arena
    this.streams=[]
    this.heaps=[]
    this.look=0
    this.holds=[]                     // walls with grain behind them
    this.of=new Map()
    for(const s of list)for(const def of s.def.members)if(def.grain){
      const m=s.ids.get(def.id),silo=s.name+def.id.replace(/\d$/,'')
      if(!m)continue
      const g={m,s,silo,...def.grain,leaks:false}
      this.of.set(m,g)
      this.holds.push(g)
    }
  }
  step(dt){
    const now=this.arena.time
    for(let i=this.streams.length;i--;){
      const g=this.streams[i]
      g.left-=dt
      const t=clamp(1-g.left/g.total,0,1)
      // A heap grows fast at first: its volume goes with the third power of its height.
      g.r=g.R*Math.cbrt(t)
      g.h=g.r*.56
      g.power=clamp(g.left/1.5,0,1)*clamp((g.total-g.left)*2,0,1)
      if(g.left<=0){this.streams.splice(i,1);g.power=0}
    }
    if(now<this.look)return
    this.look=now+LOOK
    for(let i=0;i<this.holds.length;i++){
      const g=this.holds[i]
      if(!g.leaks&&g.m.standing&&g.m.hp<g.m.maxHp*LEAK)this.leak(g)
    }
  }
  // Out of the last hole that was shot into the wall.
  leak(g){
    g.leaks=true
    const {m,s}=g,mark=m.marks?.at(-1)
    if(!mark)return
    const p=mark.p.clone().applyQuaternion(s.q).add(s.p),out=off.set(p.x-m.p.x,0,p.z-m.p.z).normalize().clone()
    this.pour(p,out,1.3+p.y*.16,POUR,clamp(1.1+p.y*.13,1.4,2.9),.34)
  }
  // The wall itself has gone: what stood behind it lies around its foot.
  broke(m,p,dir){
    const g=this.of.get(m)
    if(!g||g.gone)return
    for(const o of this.holds)if(o.silo===g.silo&&o.s===g.s)o.gone=o.leaks=true
    off.set(dir?.x??0,0,dir?.z??0)
    if(off.lengthSq()<.01)off.set(p.x-m.p.x,0,p.z-m.p.z)
    if(off.lengthSq()<.01)off.set(1,0,0)
    off.normalize()
    const from=spot.copy(m.p).addScaledVector(off,g.d*.45).setY(Math.max(m.p.y,1.4))
    this.pour(from.clone(),off.clone(),g.d*.28,GUSH+g.h*.12,clamp(g.d*.42+g.h*.11,3,6.4),1.15)
  }
  pour(p,out,reach,seconds,R,wide){
    if(this.streams.length>=MOST)return
    const foot=p.clone().addScaledVector(out,reach),{arena}=this
    foot.y=arena.streetHeight?.(foot)??.25
    const g={p,out,foot,total:seconds,left:seconds,r:.1,h:.05,R,wide,power:0,seed:arena.random(),
      parts:[part(foot.x,foot.y,foot.z,.1,.1,.1,CORN,M.PLAIN,ID.clone(),'farmHeap'),...[0,1,2].map(()=>part(p.x,p.y,p.z,.1,.1,.1,CORN,M.PLAIN,ID.clone(),'farmPour'))]}
    this.streams.push(g)
    this.heaps.push(g)
    if(this.heaps.length>14)this.heaps.shift()
    arena.emit('grainPour',p.clone(),wide*4,out)
    arena.emit('dust',foot.clone(),2+wide*2,out)
  }
  draw(scene,now){
    const {eye,moving}=scene
    for(let i=0;i<this.heaps.length;i++){
      const g=this.heaps[i],[heap,...jet]=g.parts,x=g.foot.x-eye.x,y=g.foot.y-eye.y,z=g.foot.z-eye.z,d=x*x+y*y+z*z
      if(d>420*420||d>400&&!scene.visible(x,y,z,g.R+3))continue
      heap.s.set(g.r*2,g.h,g.r*2)
      heap.p.set(g.foot.x,g.foot.y+g.h*.5-.03,g.foot.z)
      if(g.power>.02)this.arc(g,jet,now)
      ;(scene.closeTo(d,g.r)?moving.close:moving).parts(g.parts,null,ID,0,0,g.power>.02?4:1)
    }
  }
  // Three pieces of a parabola from the hole to the tip of the heap.
  arc(g,jet,now){
    let from=null
    const drop=Math.max(.2,g.p.y-g.foot.y-g.h*.8)
    for(let k=0;k<=3;k++){
      const t=k/3,to=ends[k].copy(g.p).lerp(g.foot,t).setY(g.p.y-drop*t*t)
      if(k){
        const l=link(from,to,1,CORN,M.PLAIN,'farmPour'),a=jet[k-1],w=g.wide*g.power*(1+t*.35)*(1+.09*Math.sin(now*31+k*2+g.seed*9))
        a.p.copy(l.p);a.q.copy(l.q);a.s.set(w,l.s.y*1.04,w)
      }
      from=to
    }
  }
}
const ends=[vec(),vec(),vec(),vec()]
