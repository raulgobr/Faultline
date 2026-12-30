import {vec,quat,clamp} from './common.js'

// Rendering lags the solver by at most one fixed step. Store only objects
// that can break mid-flight. A fresh section does not inherit the pose of
// the parent and drawing never mutates coordinates used by physics or aim.
export class CollapseMotion{
  constructor(){this.discard()}
  discard(){
    this.history=new WeakMap()
    this.step=0
    this.reset=true
  }
  save(o){
    let h=this.history.get(o)
    if(!h){
      h={p:vec(),q:quat(),display:Object.create(o)}
      h.display.p=vec()
      h.display.q=quat()
      this.history.set(o,h)
    }
    h.p.copy(o.p)
    h.q.copy(o.q)
    h.parts=o.parts
    h.count=o.parts.length
    h.step=this.step
  }
  beforeStep(arena){
    this.step++
    for(const o of arena.falling)this.save(o)
    for(const o of arena.rubble)if(o.kind==='section')this.save(o)
  }
  frame(view,alpha){
    view.alpha=clamp(alpha,0,1)
    view.resetMotion=this.reset
    view.motion=this
    this.reset=false
  }
  pose(o,view){
    if(view.resetMotion||view.alpha==null||view.alpha>=1)return o
    const h=this.history.get(o)
    if(!h||h.step!==this.step||h.parts!==o.parts||h.count!==o.parts.length||h.p.distanceToSquared(o.p)>64)return o
    h.display.p.lerpVectors(h.p,o.p,view.alpha)
    h.display.q.copy(h.q).slerp(o.q,view.alpha)
    return h.display
  }
}
export function displayed(o,view){
  return view?.motion&&(o.kind==='section'||o.kind==='falling')?view.motion.pose(o,view):o
}
