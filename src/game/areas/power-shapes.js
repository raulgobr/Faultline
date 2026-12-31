import {vec,part,seeded,ID,TAU,UP,MAT as M} from '../common.js'
import {bounds,boxed,loft,panel} from '../bake.js'

// Meshes of the power station. Lattice steel is one mesh per section instead
// of dozens of bars, so a pylon costs the processor three instances.
const models=new Map()
export function bake(name,draw,box=null){
  const out=[]
  draw(out)
  box??=bounds(out)
  models.set(name,{...box,mesh:boxed(out,box)})
}
// The part that shows a model where it was drawn, in metres.
export function model(name,color,mat=M.METAL,param=0){
  build()
  const {p,s}=models.get(name)
  return part(p.x,p.y,p.z,s.x,s.y,s.z,color,mat,ID,name,param)
}
export function stationShapes(){
  build()
  return Object.fromEntries([...models].map(([name,m])=>[name,m.mesh]))
}

// --- the shell of a cooling tower --------------------------------------------

// A hyperboloid on slanted legs. Rings of plates lie in a bond like masonry,
// every second one turned by half a plate.
export const SHELL={columns:14,rings:[7,19,31,43,56,70],throat:52,narrow:15.6,steep:35.6,thick:.55}
export const shellRadius=y=>SHELL.narrow*Math.sqrt(1+((y-SHELL.throat)/SHELL.steep)**2)
const steepness=y=>SHELL.narrow**2*(y-SHELL.throat)/SHELL.steep**2/shellRadius(y)

// The joints between plates are the lines along which the shell will crack.
// They run ragged, and the same way on both sides of a joint, so a standing
// tower shows none of them.
const ACROSS=6,RISE=5
function crackLines(){
  const rng=seeded(48201),signed=n=>(rng()-.5)*2*n
  const joints=SHELL.rings.map((_,i)=>Array.from({length:ACROSS},()=>i&&i<SHELL.rings.length-1?signed(1.25):0))
  const seams=SHELL.rings.slice(1).map(()=>Array.from({length:RISE+1},(_,j)=>j%RISE?signed(.19):0))
  return {joints,seams}
}
function plate(out,ring,{joints,seams}){
  const lo=SHELL.rings[ring],hi=SHELL.rings[ring+1],half=Math.PI/SHELL.columns,odd=ring%2?ACROSS/2:0
  const top=ring===SHELL.rings.length-2
  const at=(i,j,inner)=>{
    const v=j/RISE,k=(i+odd)%ACROSS,angle=(i/ACROSS*2-1+seams[ring][j])*half
    const y=lo+(hi-lo)*v+(1-v)*joints[ring][k]+v*joints[ring+1][k]
    // The lower edge and the rim are thicker than the wall between them.
    const lip=!ring&&!j?.45:top&&j===RISE?.5:0
    const r=shellRadius(y)+(inner?-SHELL.thick-lip*.4:lip),slope=steepness(y),n=1/Math.hypot(1,slope)
    return {p:[Math.sin(angle)*r,y,Math.cos(angle)*r],n:[Math.sin(angle)*n,-slope*n,Math.cos(angle)*n],uv:[i/ACROSS,v],angle}
  }
  const emit=(a,normal)=>out.push(...a.p,...normal,...a.uv)
  const quad=(a,b,c,d,flip,normalOf)=>{for(const p of flip?[a,c,b,a,d,c]:[a,b,c,a,c,d])emit(p,normalOf(p))}
  for(let i=0;i<ACROSS;i++)for(let j=0;j<RISE;j++)for(const inner of [false,true])
    quad(at(i,j,inner),at(i+1,j,inner),at(i+1,j+1,inner),at(i,j+1,inner),inner,a=>inner?a.n.map(x=>-x):a.n)
  for(let i=0;i<ACROSS;i++)for(const j of [0,RISE])
    quad(at(i,j,false),at(i+1,j,false),at(i+1,j,true),at(i,j,true),!j,()=>[0,j?1:-1,0])
  for(let j=0;j<RISE;j++)for(const i of [0,ACROSS])
    quad(at(i,j,false),at(i,j+1,false),at(i,j+1,true),at(i,j,true),i>0,a=>i?[Math.cos(a.angle),0,-Math.sin(a.angle)]:[-Math.cos(a.angle),0,Math.sin(a.angle)])
}

// --- bars and lattices -------------------------------------------------------

const along=vec(),side=vec(),over=vec(),corner=vec()
// A square bar without ends from a to b.
export function bar(out,a,b,width){
  along.subVectors(b,a).normalize()
  side.crossVectors(along,Math.abs(along.y)>.92?corner.set(1,0,0):UP).normalize().multiplyScalar(width/2)
  over.crossVectors(side,along).normalize().multiplyScalar(width/2)
  for(const [u,v] of [[side,over],[over,side]])for(const s of [-1,1]){
    const turn=u===side?-s:s
    panel(out,[a,a,b,b].map((end,i)=>end.clone().addScaledVector(u,s).addScaledVector(v,i===0||i===3?-turn:turn)))
  }
}
// A square mast that tapers from half width `low` to `high`, crossed on all
// four sides in `panels` fields.
function mast(out,{from=0,to,low,high,panels,leg=.3,brace=.13,x=0,z=0}){
  const wide=v=>low+(high-low)*v,at=(k,v)=>{
    const h=wide(v),[sx,sz]=[[-1,-1],[1,-1],[1,1],[-1,1]][k&3]
    return vec(x+sx*h,from+(to-from)*v,z+sz*h)
  }
  for(let k=0;k<4;k++){
    bar(out,at(k,0),at(k,1),leg)
    for(let n=0;n<panels;n++){
      const a=n/panels,b=(n+1)/panels
      bar(out,at(k,a),at(k+1,b),brace)
      bar(out,at(k+1,a),at(k,b),brace)
      bar(out,at(k,b),at(k+1,b),brace)
    }
  }
}
// A girder of four chords along x, `long` metres from its middle on both sides.
function girder(out,{long,high,deep,y=0,z=0,fields,chord=.2,brace=.1}){
  const at=(v,i,j)=>vec((v*2-1)*long,y+i*high/2,z+j*deep/2)
  for(const i of [-1,1])for(const j of [-1,1])bar(out,at(0,i,j),at(1,i,j),chord)
  for(let n=0;n<fields;n++){
    const a=n/fields,b=(n+1)/fields
    for(const j of [-1,1])bar(out,at(a,n%2?1:-1,j),at(b,n%2?-1:1,j),brace)
    for(const i of [-1,1])bar(out,at(a,i,n%2?1:-1),at(b,i,n%2?-1:1),brace)
    for(const i of [-1,1])bar(out,at(a,i,-1),at(a,i,1),brace)
    for(const j of [-1,1])bar(out,at(a,-1,j),at(a,1,j),brace)
  }
}

// High voltage pylons. Arms: height, half length. The wires hang below them.
export const PYLON={foot:3.3,arms:[[31,7.6],[35.6,6.4],[40.2,5.2]],string:2.3,peak:45.5}
function pylonHead(out){
  mast(out,{from:30,to:41.4,low:1.05,high:.8,panels:4,leg:.22,brace:.1})
  for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])bar(out,vec(x*.8,41.4,z*.8),vec(0,PYLON.peak,0),.18)
  for(const [y,long] of PYLON.arms)for(const s of [-1,1]){
    const tip=vec(s*long,y+.15,0),w=.98
    for(const z of [-1,1]){
      bar(out,vec(s*w,y,z*w),tip,.16)
      bar(out,vec(s*w,y+1.9,z*w*.95),tip,.13)
      for(const t of [.3,.6])bar(out,vec(s*(w+(long-w)*t),y+.1,z*w*(1-t)),vec(s*(w+(long-w)*t),y+.1+1.75*(1-t),z*w*(1-t)),.09)
      bar(out,vec(s*(w+(long-w)*.3),y+.1,z*w*.7),vec(s*(w+(long-w)*.6),y+.1+.7,z*w*.4),.09)
    }
    for(const t of [.3,.6])bar(out,vec(s*(w+(long-w)*t),y+.1,-w*(1-t)),vec(s*(w+(long-w)*t),y+.1,w*(1-t)),.09)
  }
}

// --- round things ------------------------------------------------------------

// A turned body from a list of [radius, height], sharp where a pair repeats.
function turnedBody(out,profile,sides){
  for(let j=0;j<profile.length-1;j++){
    const [r0,y0]=profile[j],[r1,y1]=profile[j+1],len=Math.hypot(y1-y0,r0-r1)
    if(len<1e-6)continue
    const up=(r0-r1)/len,flat=(y1-y0)/len
    const at=(k,end)=>{
      const a=k/sides*TAU,r=end?r1:r0
      return [Math.sin(a)*r,end?y1:y0,Math.cos(a)*r,Math.sin(a)*flat,up,Math.cos(a)*flat,k/sides,(end?j+1:j)/(profile.length-1)]
    }
    for(let k=0;k<sides;k++)for(const p of [at(k,0),at(k+1,0),at(k+1,1),at(k,0),at(k+1,1),at(k,1)])out.push(...p)
  }
}
// Porcelain with its sheds, one metre high.
function insulator(out){
  const profile=[[.0,0],[.075,0]]
  for(let i=0;i<9;i++){
    const y=.04+i*.103
    profile.push([.062,y],[.165,y+.022],[.15,y+.044],[.062,y+.075])
  }
  profile.push([.062,.98],[.075,1],[0,1])
  turnedBody(out,profile,10)
}
// The blade of a wind turbine, root at the origin, tip along y.
export const BLADE=26
function windBlade(out){
  loft(out,14,10,(v,a)=>{
    const root=Math.max(0,1-v*7),chord=(1-root)*(2.5*(1-v)**.8*Math.min(1,v*5+.25)+.32)+root*1.2
    const thick=(1-root)*chord*.17*(1-.4*v)+root*1.2,turn=.34*(1-v)**1.6
    // Round at the root, a wing with a sharp trailing edge further out.
    const x=(Math.cos(a)*.5-(1-root)*.18)*chord,z=-Math.sin(a)*.5*thick*(root+(1-root)*(.62-.38*Math.cos(a)))
    return vec(x*Math.cos(turn)-z*Math.sin(turn),v*BLADE,x*Math.sin(turn)+z*Math.cos(turn)+v*v*1.1)
  })
}

// --- coal --------------------------------------------------------------------

// A length of the heap along z. `end` closes it with half a cone. Facets, so
// the material shows it as loose lumps.
export const HEAP={long:20,wide:33,high:11.5}
function coal(out,end,seed){
  const rng=seeded(seed),nx=10,nz=end?7:6,{long,wide,high}=HEAP
  const rough=Array.from({length:(nx+1)*(nz+1)},()=>rng()-.5)
  const at=(i,j)=>{
    const u=i/nx*2-1,v=j/nz,edge=i===0||i===nx||end&&j===nz
    // The angle of repose on both sides, and a crest that has slipped a little.
    const reach=end?Math.hypot(u,v):Math.abs(u),level=Math.max(0,1-reach)
    const bumpy=edge||j===0||j===nz&&!end?0:rough[j*(nx+1)+i]
    const y=Math.min(level*1.16,.92+.08*level)*high+bumpy*1.1
    return vec(u*wide/2+bumpy*.8,Math.max(edge?-.1:.02,y),(v-(end?0:.5))*long*(end?.8:1))
  }
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1)
    for(const face of (i+j)%2?[[a,d,b],[b,d,c]]:[[a,d,c],[a,c,b]])panel(out,face)
  }
}

let ready=false
function build(){
  if(ready)return
  ready=true
  const cracks=crackLines()
  for(let i=0;i<SHELL.rings.length-1;i++){
    // The box is that of the whole ring, so the middle of the part lies on the
    // axis of the tower and the material can wrap around it.
    const lo=SHELL.rings[i],hi=SHELL.rings[i+1],wide=2*Math.max(shellRadius(lo),shellRadius(hi))+1
    bake('shell'+i,out=>plate(out,i,cracks),{p:vec(0,(lo+hi)/2,0),s:vec(wide,hi-lo,wide)})
  }
  bake('pylonFoot',out=>mast(out,{to:16,low:PYLON.foot,high:1.95,panels:3,leg:.34,brace:.15}))
  bake('pylonWaist',out=>mast(out,{from:16,to:30,low:1.95,high:1.05,panels:5,leg:.27,brace:.12}))
  bake('pylonHead',pylonHead)
  bake('yardColumn',out=>mast(out,{to:11,low:.62,high:.42,panels:8,leg:.15,brace:.07}))
  bake('yardBeam',out=>girder(out,{long:8.2,high:.8,deep:.8,fields:14,chord:.13,brace:.065}))
  bake('trestle',out=>{
    for(const x of [-1,1])for(const z of [-1,1])bar(out,vec(x*2.5,0,z*.9),vec(x*1.5,10,z*.9),.34)
    for(let n=0;n<3;n++){
      const y=n*10/3,up=y+10/3,w=y=>2.5-y*.1
      for(const z of [-1,1]){
        bar(out,vec(-w(y),y,z*.9),vec(w(up),up,z*.9),.15)
        bar(out,vec(w(y),y,z*.9),vec(-w(up),up,z*.9),.15)
        bar(out,vec(-w(up),up,z*.9),vec(w(up),up,z*.9),.18)
      }
      for(const x of [-1,1])bar(out,vec(x*w(up),up,-.9),vec(x*w(up),up,.9),.15)
    }
  })
  bake('boom',out=>girder(out,{long:15,high:2.4,deep:2,fields:14,chord:.26,brace:.14}))
  bake('insulator',insulator)
  bake('windBlade',windBlade)
  bake('coal',out=>coal(out,false,7207))
  bake('coalB',out=>coal(out,false,1318))
  bake('coalEnd',out=>coal(out,true,9151))
}
