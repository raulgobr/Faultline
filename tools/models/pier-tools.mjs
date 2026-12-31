import {Mesh,block,pod,sheet,steps} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import * as kit from './kit.mjs'

// What the models of the pier have in common: painted boards, striped cloth,
// bulbs in brass sockets, toys. Lists of [finish, mesh] in metres, y up.
export {F,kit}
export const TAU=Math.PI*2

// One box with soft edges, turned about its own middle.
export const bx=(f,w,h,d,x=0,y=0,z=0,{bevel=Math.min(w,h,d)*.12,...turn}={})=>
  Object.keys(turn).length?kit.place([[f,block([0,0,0],[w,h,d],bevel)]],{at:[x,y,z],...turn}):[[f,block([x,y,z],[w,h,d],bevel)]]
export const rod=(f,a,b,r=.01,n=6)=>[[f,kit.bar(a,b,r,n)]]
export const pipe=(f,path,r=.01,n=6,o={})=>[[f,kit.tubeMesh(path,r,{n,...o})]]
// Turned about Y: [radius, height] pairs.
export const spin=(f,profile,n=16,at=[0,0,0],o)=>[[f,kit.spin(profile,n,o).moved(...at)]]
export const ball=(f,r,[x,y,z],n=8,m=6)=>[[f,pod([x,y,z],[r*2,r*2,r*2],1,n,m)]]
export const egg=(f,w,h,d,[x,y,z],e=1,n=10,m=7)=>[[f,pod([x,y,z],[w,h,d],e,n,m)]]
export const at=(parts,x,y,z,turn={})=>kit.place(parts,{at:[x,y,z],...turn})
export const each=(n,make)=>Array.from({length:n},(_,i)=>make(i)).flat()
export const both=parts=>kit.both(parts)

// A bulb with its socket, looking along `out`. Always lit.
// There are hundreds of them, so each has to do with sixty triangles.
export const bulb=(r,at,out=[0,0,1],n=5)=>kit.place([[F.LAMP,pod([0,0,r*1.3],[r*2,r*2,r*2.1],1,n,4)],
  [F.BRASS,kit.turn([[r*.95,0],[r*.95,r*.25],[r*.6,r*.6]],n)]],{at,out})
export const bulbs=(n,r,place,out)=>each(n,i=>bulb(r,place(i),typeof out==='function'?out(i):out))

// A hexagonal head, and a plain box of twelve triangles: there are thousands of both.
export const nut=({r=.01,at=[0,0,0],out=[0,0,1]}={})=>kit.place([[F.STEEL,kit.plate(kit.circle(r,6),{z1:r*.7})]],{at,out})
export const slab=(f,w,h,d,x=0,y=0,z=0,turn)=>{
  const p=[[f,kit.plate(kit.rect(w,h),{z0:-d/2,z1:d/2,back:true})]]
  return kit.place(p,{at:[x,y,z],...turn})
}
// Where a line of [a,b] pairs is at t, 0 to 1. Holds still beyond its ends.
export function course(points,t){
  const at=Math.max(0,Math.min(1,t))*(points.length-1),k=Math.min(points.length-2,Math.floor(at))
  return points[k].map((v,i)=>v+(points[k+1][i]-v)*(at-k))
}

// Upright boards along x from -w/2 to w/2, foot at y=0, both faces seen. `color(i)`
// gives the finish of a board; nails hold them at top and bottom.
export function boards(w,h,{pitch=.14,t=.024,color=()=>F.WOOD_TINT,nails=true,gap=.004}={}){
  const n=Math.max(1,Math.round(w/pitch)),s=w/n
  return each(n,i=>{
    const x=(i+.5)*s-w/2,lift=((i*7)%5-2)*.0016
    return [[color(i,n),block([x,h/2,lift],[s-gap,h-.004,t],.005)],
      ...nails?[.09,h-.09].map(y=>[F.DARK_STEEL,flat(x,y,lift+t/2+.0006,.01,.01)]):[]]
  })
}
// Striped cloth between two edges. f(u,v) gives the place, u over all stripes from 0
// to 1, v from the top to the hem. The underside is the same cloth.
export function cloth(n,colors,f,{across=3,down=6,flip=false,thick=.004}={}){
  return each(n,i=>{
    const top=sheet(steps(i/n,(i+1)/n,across),steps(0,1,down),f,{flip,uv:(u,v)=>[u*n,v]})
    return [[colors[i%colors.length],top],[colors[i%colors.length],top.reversed().raised(thick)]]
  })
}
// A picture frame of mitred mouldings around w x h, facing +z.
export const framed=(f,w,h,width=.05,z0=0,z1=.03)=>[[f,kit.border(kit.rect(w+width*2,h+width*2,width*.3,2),kit.rect(w,h),{z0,z1,bevel:width*.28})]]
export const panel=(f,w,h,z0=0,z1=.01,r=0)=>[[f,kit.plate(kit.rect(w,h,r,3),{z0,z1,bevel:Math.min(.004,(z1-z0)*.4)})]]
// A speck of paint on what faces +z.
const flat=(x,y,z,w,h)=>sheet([x-w/2,x+w/2],[y-h/2,y+h/2],(u,v)=>[u,v,z])
// Lines of writing that nobody can read: short bars of uneven length.
export function scribble(f,w,h,rows,z,seed=1){
  let k=seed
  const next=()=>(k=(k*16807)%2147483647)/2147483647
  return each(rows,j=>{
    const y=h/2-(j+.5)*h/rows,out=[]
    for(let x=-w/2;x<w/2-.03;){const l=.02+next()*.07;if(x+l>w/2)break;out.push([f,flat(x+l/2,y,z,l,h/rows*.42)]);x+=l+.016}
    return out
  })
}
// A stuffed bear that sits, 1 unit tall. `f` is its fur, `g` its muzzle and belly.
export function bear(f,g=F.CREAM,size=.3){
  const s=[...egg(f,.52,.56,.44,[0,.32,0],1,8,5),...egg(g,.34,.38,.2,[0,.31,.15],1,7,4),...egg(f,.5,.44,.44,[0,.74,.02],1,8,5),...egg(g,.24,.18,.18,[0,.68,.2],1,7,4),
    ...egg(F.BLACK,.08,.06,.05,[0,.73,.285],1,4,2)]
  for(const x of [-1,1])s.push(...egg(f,.18,.18,.1,[x*.2,.94,0],1,6,3),...egg(F.BLACK,.05,.05,.04,[x*.1,.79,.215],1,4,2),
    ...kit.place(egg(f,.2,.42,.2,[0,0,0],1,6,4),{at:[x*.27,.38,.12],pitch:-.7,roll:x*.5}),...kit.place(egg(f,.22,.44,.22,[0,0,0],1,6,4),{at:[x*.17,.1,.24],pitch:1.35,yaw:x*.3}),
    ...egg(F.RED,.16,.1,.08,[x*.09,.545,.2],1,5,3))
  return kit.place(s,{scale:size})
}
// One mesh per finish: what bake.mjs gets. Only the material of the part itself looks at
// texture coordinates. Without those of all others the file is a quarter smaller.
const bare=mesh=>mesh.map(v=>{v[6]=v[7]=0})
export const gather=parts=>kit.gather(parts.filter(([,m])=>m.v.length)).map(([f,m])=>[f,f===F.OWN?m:bare(m)])
export {Mesh,block,pod,sheet,steps}
