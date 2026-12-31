import {Mesh,block,rounded,sheet,steps} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import * as kit from './kit.mjs'
import {crate,fittings} from './terminal-fittings.mjs'

// Small words for the modellers of the terminal. A Model collects meshes by
// finish; everything is in metres in the frame of the thing it belongs to.
export {F,crate,steps}
// Round things get the number of sides that their size deserves: one file has to
// last for the whole airport.
const sides=(r,n)=>Math.min(n,r<.008?4:r<.012?5:r<.025?6:r<.05?8:r<.1?12:r<.25?18:r<.7?26:64)
const widest=profile=>Math.max(...profile.map(p=>p[0]))
const thrifty={
  tubeMesh:(path,r=.01,o={})=>kit.tubeMesh(path,r,{...o,n:sides(typeof r==='function'?r(.5):r,o.n??8)}),
  bar:(a,b,r=.01,n=8,caps=true)=>kit.bar(a,b,r,sides(r,n),caps),
  spin:(profile,n=16,o)=>kit.spin(profile,sides(widest(profile),n),o),
  turn:(profile,n=16,o)=>kit.turn(profile,sides(widest(profile),n),o),
  disc:(r,z0,z1,n=16,bevel)=>r<.04?kit.turn([[r,z0],[r,z1],[0,z1]],sides(r,n)):kit.disc(r,z0,z1,sides(r,n),bevel),
  dome:(r,height,n=16,rings=4,z=0)=>kit.dome(r,height,sides(r,n),r<.06?2:rings,z),
  curve:(points,n=6,closed=false)=>kit.curve(points,Math.min(n,3),closed)
}
export const k={...kit,rounded,pod,...fittings,...thrifty}
export const TAU=Math.PI*2,SIDES=[-1,1]
// A box between two corners with soft edges.
// Edges that nobody could see are left out.
export const slab=(x0,x1,y0,y1,z0,z1,bevel=.008)=>bevel<.005||Math.min(x1-x0,y1-y0,z1-z0)<.014?crate(x0,x1,y0,y1,z0,z1):
  block([(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],[x1-x0,y1-y0,z1-z0],bevel)
export const rod=(a,b,r,n=8,caps=true)=>k.bar(a,b,r,n,caps)
export const pipe=(path,r,n=8,bend=0)=>k.tubeMesh(bend?k.bend(path,bend,2):path,r,{n})
// A mesh whose normals look the way that `out` says, whatever its rows run along.
export function facing(mesh,out){
  let sum=0
  for(const v of mesh.v){
    const o=typeof out==='function'?out(v):out
    sum+=v[3]*o[0]+v[4]*o[1]+v[5]*o[2]
  }
  return sum<0?mesh.reversed():mesh
}
// A cushion around `at`: e near 0 is a box with soft corners, e = 1 an ellipsoid.
export function pod(at,size,e=.5,n=16,m=8){
  if(Math.max(...size)<.09){n=Math.min(n,8);m=Math.min(m,4)}
  const bent=x=>Math.sign(x)*Math.abs(x)**e,end=Math.PI/2-1e-5
  const f=(u,v)=>{
    const c=bent(Math.cos(v))
    return [at[0]+size[0]/2*c*bent(Math.cos(u)),at[1]+size[1]/2*bent(Math.sin(v)),at[2]+size[2]/2*c*bent(Math.sin(u))]
  }
  return facing(sheet(steps(0,Math.PI*2,n),steps(-end,end,m),f),v=>[v[0]-at[0],v[1]-at[1],v[2]-at[2]])
}
export class Model{
  constructor(){this.list=[]}
  put(finish,...meshes){
    for(const m of meshes)this.list.push([finish,m])
    return this
  }
  add(...lists){
    for(const l of lists)this.list.push(...(l.list??l))
    return this
  }
  slab(finish,...box){return this.put(finish,slab(...box))}
  crate(finish,...box){return this.put(finish,crate(...box))}
  rod(finish,a,b,r,n){return this.put(finish,rod(a,b,r,n))}
  // On both sides of the middle, along x or z.
  both(axis=0){return new Model().add(k.both(this.list,axis))}
  at(options){return new Model().add(k.place(this.list,options))}
  row(n,step,options={centre:true}){return new Model().add(k.row(this.list,n,step,options))}
  get parts(){return k.gather(this.list)}
}
export const model=()=>new Model()
// Bolts on a flat face: a list of places, all looking the same way.
export const bolts=(places,out=[0,0,1],r=.012,finish=F.STEEL)=>k.gather(places.flatMap(at=>k.bolt({at,out,r,n:6,finish,washer:r>.016})))

// ---- wheels of everything that rolls over the apron, axle along x ----
// One model serves all, scaled to its size. Tyre with grooves and a lettered shoulder, dished rim, nuts and a hub.
export function wheel(r,w,{rim=F.WHITE,nuts=6,n=28,tread=true}={}){
  const m=model(),s=w/2,in_=r*.58,edge=[[in_,-s*.8],[r*.72,-s],[r*.93,-s*.96],[r,-s*.72]]
  const groove=tread?[-.42,0,.42].flatMap(c=>[[r,(c-.06)*w],[r-.02,(c-.05)*w],[r-.02,(c+.05)*w],[r,(c+.06)*w]]):[]
  const profile=[...edge,...groove,...edge.map(([a,b])=>[a,-b]).reverse()]
  m.put(F.TYRE,k.spin(profile,n).turned(2,Math.PI/2))
  // Blocks on the shoulder give the outline its teeth.
  if(tread)for(let i=0;i<n;i++)for(const e of SIDES)m.put(F.TYRE,slab(e>0?s*.7:-s*.98,e>0?s*.98:-s*.7,r-.016,r+.004,-r*.07,r*.07,.003).turned(0,i/n*TAU))
  for(const e of SIDES){
    const face=[[in_,s*.8],[in_*.97,s*.86],[in_*.9,s*.8],[in_*.84,s*.45],[in_*.5,s*.38],[in_*.42,s*.62],[in_*.2,s*.66],[0,s*.66]]
    m.put(rim,k.turn(face,n).turned(1,e*Math.PI/2))
    for(let i=0;i<nuts;i++){
      const a=i/nuts*TAU
      m.add(k.bolt({at:[e*s*.4,Math.sin(a)*in_*.64,Math.cos(a)*in_*.64],out:[e,0,0],r:Math.max(.008,r*.032),n:6}))
    }
    m.put(F.DARK_STEEL,k.turn([[in_*.2,s*.6],[in_*.19,s*.78],[in_*.12,s*.84],[0,s*.84]],12).turned(1,e*Math.PI/2))
  }
  return new Model().add(m.parts)
}
// The axles between four wheels. The wheels themselves are parts of their own.
export function axles(x,z,r){
  const m=model()
  for(const e of SIDES){
    m.rod(F.DARK_STEEL,[-x,r,e*z],[x,r,e*z],r*.12,8)
    for(const s of SIDES)m.put(F.DARK_STEEL,slab(s*(x-.2)-.03,s*(x-.2)+.03,r*.6,r*1.7,e*z-r*.22,e*z+r*.22,.01))
  }
  return m
}
// Slanted stripes of warning paint on a flat plate that looks along +z.
export function stripes(w,h,n=6,a=F.YELLOW,b=F.BLACK){
  const m=model(),step=w/n,lean=h*.7
  m.put(a,k.plate(k.rect(w,h),{z0:0,z1:.004}))
  for(let i=0;i<n;i++){
    const x=-w/2+i*step,clip=v=>Math.min(w/2,Math.max(-w/2,v))
    m.put(b,k.plate([[clip(x),-h/2],[clip(x+step*.5),-h/2],[clip(x+step*.5+lean),h/2],[clip(x+lean),h/2]],{z0:.004,z1:.006}))
  }
  return m
}
export {sheet,Mesh}
