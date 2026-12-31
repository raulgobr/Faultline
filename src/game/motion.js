import {vec,quat,clamp} from './common.js'
import {eachAfloat} from './fleet-motion.js'
import {eachThing} from './medic-gear.js'

// Farthest an object may travel in one step and still be the same motion.
// Beyond that it was moved to another place and must not sweep across town.
// The car renderer uses that same distance to bound a blended pose.
export const BLEND_REACH=3
// Squared metres. A jet or a missile flies four metres in a step.
const leap=BLEND_REACH**2, longFall=64
const fast=new Set(['falling','section','fighter','missile'])
const keep=(o,motion)=>motion.save(o)

// Rendering lags the solver by at most one fixed step. Store everything
// that moves: falling sections, debris, traffic and response units. A fresh
// section does not inherit the pose of its parent, and drawing never mutates
// coordinates used by physics or aim.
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
      h={p:vec(),q:quat(),display:null}
      this.history.set(o,h)
    }
    h.p.copy(o.p)
    h.q.copy(o.q)
    h.parts=o.parts
    h.count=o.parts?.length
    h.step=this.step
  }
  // Call right before the last step of a frame, when that frame or the next
  // one will blend. A 60 Hz display that keeps up never does and skips the
  // whole cost. Every picture that comes late pays it, so the thousands of
  // things that stand in the streets and cannot have moved are left out.
  beforeStep(arena){
    this.step++
    for(const o of arena.falling)this.save(o)
    for(const o of arena.objects||arena.rubble)if(!o.rooted)this.save(o)
    if(arena.response?.missiles)for(const o of arena.response.missiles)this.save(o)
    eachAfloat(arena,keep,this)
    eachThing(arena,keep,this)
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
    if(!h||h.step!==this.step||h.parts!==o.parts||h.count!==o.parts?.length)return o
    const moved=h.p.distanceToSquared(o.p)
    if(moved>(fast.has(o.kind)?longFall:leap)||!moved&&h.q.equals(o.q))return o
    // Keep the previous pose even out of sight, but only allocate a second
    // pose when something both moves and needs to be drawn between steps.
    if(!h.display){
      h.display=Object.create(o)
      h.display.p=vec()
      h.display.q=quat()
    }
    h.display.p.lerpVectors(h.p,o.p,view.alpha)
    h.display.q.copy(h.q).slerp(o.q,view.alpha)
    return h.display
  }
}
export function displayed(o,view){
  return view?.motion?view.motion.pose(o,view):o
}
