import {vec,ID} from './common.js'

const delta=vec(),axes=ID.clone()
function contains(point,part){
  delta.subVectors(point,part.p).applyQuaternion(axes.copy(part.q||ID).invert())
  return Math.abs(delta.x)<=part.s.x*.5+.012&&Math.abs(delta.y)<=part.s.y*.5+.012&&
    Math.abs(delta.z)<=part.s.z*.5+.012
}

// The cable follows its attachment in body space. A stationary wall has
// no body, so remember the precise bay or roof fitting that was struck.
export function attachGrapple({p,obj,tile,row,part,roof}){
  const a={p:p.clone(),obj,tile,row,blocked:0}
  if(!obj)return a
  if(obj.kind==='ruin'&&obj.steps){
    // The base can drop several metres when a crater opens along one
    // side. The top of each tread sinks independently of that new fill.
    for(let i=obj.steps.length-1;i>=0;i--){
      const step=obj.steps[i]
      if(!contains(p,step))continue
      a.tread=step
      a.stepIndex=i
      a.belowTop=step.p.y+step.s.y*.5-p.y
      break
    }
  }else if(obj.p)a.local=p.clone().sub(obj.p).applyQuaternion(axes.copy(obj.q||ID).invert())
  a.physical=!!(obj.body||obj.collider)
  if(obj.kind==='falling')a.hulls=obj.hulls
  if(roof)a.roof=part
  if(tile?.parts?.includes(part)){
    a.parts=tile.parts
    a.member=part.cutFrom||part
  }
  return a
}

export function followGrapple(a){
  const {obj,tile,row}=a
  if(!obj)return true
  if(obj.kind==='ruin'&&obj.released||a.physical&&!obj.body&&!obj.collider)return false
  if(a.tread){
    const t=a.tread,steps=obj.steps
    if(steps[a.stepIndex]!==t||a.belowTop>t.s.y+.012)return false
    a.p.y=t.p.y+t.s.y*.5-a.belowTop
    // New material above the attachment buries it. An exposed shoulder
    // attached to the same tread must remain usable.
    if(steps[a.stepIndex+1]&&contains(a.p,steps[a.stepIndex+1]))return false
  }
  if(tile&&!tile.alive||row&&obj.rows?.[row.f]!==row)return false
  if(a.roof&&!obj.crown?.includes(a.roof))return false
  if(a.member&&a.parts!==tile.parts){
    // A round may have removed just the anchored patch of a column.
    if(!tile.parts.some(t=>(t===a.member||t.cutFrom===a.member)&&contains(a.p,t)))return false
    a.parts=tile.parts
  }
  if(a.hulls&&a.hulls!==obj.hulls){
    if(!obj.hulls?.some(h=>contains(a.local,h)))return false
    a.hulls=obj.hulls
  }
  if(a.local)a.p.copy(a.local).applyQuaternion(obj.q||ID).add(obj.p)
  return true
}
