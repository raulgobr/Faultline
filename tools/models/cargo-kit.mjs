import {TAU,face as wound} from './airport-kit.mjs'
import {Mesh,cross,unit,vertex} from '../../src/game/automotive-mesh.js'

// The words of the airport's modellers, with a face that turns itself towards its normal.
export * from './airport-kit.mjs'
const less=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export function face(points,n){
  if(!n)return wound(points)
  const c=cross(less(points[1],points[0]),less(points[2],points[0])),d=c[0]*n[0]+c[1]*n[1]+c[2]*n[2]
  return wound(d<0?[...points].reverse():points,n)
}
// A body along rings of [middle, half its width, half its height], for animals.
export function limb(rings,n=12){
  const mesh=new Mesh()
  let last=null
  rings.forEach(([p,w,h],i)=>{
    const a=rings[Math.max(0,i-1)][0],b=rings[Math.min(rings.length-1,i+1)][0],along=unit(...less(b,a))
    const over=cross(along,[1,0,0])
    const ring=Array.from({length:n+1},(_,k)=>{
      const c=Math.cos(TAU*k/n),s=Math.sin(TAU*k/n),d=unit(c/w,over[1]*s/h,over[2]*s/h)
      return vertex([p[0]+c*w,p[1]+over[1]*s*h,p[2]+over[2]*s*h],d,k/n,i/rings.length)
    })
    if(last)for(let k=0;k<n;k++)mesh.quad(last[k],last[k+1],ring[k+1],ring[k])
    last=ring
  })
  return mesh
}
