import {CARPETS,FAR_SHARE,FOUR,FOUR_ROWS,K,KEEPS,TILE,turned} from '../../src/game/country-cover-kinds.js'
import {vertex} from '../../src/game/automotive-mesh.js'
import {seeded,TAU,Mesh,unit,cross,mix,add,around,blend,any,leaf,blade,stem,floret,ball} from './green-parts.mjs'

// Tiles of plants for the open country, see src/game/country-cover-kinds.js. A
// recipe lists its plants: where they stand, their dice and how to make one. The
// near tile has all of them, the far one those with the lowest dice of four near
// tiles, drawn simpler and wider.
export {K,TILE,seeded,TAU,Mesh,unit,cross,mix,add,around,blend,any,leaf,blade,stem,floret,ball,vertex}
export const up=[0,1,0]

export function carpet(name,plants,{rows=CARPETS.find(a=>a.name===name).rows,share=KEEPS[name]??FAR_SHARE}={}){
  const {high}=CARPETS.find(a=>a.name===name),near=new Mesh(),far=new Mesh()
  for(const p of plants)near.add(p.make(false).moved(p.x,0,p.z))
  for(const at of rows?FOUR_ROWS:FOUR)for(const p of plants)if(p.dice<share){
    const [x,z]=turned(p.x,p.z,at.k)
    far.add(p.make(true).turned(1,at.k*TAU/4).moved(at.x+x,0,at.z+z))
  }
  const tile=(shape,size,mesh)=>({name:shape,box:{p:[0,high/2,0],s:[size,high,size]},parts:[[0,mesh]],shade:false,open:true})
  return [tile(name+'Near',TILE,near),tile(name+'Far',TILE*2,far)]
}
// `count` plants of one kind. Their dice are spread evenly, or a share of them
// would mean something else in every tile. `place` gives [x, z] for number i.
export function sow(rng,count,make,{place=()=>[(rng()-.5)*TILE,(rng()-.5)*TILE],from=0,to=1}={}){
  const order=Array.from({length:count},(_,i)=>i)
  for(let i=count-1;i>0;i--){const j=Math.floor(rng()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  return order.map((n,i)=>{
    const [x,z]=place(i),dice=.004+.99*(from+(to-from)*(n+.5)/count),seed=Math.floor(rng()*1e9)
    return {x,z,dice,make:far=>make(new Mesh(),seeded(seed),dice,far)}
  })
}
// A ribbon that bends over: a blade of grass, a stalk, a leaf of maize. `half`
// is half its width at the foot, `out` the way it leans, `face` its flat side.
export function ribbon(mesh,rng,{x=0,z=0,from=-.03,high,lean,out,half,color,rows=2,taper=.85,open=[.12,1],bend=2,drop=.18,turn=null}){
  const face=turn??out+TAU/4+(rng()-.5)*1.3,side=[Math.sin(face),0,Math.cos(face)],o=[Math.sin(out),0,Math.cos(out)]
  const n=unit(-side[2]*.5+(rng()-.5)*.5,1.1,side[0]*.5+(rng()-.5)*.5)
  let last=null
  for(let i=0;i<=rows;i++){
    const v=i/rows,k=Math.pow(v,bend),w=half*(1-taper*v*v),y=from+(high-from)*(v*(1+drop)-drop*v*v*v),p=[x+o[0]*lean*k,y,z+o[2]*lean*k]
    const at=s=>vertex([p[0]+side[0]*w*s,p[1],p[2]+side[2]*w*s],n,color,mix(open[0],open[1],v))
    const row=i<rows||taper<.8?[at(-1),at(1)]:[vertex(p,n,color,open[1])]
    if(last){
      if(row.length===1)mesh.v.push(last[0],last[1],row[0])
      else mesh.v.push(last[0],last[1],row[1],last[0],row[1],row[0])
    }
    last=row
  }
  return mesh
}
// Small upright slivers around the top of a stalk: grass in seed, an ear, a plume.
export function plume(mesh,rng,p,dir,long,count,size,color,{wide=.28,spread=.012,open=.9}={}){
  for(let i=0;i<count;i++){
    const v=(i+.5)/count,a=i*2.39996,o=around(a),at=add(add(p,dir,long*v),o,spread*(1.1-v))
    leaf(mesh,at,unit(o[0]*.55,1,o[2]*.55),unit(o[0],.3,o[2]),size*(1.15-.4*v),size*wide,color,open*(.75+.25*v),{out:unit(o[0]*.4,1,o[2]*.4),fold:.1})
  }
}
// A rock: a ball cut by planes, so that it has faces and edges like broken stone.
// `size` are its half axes. The normals are those of the faces, a little softened.
export function rock(rng,[w,h,d],{detail=2,cuts=11,rough=.05,deep=.72,color=K.ROCK+.5,open=1}={}){
  const planes=Array.from({length:cuts},()=>({n:any(rng,.12),d:deep+.24*rng()})),lump=Array.from({length:5},()=>({n:any(rng),k:2+5*rng(),p:rng()*TAU}))
  const push=n=>{
    let r=1
    for(const c of planes){const t=n[0]*c.n[0]+n[1]*c.n[1]+n[2]*c.n[2];if(t>.05)r=Math.min(r,c.d/t)}
    for(const l of lump)r+=rough*.4*Math.sin(l.k*(n[0]*l.n[0]+n[1]*l.n[1]+n[2]*l.n[2])*3+l.p)
    return [n[0]*r*w,n[1]*r*h,n[2]*r*d]
  }
  let tris=icosahedron()
  for(let i=0;i<detail;i++)tris=tris.flatMap(([a,b,c])=>{
    const m=(p,q)=>unit(p[0]+q[0],p[1]+q[1],p[2]+q[2]),ab=m(a,b),bc=m(b,c),ca=m(c,a)
    return [[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]]
  })
  // Corners between two faces of nearly the same way share a normal.
  const faces=tris.map(t=>{const p=t.map(push),n=unit(...cross([p[1][0]-p[0][0],p[1][1]-p[0][1],p[1][2]-p[0][2]],[p[2][0]-p[0][0],p[2][1]-p[0][1],p[2][2]-p[0][2]]));return {p,n}})
  const at=new Map(),key=p=>p.map(x=>Math.round(x*2000)).join()
  for(const f of faces)for(const p of f.p){const k=key(p);if(!at.has(k))at.set(k,[]);at.get(k).push(f.n)}
  const mesh=new Mesh()
  for(const f of faces)mesh.v.push(...f.p.map(p=>{
    let n=[0,0,0]
    for(const m of at.get(key(p)))if(m[0]*f.n[0]+m[1]*f.n[1]+m[2]*f.n[2]>.80)n=add(n,m)
    return vertex(p,unit(...n),color,open)
  }))
  return mesh
}
function icosahedron(){
  const t=(1+Math.sqrt(5))/2,p=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(a=>unit(...a))
  return [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
    [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]].map(f=>f.map(i=>p[i]))
}
