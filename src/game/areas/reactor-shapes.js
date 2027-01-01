import {vec,seeded,TAU,ID,MAT as M} from '../common.js'
import {panel} from '../bake.js'
import {bake,bar,model} from './power-shapes.js'

// Meshes of a reactor building: a round wall of concrete as thick as a man is
// long, with a dome on it, cast in segments. Every segment is a member of its
// structure, see reactor-building.js, and all of one ring share a mesh.
//
// The joints between segments run ragged, the same way on both sides, so that a
// whole building shows none of them. The bars in the concrete and the steel
// liner behind it reach over into the neighbours. Only a hole shows them.
//
// `t` is the way up along the outside, metres: straight up the wall, then over
// the dome. DOME.steps are the joints of the rings, `rings` what lies between:
// how many segments, and by how many of them the ring is turned.
export const DOME={radius:20,thick:1.25,spring:34,steps:[0,11.4,22.8,34,47.3,57.7,65.4],
  rings:[{n:10,shift:0},{n:10,shift:.5},{n:10,shift:0},{n:10,shift:.5},{n:5,shift:.25},{n:1,shift:0}]}
export const HIGH=DOME.spring+DOME.radius
const {radius:R,thick,spring,steps,rings}=DOME
// Columns of the mesh all around, and those of the pattern that repeats.
const AROUND=120,REPEAT=12,LIP=.9
// The opening for heavy parts in the lowest ring: columns and rows of the mesh.
export const HATCH={from:3,to:9,rows:2,wide:6.2,high:5.7}

// The outline: radius, height and lean of the wall at `t`.
export function outline(t){
  if(t<=spring)return {r:R,y:t,lean:0}
  const lean=Math.min(TAU/4,(t-spring)/R)
  return {r:R*Math.cos(lean),y:spring+R*Math.sin(lean),lean}
}
export const middleOf=ring=>(steps[ring]+steps[ring+1])/2
export const angleOf=(ring,k)=>(k+rings[ring].shift)*TAU/rings[ring].n
export const segmentId=(ring,k)=>'wall'+ring+'-'+(k+rings[ring].n)%rings[ring].n

const rows=ring=>ring<3?4:ring===5?4:5
function pattern(){
  const rng=seeded(90721),signed=n=>(rng()-.5)*2*n
  const joints=steps.map((_,i)=>Array.from({length:REPEAT},()=>i&&i<steps.length-1?signed(1.05):0))
  const inner=joints.map((list,i)=>list.map(v=>i&&i<steps.length-1?v+signed(.5):0))
  // Left and right borders of a segment, in columns of the mesh.
  const seams=rings.map((_,i)=>Array.from({length:rows(i)+1},(_,j)=>j%rows(i)?signed(1.5):0))
  return {joints,inner,seams}
}
let made=null
const lines=()=>made??=pattern()
const wrap=(c,n=REPEAT)=>((c%n)+n)%n

// A place on the outer or the inner face of a segment that is drawn around the
// angle 0. `out` moves it beyond the border, for bars and liner.
function face(ring,i,j,inside,deep=thick){
  const {joints,inner,seams}=lines(),{n,shift}=rings[ring],across=AROUND/n,first=Math.round((shift-.5)*across)
  const v=j/rows(ring),list=inside?inner:joints,c=wrap(first+i)
  const t=steps[ring]+(steps[ring+1]-steps[ring])*v+(1-v)*list[ring][c]+v*list[ring+1][c]
  const a=(i-across/2+(n>1?seams[ring][j]:0))/AROUND*TAU,{r,y,lean}=outline(Math.min(t,steps.at(-1)-.001))
  const nx=Math.sin(a)*Math.cos(lean),ny=Math.sin(lean),nz=Math.cos(a)*Math.cos(lean),d=inside?deep:0
  return {p:[Math.sin(a)*r-nx*d,y-ny*d,Math.cos(a)*r-nz*d],n:[nx,ny,nz],uv:[i/across,v],a}
}
const opened=(ring,i,j,hatch)=>hatch&&i>=HATCH.from&&i<HATCH.to&&j<HATCH.rows
// The concrete of a segment. `hatch` leaves the opening out.
function segment(out,ring,hatch=false){
  const {n}=rings[ring],across=AROUND/n,up=rows(ring),at=(i,j,inside)=>face(ring,i,j,inside)
  const emit=(a,normal)=>out.push(...a.p,...normal,...a.uv)
  const quad=(a,b,c,d,normalOf)=>{for(const p of [a,b,c,a,c,d])emit(p,normalOf(p))}
  const back=a=>a.n.map(x=>-x)
  for(let i=0;i<across;i++)for(let j=0;j<up;j++){
    if(opened(ring,i,j,hatch))continue
    quad(at(i,j,false),at(i+1,j,false),at(i+1,j+1,false),at(i,j+1,false),a=>a.n)
    quad(at(i,j,true),at(i,j+1,true),at(i+1,j+1,true),at(i+1,j,true),back)
  }
  // Borders: broken concrete from the outer to the inner face.
  const rim=(a,b,c,d)=>panel(out,[a,b,c,d].map(q=>vec(...q.p)))
  if(n>1){
    for(let i=0;i<across;i++){
      if(!opened(ring,i,0,hatch))rim(at(i,0,true),at(i+1,0,true),at(i+1,0,false),at(i,0,false))
      rim(at(i,up,false),at(i+1,up,false),at(i+1,up,true),at(i,up,true))
    }
    for(let j=0;j<up;j++){
      rim(at(0,j,true),at(0,j,false),at(0,j+1,false),at(0,j+1,true))
      rim(at(across,j,false),at(across,j,true),at(across,j+1,true),at(across,j+1,false))
    }
  }else for(let i=0;i<across;i++)rim(at(i,0,true),at(i+1,0,true),at(i+1,0,false),at(i,0,false))
  if(!hatch)return
  const {from,to,rows:high}=HATCH
  for(let j=0;j<high;j++){
    rim(at(from,j,false),at(from,j,true),at(from,j+1,true),at(from,j+1,false))
    rim(at(to,j,true),at(to,j,false),at(to,j+1,false),at(to,j+1,true))
  }
  for(let i=from;i<to;i++)rim(at(i,high,true),at(i+1,high,true),at(i+1,high,false),at(i,high,false))
}

// Steel in and behind the concrete: bars that stick out of the broken borders,
// and the liner, a skin that is torn somewhere else than the concrete.
function steel(out,ring,hatch=false){
  const rng=seeded(1187+ring*77),{n}=rings[ring],across=AROUND/n,up=rows(ring)
  const beyond=(a,b,long)=>{const p=vec(...a.p),d=p.clone().sub(vec(...b.p)).normalize();return [p.clone().addScaledVector(d,-.5),p.addScaledVector(d,long)]}
  const stub=(i,j,i1,j1,deep)=>{
    const a=face(ring,i,j,true,deep),b=face(ring,i1,j1,true,deep),[p,q]=beyond(a,b,.45+rng()*.95)
    q.add(vec(rng()-.5,rng()-.5,rng()-.5).multiplyScalar(.34))
    bar(out,p,q,.075)
  }
  for(const deep of [.28,.95]){
    for(let i=1;i<across;i+=n>1?1:3){
      if(!opened(ring,i,0,hatch))stub(i,0,i,1,deep)
      if(n>1)stub(i,up,i,up-1,deep)
    }
    if(n>1)for(let j=0;j<=up;j++)for(const h of [0,.5])if(j+h<up){
      stub(0,j,1,j,deep)
      stub(across,j,across-1,j,deep)
    }
  }
  // The liner reaches up to a metre over the border, bent in a little there.
  const skin=(i,j)=>{
    const side=n>1&&(i===0||i===across),end=j===0&&ring>0||j===up&&ring<5,a=face(ring,i,j,true,thick+.04+(side||end?.05+.12*rng():0))
    if(!side&&!end)return a
    const b=face(ring,side?i?i-1:1:i,end?j?j-1:1:j,true,thick+.04),p=vec(...a.p),d=p.clone().sub(vec(...b.p)).normalize()
    return {...a,p:p.addScaledVector(d,rng()*LIP).toArray()}
  }
  const grid=Array.from({length:across+1},(_,i)=>Array.from({length:up+1},(_,j)=>skin(i,j)))
  for(let i=0;i<across;i++)for(let j=0;j<up;j++){
    if(opened(ring,i,j,hatch))continue
    const [a,b,c,d]=[grid[i][j],grid[i+1][j],grid[i+1][j+1],grid[i][j+1]]
    for(const [list,sign] of [[[a,b,c,a,c,d],1],[[a,c,b,a,d,c],-1]])for(const q of list)out.push(...q.p,...q.n.map(x=>x*sign),...q.uv)
  }
}

// What a hit leaves in the wall before it gives way: a star of cracks, drawn on
// the outside of a segment around its middle, 9 m across.
function crack(out,ring,seed){
  const rng=seeded(seed),mid=middleOf(ring)
  const on=(x,y)=>{
    const {r,y:h,lean}=outline(Math.min(mid+y,steps.at(-1)-.2)),a=x/Math.max(r,4),k=.035
    return vec(Math.sin(a)*(r+Math.cos(lean)*k),h+Math.sin(lean)*k,Math.cos(a)*(r+Math.cos(lean)*k))
  }
  const ribbon=(x,y,dir,long,wide)=>{
    let px=x,py=y,way=dir
    const n=Math.max(2,Math.round(long/.9)),step=long/n
    for(let s=0;s<n;s++){
      way+=(rng()-.5)*1.1
      const qx=px+Math.cos(way)*step,qy=py+Math.sin(way)*step,w0=wide*(1-s/n)+.02,w1=wide*(1-(s+1)/n)+.02
      const nx=-Math.sin(way),ny=Math.cos(way)
      panel(out,[on(px-nx*w0,py-ny*w0),on(qx-nx*w1,qy-ny*w1),on(qx+nx*w1,qy+ny*w1),on(px+nx*w0,py+ny*w0)],true)
      if(s&&rng()<.5&&long>1.8)ribbon(qx,qy,way+(rng()<.5?-1:1)*(.6+rng()*.6),long*(1-s/n)*.6,w1*.8)
      px=qx;py=qy
    }
  }
  const arms=9
  for(let k=0;k<arms;k++)ribbon(0,0,k/arms*TAU+rng()*.6,2.2+rng()*3.4,.055+rng()*.06)
}

let ready=false
export function buildReactorShapes(){
  if(ready)return
  ready=true
  rings.forEach((_,ring)=>{
    // The box is as wide as the building, so the middle of the part lies on its
    // axis and the material can wrap around it, see render/materials/plant.js.
    const a=outline(steps[ring]).y,b=ring===5?HIGH:outline(steps[ring+1]).y,wide=2*R+4,box=()=>({p:vec(0,(a+b)/2,0),s:vec(wide,b-a,wide)})
    bake('nuWall'+ring,out=>segment(out,ring),box())
    bake('nuSteel'+ring,out=>steel(out,ring),box())
    bake('nuCrack'+ring,out=>crack(out,ring,311+ring*7),box())
  })
  const box={p:vec(0,steps[1]/2,0),s:vec(2*R+4,steps[1],2*R+4)}
  bake('nuWallGate',out=>segment(out,0,true),box)
  bake('nuSteelGate',out=>steel(out,0,true),{p:box.p.clone(),s:box.s.clone()})
}
// Numbers of the material in render/materials/reactor.js: 400 + segment + 16 * ring,
// and 496 + ring for the liner and the bars.
export const SEGMENT=400,LINER=496
export function shaped(name,color,mat=M.METAL,param=0,q=ID){
  buildReactorShapes()
  return {...model(name,color,mat,param),q}
}
