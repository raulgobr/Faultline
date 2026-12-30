import {UP,vec} from './common.js'
import {pointVelocity} from './section-contact.js'

// Clip each downward face to the actual rectangular tread. Testing the
// span's world bounding box would also hit heaps under missing corners.
function clip(points,k,edge,sign){
  if(!points.length)return points
  const kept=[]
  let a=points.at(-1),inside=sign*(a[k]-edge)>=0
  for(const b of points){
    const next=sign*(b[k]-edge)>=0
    if(next!==inside)kept.push(a.clone().lerp(b,(edge-a[k])/(b[k]-a[k])))
    if(next)kept.push(b)
    a=b
    inside=next
  }
  return kept
}

function contact(center,basis,h,step){
  const half=[h.x,h.y,h.z]
  let low=Infinity,n=0
  const at=vec()
  for(let i=0;i<3;i++){
    const axis=basis[i]
    if(Math.abs(axis.y)<1e-6)continue
    const start=center.clone().addScaledVector(axis,-Math.sign(axis.y)*half[i])
    const u=(i+1)%3,v=(i+2)%3
    const point=(x,y)=>start.clone().addScaledVector(basis[u],x*half[u]).addScaledVector(basis[v],y*half[v])
    let points=[point(-1,-1),point(1,-1),point(1,1),point(-1,1)]
    for(const k of ['x','z']){
      points=clip(points,k,step.p[k]-step.s[k]*.5,1)
      points=clip(points,k,step.p[k]+step.s[k]*.5,-1)
    }
    for(const p of points){
      if(p.y<low-.0001){low=p.y;n=0;at.set(0,0,0)}
      if(p.y<=low+.0001){at.add(p);n++}
    }
  }
  return n?at.divideScalar(n):null
}

export function pileContact(s,ruins){
  const {p,frame}=s
  let first
  const bottom=p.y+frame.low.y
  for(const r of ruins){
    if(r.released||bottom>r.p.y+r.s.y||p.y+frame.high.y<r.p.y)continue
    if(Math.abs(p.x-r.p.x)>frame.x+r.s.x*.5||Math.abs(p.z-r.p.z)>frame.z+r.s.z*.5)continue
    for(const hull of s.hulls){
      const center=p.clone().add(hull.offset)
      for(let i=r.steps.length-1;i>=0;i--){
        const step=r.steps[i],top=step.p.y+step.s.y*.5
        if(center.y-hull.y>top)break
        if(center.y+hull.y<top||Math.abs(center.x-step.p.x)>hull.x+step.s.x*.5||
           Math.abs(center.z-step.p.z)>hull.z+step.s.z*.5)continue
        const at=contact(center,frame.basis,hull.half,step)
        if(!at||at.y>top)continue
        const closing=-pointVelocity(s,at).y
        if(closing<=.01)continue
        const correction=top-at.y
        // A sweep across a terrace's vertical side is not a landing on
        // its crest. Allow at most this descent plus one newly grown step.
        if(correction>closing*(s.motionStep??0)+step.s.y+.015)continue
        // Of several patches crossed this tick, the earliest contact
        // happened furthest back along the local path of descent.
        const elapsed=correction/closing
        if(first&&elapsed<=first.elapsed)continue
        at.y=top
        first={at,normal:UP,other:r,closing,correction,elapsed}
      }
    }
  }
  return first
}
