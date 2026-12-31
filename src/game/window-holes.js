import {H,MAT as M,vec} from './common.js'
import {hash12} from '../render/block-walls.js'

// Where the glass of a facade is, for what has to pass through it: the sun,
// and daylight as the rooms receive it. The same numbers as facadeLayout in
// render/materials/facade-layout.js, which draws the windows.
const BAY=5.2
export const isPane=a=>a.mat>=M.FACADE&&a.mat<M.ROOF
// Openings in a bay, half the wall between two of them, height of sill and
// lintel over the floor.
export function windowRow(b,f){
  if(!f)return {count:1,pier:.5,sill:.2,head:3.18}
  const x=hash12(b.index??0,3.7),y=hash12(b.index??0,19.1)
  const [count,pier,sill,head]=b.residential?[2,.56+.12*x,.69,3.46]:[
    [x<.5?3:4,.032,y<.55?.05:.78,3.14],
    [2,.24+.1*x,.68+.42*y,3.3],
    [2,.45+.17*x,.8,3.02+.2*y],
    [x<.55?2:4,x<.55?.3:.17,.74,3.1],
    [2,.4+.08*x,.92,3.2],
    [4,.055,.42,3.04]
  ][b.style]??[2,.4,.8,3.1]
  return {count,pier,sill,head}
}
// The solid stretches between the windows of a pane, from its middle.
function piers(width,f,{count,pier}){
  // At the street a column stands off the middle, see facade-street.js.
  if(!f)return [[-width/2,-1.52]]
  const n=count*Math.max(1,Math.floor(width/BAY+.5)),span=width/n
  return Array.from({length:n+1},(_,i)=>[Math.max(-width/2,i*span-width/2-pier),Math.min(width/2,i*span-width/2+pier)])
}
const at=vec(),size=vec()
// The wall of one pane below, above and between its windows, box by box. The
// two vectors serve again for the next box.
function walling(a,f,layout,put){
  const {sill,head}=layout
  const box=(x0,x1,y0,y1)=>{
    if(y1-y0<.03||x1-x0<.03)return
    at.set((x0+x1)/2,(y0+y1)/2-H/2,0).applyQuaternion(a.q).add(a.p)
    put(at,size.set(x1-x0,y1-y0,a.s.z),a.q)
  }
  const half=a.s.x/2
  box(-half,half,0,sill)
  box(-half,half,head,H)
  for(const [x0,x1] of piers(a.s.x,f,layout))box(x0,x1,sill,head)
}
// Shadow of one pane.
const castPane=(batch,a,f,layout)=>walling(a,f,layout,(p,s,q)=>batch.add('box',p,s,q))
// What is still solid of a pane that has lost its glass. One can climb
// through the rest.
export function emptyFrame(a,b,f){
  const left=[]
  walling(a,f,windowRow(b,f),(p,s,q)=>left.push({p:p.clone(),s:s.clone(),q}))
  return left
}
// Everything in a storey that stands open to the player and keeps out the sun.
export function castStorey(batch,b,{f,row,plan,made}){
  const layout=windowRow(b,f)
  if(!row.scar)batch.add('box',row.slab.p,row.slab.s)
  for(const t of row.tiles)if(t.alive){
    if(row.scar)batch.add('box',t.slab.p,t.slab.s)
    for(const a of t.parts)if(isPane(a))castPane(batch,a,f,layout)
    else if(a.pillar)batch.add('box',a.p,a.s,a.q)
  }
  const y=b.base+f*H
  for(const w of plan.walls(f))if(row.tiles[w.i*b.nz+w.j]?.alive)
    batch.add('box',at.set((w.x0+w.x1)/2,y+(w.y0+w.y1)/2,(w.z0+w.z1)/2),size.set(w.x1-w.x0,w.y1-w.y0,w.z1-w.z0))
  for(const a of made.solids)batch.add('box',a.p,a.s,a.q)
  return batch
}
