import {UP,vec} from './common.js'
import {span} from './harbor.js'
import {sectionContact} from './section-contact.js'

const axes=[vec(1),UP,vec(0,0,1)]
const fixed=vec()

// Falling buildings are kinematic to Rapier and would normally pass
// through static members. Reuse the swept member solver, including cut
// deck openings, rather than a solid box across the complete channel.
export function bridgeContact(s,bridges){
  const {p,frame}=s
  if(p.y+frame.low.y>55)return null
  let cable,solid
  for(const b of bridges){
    const along=b.k===0?'z':'x',across=b.k===0?'x':'z'
    const middle=b.origin[along]+(b.k===3 ? .5 : -.5)*span
    if(Math.abs(p[across]-b.origin[across])>frame[across]+15||
       Math.abs(p[along]-middle)>frame[along]+span*.5+3)continue
    for(const u of b.units){
      if(!u.standing||!u.hulls.length)continue
      const r=u.radius+1
      if(Math.abs(p.x-u.p.x)>r+frame.x||Math.abs(p.z-u.p.z)>r+frame.z||
         Math.abs(p.y-u.p.y)>r+frame.y)continue
      const basis=axes.map(n=>n.clone().applyQuaternion(u.q))
      const hit=sectionContact(s,{p:u.p,q:u.q,s:u.s,hulls:u.role==='stay'?u.hulls.slice():u.hulls,
        frame:{low:vec(-r,-r,-r),high:vec(r,r,r),basis},axis:UP,spin:0,velocity:fixed})
      if(!hit)continue
      const candidate={at:hit.at,other:u,normal:hit.normal,closing:hit.closing,depth:hit.depth}
      if(u.role==='stay')cable=candidate
      else if(!solid||hit.depth>solid.depth)solid=candidate
    }
  }
  return solid||cable
}
