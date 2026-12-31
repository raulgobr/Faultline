import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,merge,unit,cross,vertex,steps,mix} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'
import {spot} from './heli-hull.mjs'

// Solid shapes for the helicopter and the heap in which its pieces are sorted
// by part and finish.
export const TAU=Math.PI*2,SIDES=[-1,1]
export class Bench{
  constructor(){this.heaps=new Map()}
  add(part,finish,...meshes){
    if(!this.heaps.has(part))this.heaps.set(part,new Map())
    const heap=this.heaps.get(part)
    if(!heap.has(finish))heap.set(finish,new Mesh())
    heap.get(finish).add(...meshes)
    return this
  }
  // The same on both sides of the ship.
  both(part,finish,...meshes){
    for(const m of meshes)this.add(part,finish,m,m.mirrored())
    return this
  }
  put(part,pieces){
    for(const [finish,mesh] of pieces)this.add(part,finish,mesh)
    return this
  }
  pair(part,pieces){return this.put(part,pieces).put(part,kit.mirror(pieces))}
  parts(part){return [...this.heaps.get(part)??[]]}
}
export const painted=(pieces,finish=F.TINT)=>pieces.map(([f,m])=>[f===F.STEEL||f===F.GALVANISED?finish:f,m])

// A surface through rings of points. Normals come from the neighbours, so the
// rings may have any form. Repeat a ring to fold an edge there. They point away
// from the middle of their ring, or with `towards` to that side.
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const near=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2])<1e-7
export function loft(rings,{closed=true,caps=false,inward=false,towards=null}={}){
  const n=rings[0].length,m=rings.length,mesh=new Mesh()
  const middle=rings.map(r=>r.reduce((s,p)=>[s[0]+p[0]/n,s[1]+p[1]/n,s[2]+p[2]/n],[0,0,0]))
  const step=(i,d)=>{const k=i+d;return k<0||k>=m||near(rings[k][0],rings[i][0])&&near(rings[k][n>>1],rings[i][n>>1])?i:k}
  const grid=rings.map((r,i)=>r.map((p,j)=>{
    const a=r[closed?(j+n-1)%n:Math.max(0,j-1)],b=r[closed?(j+1)%n:Math.min(n-1,j+1)]
    let c=cross(minus(b,a),minus(rings[step(i,1)][j],rings[step(i,-1)][j]))
    const from=towards??minus(p,middle[i])
    if(dot(c,from)<0!==inward)c=c.map(x=>-x)
    if(Math.hypot(...c)<1e-12)c=inward?from.map(x=>-x):from
    return vertex(p,unit(...c),j/n,i/(m-1))
  }))
  for(let i=0;i<m-1;i++){
    if(step(i,1)===i&&i+1<m)continue
    for(let j=0;j<(closed?n:n-1);j++){
      const k=(j+1)%n
      mesh.quad(grid[i][j],grid[i+1][j],grid[i+1][k],grid[i][k])
    }
  }
  if(caps)for(const e of [0,m-1]){
    const other=middle[e?m-2:1],out=unit(...minus(middle[e],other)),c=vertex(middle[e],out)
    const flat=rings[e].map(p=>vertex(p,out))
    for(let j=0;j<n;j++)mesh.tri(c,flat[j],flat[(j+1)%n])
  }
  return mesh
}
// Rings of a rounded box around [x,y] at z.
export const ringOf=(x,y,z,w,h,e=.55,n=20)=>Array.from({length:n},(_,i)=>{
  const a=TAU*(i+.5)/n,p=(v)=>Math.sign(v)*Math.abs(v)**e
  return [x+w*p(Math.cos(a)),y+h*p(Math.sin(a)),z]
})
// An aerofoil between rows {le,te,t}: front and rear edge and thickness in metres,
// `out` is the direction of the thickness.
export function foil(rows,out,{n=9,caps=true}={}){
  const half=steps(0,1,n).map(k=>(1-Math.cos(k*Math.PI))/2)
  const thick=x=>2.5*1.02*(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x**3-.1036*x**4)*2
  const outline=[...half.map(x=>[x,1]),...half.slice(1,-1).reverse().map(x=>[x,-1])]
  return loft(rows.map(({le,te,t})=>outline.map(([x,s])=>[0,1,2].map(k=>mix(le[k],te[k],x)+out[k]*s*thick(x)*t*.5))),{caps})
}
// Turns a mesh that stands on the Y axis so that it runs from a towards b.
export function aim(mesh,a,b){
  const y=unit(...minus(b,a)),x=unit(...cross(Math.abs(y[1])>.98?[1,0,0]:[0,1,0],y)),z=cross(x,y)
  const turn=v=>[0,1,2].map(k=>x[k]*v[0]+y[k]*v[1]+z[k]*v[2])
  return mesh.map(v=>{
    const p=turn([v[0],v[1],v[2]]),q=turn([v[3],v[4],v[5]])
    for(let k=0;k<3;k++){v[k]=p[k]+a[k];v[3+k]=q[k]}
  })
}
export const distance=(a,b)=>Math.hypot(...minus(b,a))
// A turned shape along a line: profile in [radius, metres from a].
// Thin things get few sides: nobody counts them on a bolt. Fewer still in the
// version for the street, which heli.mjs builds with `grain.fine` off.
export const grain={fine:true}
const sides=(r,n)=>grain.fine?Math.min(n,Math.ceil(4+r*80)):Math.min(n,r<.07?4:6)
export const turned=(a,b,profile,n=14)=>aim(kit.spin(profile,sides(Math.max(...profile.map(p=>p[0])),n)),a,b)
export const rod=(a,b,r,n=8)=>{const l=distance(a,b);return turned(a,b,[[0,0],[r,0],[r,l],[0,l]],n)}
// Small fittings of few faces, in the frame of kit.place: x across, y up, z out.
export const hinge=(w,h)=>[[F.TINT,merge(cube([-w*.27,0,.003],[w*.44,h,.006]),cube([w*.27,0,.003],[w*.44,h,.006]))],
  [F.STEEL,wire([0,-h*.55,.007],[0,h*.55,.007],.006,5)]]
export const clasp=(w=.036,h=.016)=>[[F.GAP,tile(0,0,.0015,w*.7,h*.85)],[F.STEEL,merge(cube([0,0,.006],[w,h*.8,.007]),cube([w*.36,0,.009],[h*.7,h*.7,.007]))]]
export const handle=(w,r=.012,stand=.055)=>[[F.BLACK,merge(kit.tubeMesh([[-w/2,0,0],[-w/2,0,stand*.75],[-w*.44,0,stand],[w*.44,0,stand],[w/2,0,stand*.75],[w/2,0,0]],()=>r,{n:6}),
  cube([-w/2,0,.003],[r*3.4,r*3.4,.006]),cube([w/2,0,.003],[r*3.4,r*3.4,.006]))]]
// A toggle latch of a few faces: plate, lever, hook.
export const bolt=({r,h=r*.7,at,out})=>kit.place([[F.STEEL,kit.turn([[r*1.35,0],[r*1.35,h*.3],[r,h*.3],[r,h],[0,h]],6)]],{at,out})
export const latch=(w,h)=>[[F.STEEL,merge(cube([0,0,.002],[w,h,.004]),cube([0,-h*.1,.009],[w*.55,h*.55,.01]),cube([0,h*.36,.008],[w*.4,h*.16,.012]))]]
export const tube=(points,r,n=6,smooth=0)=>kit.tubeMesh(smooth?kit.curve(points,Math.min(smooth,3)):points,r,{n:r<.015?Math.min(n,4):Math.min(n,6)})
// Six plain faces, for whatever is too small to show a rounded edge.
export function cube([x,y,z],[w,h,d]){
  const mesh=new Mesh(),half=[w/2,h/2,d/2],c=[x,y,z]
  for(let k=0;k<3;k++)for(const s of SIDES){
    const i=(k+1)%3,j=(k+2)%3,n=[0,0,0]
    n[k]=s
    const at=(p,q)=>{const v=c.slice();v[k]+=s*half[k];v[i]+=p*half[i];v[j]+=q*half[j];return vertex(v,n)}
    mesh.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1))
  }
  return mesh
}
// One flat face towards z.
export function tile(x,y,z,w,h=w){
  const mesh=new Mesh(),at=(p,q)=>vertex([x+p*w,y+q*h,z],[0,0,1])
  mesh.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1))
  return mesh
}
// A straight wire of four sides without ends.
export const wire=(a,b,r,n=4)=>aim(new Mesh().add(kit.spin([[r,0],[r,distance(a,b)]],n)),a,b)
export const slab=(at,size,bevel=.006,turn=null)=>{
  let m=bevel<.0105||!grain.fine?cube([0,0,0],size):kit.box(...size,[0,0,0],bevel)
  if(turn)turn.forEach((a,k)=>{if(a)m=m.turned(k,a)})
  return m.moved(...at)
}
// A small piece on the skin of the ship, upright and facing outwards.
export const fixed=(pieces,z,a,o={})=>{
  const v=spot([z,a],o.lift??0)
  return kit.place(pieces,{at:[v[0],v[1],v[2]],out:[v[3],v[4],v[5]],up:o.up??[0,1,0],yaw:o.yaw??0,roll:o.roll??0})
}
// Repeatable luck for wear and dirt.
export function luck(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
