import {Mesh} from '../../src/game/automotive-mesh.js'
import {Rays} from './occlusion.mjs'

// Drops the triangles that nobody can ever see: ends of rods inside a body,
// undersides of plates, the skin below a cowling. A triangle stays when from
// one of four places on it a single way leads out into the open.
const AWAY=.5,LIFT=.0006
const ways=[[0,0,1]]
for(const [up,n,turn] of [[.8,5,0],[.45,6,.4],[.14,6,.9]])for(let i=0;i<n;i++){
  const a=turn+Math.PI*2*i/n,r=Math.sqrt(1-up*up)
  ways.push([r*Math.cos(a),r*Math.sin(a),up])
}
const spots=[[1/3,1/3,1/3],[.8,.1,.1],[.1,.8,.1],[.1,.1,.8]]
function seen(rays,a,b,c){
  const e=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],f=[c[0]-a[0],c[1]-a[1],c[2]-a[2]]
  const n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],l=Math.hypot(...n)
  if(l<1e-12)return false
  const [x,y,z]=n.map(k=>k/l),h=Math.hypot(...e),[ux,uy,uz]=e.map(k=>k/h),vx=y*uz-z*uy,vy=z*ux-x*uz,vz=x*uy-y*ux
  return spots.some(([p,q,r])=>{
    const at=k=>a[k]*p+b[k]*q+c[k]*r+n[k]/l*LIFT,[sx,sy,sz]=[at(0),at(1),at(2)]
    return ways.some(([i,j,k])=>rays.first(sx,sy,sz,ux*i+vx*j+x*k,uy*i+vy*j+y*k,uz*i+vz*j+z*k,AWAY)>=AWAY)
  })
}
// What hides others: a list of meshes.
export function screenOf(meshes){
  const solid=new Float64Array(meshes.reduce((n,m)=>n+m.v.length*3,0))
  let at=0
  for(const m of meshes)for(const v of m.v){solid[at++]=v[0];solid[at++]=v[1];solid[at++]=v[2]}
  return new Rays(solid)
}
export const onlySeen=(parts,screen)=>parts.map(([finish,mesh])=>{
  const kept=new Mesh(),{v}=mesh
  for(let i=0;i<v.length;i+=3)if(seen(screen,v[i],v[i+1],v[i+2]))kept.v.push(v[i],v[i+1],v[i+2])
  return [finish,kept]
})
