import {Matrix4} from 'three'
import {ID,MAT as M,link,part,quat,rot,vec} from '../common.js'
import {Batch} from '../batches.js'

// Small words for the builders of the public halls: boxes to stand on, members of a
// structure (see steelwork.js) and the colours that the halls share.
export const WHITE=0xf1f0ea,STONE=0xcfc8ba,SANDSTONE=0xd6bb90,PALE=0xe2ddd1,COPPER=0xa3603f,BRONZE=0x6d5136,CHAMPAGNE=0xc4a67c,BRASS=0xb58d4a,TIMBER=0x9a673c,DARK=0x2b2f32,STEEL=0x8b9296
export const VELVET=0x8c1a26,GLASS=0xa9ccd2,WARM=0xffdba8,DAYLIGHT=0xfff3dc
const NEARBY=330                        // metres
export const SIDES=[-1,1]
// The squares are paved a little above the pavement, everything stands at this height.
export const FLOOR=.26

export const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
export const member=(id,mass,hp,parts,on=[],extra={})=>({id,mass,hp,parts,on,...extra})
export const trim=a=>Object.assign(a,{cosmetic:true})
export const lamp=(x,y,z,w,h,d,color=WARM,q=ID,shape='box')=>part(x,y,z,w,h,d,color,M.GLOW,q,shape)
export const rod=(a,b,w,color=STEEL,mat=M.METAL,shape='rod')=>link(vec(...a),vec(...b),w,color,mat,shape)

// The box under a piece of skin with the corners a, b on one edge and c, d on the
// other, both in the same direction.
const basis=new Matrix4()
export function slabHull(a,b,c,d,thick){
  const z=b.clone().add(d).sub(a).sub(c),x=c.clone().add(d).sub(a).sub(b),long=z.length()*.5,wide=x.length()*.5
  z.normalize()
  x.addScaledVector(z,-x.dot(z)).normalize()
  const y=z.clone().cross(x)
  if(y.y<0){x.negate();y.negate()}
  const p=a.clone().add(b).add(c).add(d).multiplyScalar(.25).addScaledVector(y,-thick*.5)
  return {p,s:vec(wide,thick,long),q:quat().setFromRotationMatrix(basis.makeBasis(x,y,z))}
}
// Parts and hulls of a thing around its own axis, moved to a place in the structure.
export function turned(m,p,q=ID){
  const move=a=>({...a,p:a.p.clone().applyQuaternion(q).add(p),q:q.clone().multiply(a.q??ID)})
  return {...m,parts:m.parts.map(move),...m.hulls&&{hulls:m.hulls.map(move)}}
}
// A flight of steps as one slope to walk on, from its head to its foot.
export function slopeHull(head,foot,wide,thick=.3){
  const d=foot.clone().sub(head),level=Math.hypot(d.x,d.z),yaw=Math.atan2(d.x,d.z),pitch=Math.atan2(-d.y,level),q=rot(pitch,yaw)
  const p=head.clone().lerp(foot,.5).add(vec(0,-thick*.5,0).applyQuaternion(q))
  return {p,s:vec(wide,thick,d.length()),q}
}
// Pieces of flat ground with a pattern that nobody can see from afar: paths, rails,
// mosaics. Each place is a sector of its own and costs nothing where nobody looks.
export function ground(kit,x,z,radius,parts){
  const batch=new Batch()
  batch.parts(parts)
  kit.sector({batch,center:vec(x,FLOOR,z),radius,reach:NEARBY,ground:true})
}
// Cloth, scenery and seats. The batten of wood inside tells timber-fire.js that it burns.
export const soft=m=>{
  const {p,q=ID}=m.hulls[0]
  return {...m,brittle:true,parts:[...m.parts,trim(part(p.x,p.y,p.z,.07,.07,.07,TIMBER,M.WOOD,q))]}
}
