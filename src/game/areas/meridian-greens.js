import {ID,MAT as M,TAU,part,rot,seeded,vec} from '../common.js'
import {crownShape,tree,woodShape} from '../flora.js'
import {shrub} from '../street-furniture.js'
import {FAR_PLANT} from '../greens.js'

// Gardens on roofs and terraces. They are plain parts without a body, given to
// the roof of a tower or to a member of a structure, and fall with it.
const LAWN=0x6f8f4c,HEDGE=0x47633a,PATH=0xc9c2b2,TIMBER=0x9a724a,STEEL=0x3c4549
const loose=a=>Object.assign(a,{cosmetic:true})
const KINDS=['pear','ginkgo','locust','pear','linden']

// A small tree in the one version that does for all distances from a street.
export function roofTree(rng,x,y,z,scale=.5,name=KINDS[Math.floor(rng()*KINDS.length)]){
  return tree(rng,scale,name).map((a,i)=>loose({...a,p:a.p.clone().add(vec(x,y,z)),shape:i?crownShape(a.shape,1):woodShape(a.shape)}))
}
// A clipped hedge along the longer one of its sides, in pieces of leaves. A plain box
// of this material would show earth at its sides.
const PIECE=1.7
export function hedge(x,y,z,w,d,h=.7,color=HEDGE){
  const along=w>=d,long=along?w:d,n=Math.max(1,Math.round(long/PIECE)),step=long/n
  return Array.from({length:n},(_,i)=>{
    const at=(i+.5-n/2)*step,q=rot(0,(along?0:TAU/4)+i%2*TAU/2)
    return loose(part(x+(along?at:0),y+h/2,z+(along?0:at),step,h,along?d:w,color,M.GRASS,q,'hedgerow',FAR_PLANT))
  })
}
export function lounger(x,y,z,turn){
  const q=rot(0,turn),at=(u,v,w)=>vec(u,v,w).applyQuaternion(q).add(vec(x,y,z)),bit=(u,v,w,sx,sy,sz,c,m,tilt=0)=>loose({...part(0,0,0,sx,sy,sz,c,m,q.clone().multiply(rot(tilt))),p:at(u,v,w)})
  return [bit(0,.3,0,.62,.07,1.3,0xe9e4d8,M.PLAIN),bit(0,.52,-.82,.62,.07,.72,0xe9e4d8,M.PLAIN,.7),bit(0,.14,0,.5,.26,1,STEEL,M.METAL)]
}
// A garden of w by d metres around x,z on a floor at height y: lawn, a path
// round it, hedges at the edge, trees in the corners and somewhere to sit.
// `keep` returns false where something else stands.
export function garden({x,z,y,w,d,seed=1,trees=4,keep=()=>true}){
  const rng=seeded(7001+seed*131),out=[],add=(...list)=>{for(const a of list)if(keep(a.p.x,a.p.z))out.push(a)}
  out.push(part(x,y+.06,z,w,.12,d,PATH,M.CONCRETE),loose(part(x,y+.15,z,w-2.6,.1,d-2.6,LAWN,M.GRASS)))
  for(const s of [-1,1]){
    if(w>7)add(...hedge(x,y+.12,z+s*(d/2-.45),w-3,.6))
    if(d>7)add(...hedge(x+s*(w/2-.45),y+.12,z,.6,d-3))
  }
  for(let i=0;i<trees;i++){
    const a=(i+.5)/trees*TAU+rng()*.5,u=x+Math.sin(a)*(w/2-2.1),v=z+Math.cos(a)*(d/2-2.1)
    if(keep(u,v))out.push(...roofTree(rng,u,y+.12,v,.4+rng()*.18))
  }
  for(let i=0;i<Math.round(w*d/46);i++){
    const u=x+(rng()-.5)*(w-4),v=z+(rng()-.5)*(d-4),kind=['hydrangea','lavender','oat','buxus'][Math.floor(rng()*4)]
    if(keep(u,v))out.push(loose(shrub(kind,u,y+.2,v,[0xc23b52,0x7a63b8,0xd9d3e0,0x5b7a42][Math.floor(rng()*4)],rng()*TAU,1.5)))
  }
  if(w>6&&d>6)add(...lounger(x+w*.2,y+.2,z,rng()*TAU),...lounger(x-w*.2,y+.2,z+1,rng()*TAU))
  return out
}
// A raised bed behind a kerb of stone, long along x before it is turned by `q`: two of
// three carry a clipped hedge, all of them grasses and flowers of one colour.
const BLOOMS=[['lavender',0x7a63b8],['hydrangea',0xc23b52],['oat',0xd8c690],['hydrangea',0xd9d3e0],['buxus',0x5b7a42]]
export function bed(x,y,z,q,long,deep,seed){
  const rng=seeded(4177+seed*97),out=[],clipped=seed%3>0,n=Math.round(long/1.9),[kind,color]=BLOOMS[seed%BLOOMS.length]
  const put=a=>{a.p.applyQuaternion(q).add(vec(x,y,z));a.q=q.clone().multiply(a.q);out.push(a)}
  put(part(0,.16,0,long,.32,deep,PATH,M.CONCRETE))
  put(part(0,.32,0,long-.4,.07,deep-.4,LAWN,M.GRASS))
  if(clipped)hedge(0,.34,-deep*.2,long-1,.75,.6).forEach(put)
  for(let i=0;i<n;i++)put(shrub(kind,(i+.5-n/2)*long*.92/n,.34,clipped?deep*.24:(rng()-.5)*deep*.4,color,rng()*TAU,1.35+rng()*.5))
  return out
}
// A pergola of timber over 4 by 3 metres.
export function pergola(x,y,z){
  const out=[]
  for(const u of [-1.8,1.8])for(const v of [-1.3,1.3])out.push(part(x+u,y+1.25,z+v,.14,2.5,.14,TIMBER,M.WOOD))
  for(const v of [-1.3,1.3])out.push(part(x,y+2.55,z+v,4.4,.18,.1,TIMBER,M.WOOD))
  for(let i=0;i<8;i++)out.push(part(x-1.9+i*.54,y+2.7,z,.07,.14,3.3,TIMBER,M.WOOD,ID))
  return out.map(loose)
}
