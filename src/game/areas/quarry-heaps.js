import {vec,quat,clamp,UP} from '../common.js'
import {PILES} from './quarry-plan.js'
import {gravel} from './quarry-plant.js'

// The cones of gravel under the screens. An explosion at the foot of one takes away what
// holds the rest: it slides out to that side, lower and wider than before, and lies still
// again. Nothing breaks it otherwise, it is only stones.
const LOWEST=.42                 // share of its height that is left in the end
const TAKES=.3                   // share of the height that a blast as wide as the heap takes
const SLIDE=1.5                  // seconds
const FOOT=.5                    // share of the height up to which a blast is at the foot
const STILL=quat(),mix=(a,b,k)=>a+(b-a)*k

export class Heaps{
  constructor(arena,structure){
    this.arena=arena
    this.list=(structure?.members??[]).map((m,i)=>({m,i,x:PILES[i].x,z:PILES[i].z,r:PILES[i].r,tall:1,wide:1,from:null,at:0,model:null,p:vec()}))
  }
  // An explosion of `size` metres at p. Returns how many heaps gave way.
  event(p,size){
    let n=0
    for(const h of this.list){
      const dx=p.x-h.x,dz=p.z-h.z,away=Math.hypot(dx,dz),wide=h.r*h.wide
      if(h.from||h.tall<=LOWEST+.02||away>wide+size*.35||p.y>h.r*.69*h.tall*FOOT+1)continue
      const tall=Math.max(LOWEST,h.tall-TAKES*clamp(size/h.r,.5,1.6)),aside=away>.5?(h.tall-tall)*h.r*.8/away:0
      h.from={x:h.x,z:h.z,tall:h.tall,wide:h.wide}
      h.to={x:h.x+dx*aside,z:h.z+dz*aside,tall,wide:Math.min(1.4,1/Math.sqrt(tall))}
      h.at=this.arena.time
      n++
      if(h.m.standing)this.arena.structures.dismount(h.m)
      if(!this.arena.unpaid)this.arena.award(p,40)
      this.arena.emit('quarrySettled',vec(h.x+dx*.6,1,h.z+dz*.6),h.r*.8,UP,h)
    }
    return n
  }
  step(eye){
    for(let i=0;i<this.list.length;i++){
      const h=this.list[i]
      if(!h.from)continue
      const t=clamp((this.arena.time-h.at)/SLIDE,0,1),k=1-(1-t)**2.4
      for(const key of ['x','z','tall','wide'])h[key]=mix(h.from[key],h.to[key],k)
      // It becomes solid again once nobody stands in it.
      if(t<1||eye&&Math.hypot(eye.x-h.x,eye.z-h.z)<h.r*h.wide+1&&eye.y<h.r*.8*h.tall+2)continue
      const s=this.arena.structures.add({name:'Gravel heap',category:'structure',area:'quarry',role:'heap',x:h.x,y:0,z:h.z,yaw:0,members:[gravel(h.i,vec(),h.tall,h.wide)]})
      h.m=s.members[0]
      h.from=h.model=h.shown=null
    }
  }
  draw({moving}){
    for(let i=0;i<this.list.length;i++){
      const h=this.list[i]
      if(!h.from)continue
      h.model??=gravel(h.i,vec(),1,1).parts.map(a=>({a,p:a.p.clone(),s:a.s.clone()}))
      for(const {a,p,s} of h.model){
        a.p.set(p.x*h.wide,p.y*h.tall,p.z*h.wide)
        a.s.set(s.x*h.wide,s.y*h.tall,s.z*h.wide)
      }
      h.shown??=h.model.map(({a})=>a)
      moving.parts(h.shown,h.p.set(h.x,0,h.z),STILL,0)
    }
  }
}
