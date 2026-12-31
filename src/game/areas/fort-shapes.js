import {ID,TAU,part,rot,vec} from '../common.js'
import {bounds,boxed,tube} from '../bake.js'
import {merge,mix,sheet,smooth,steps} from '../automotive-mesh.js'

// Meshes of Fort Calder that boxes and cylinders cannot make and that are bent or
// stretched where they stand: earth banks, sheeting, flags, lattice masts. Modelled
// in metres, then squeezed into a unit box like every other shape. All that keeps
// its size comes baked from tools/models/west.mjs, see west-models.js.
export const HANGAR={half:12,eaves:3.4,rise:5.4,bay:7,door:8.6,head:5.7,cut:.74}
export const BUNKER={half:3.7,high:4.1,run:4.9,front:7.5,back:-5.9}
const twoSided=m=>merge(m,m.reversed())

// ---- bunker ----
const slope=t=>BUNKER.high*(1-smooth(0,1,t))
// Three banks of earth around the store, in one piece with rounded corners.
function bank(){
  const {half,run,front,back}=BUNKER
  const along=[...steps(0,1,5),...steps(1,2,5).slice(1),...steps(2,3,4).slice(1),...steps(3,4,5).slice(1),...steps(4,5,5).slice(1)]
  return sheet(along,steps(0,1,8),(s,t)=>{
    let x=half,z=mix(front,back,Math.min(1,s)),a=0
    if(s>1){z=back;a=Math.min(s-1,1)*Math.PI/2}
    if(s>2)x=mix(half,-half,Math.min(1,s-2))
    if(s>3)a=Math.PI/2+Math.min(1,s-3)*Math.PI/2
    if(s>4)z=mix(back,front,s-4)
    const far=run*t,px=x+Math.cos(a)*far,pz=z-Math.sin(a)*far
    return [px,slope(t)+.13*Math.sin(px*1.7+pz)*Math.cos(pz*1.1)*Math.sin(t*Math.PI),pz]
  },{up:true})
}
const turfRoof=()=>sheet(steps(-1,1,8),steps(-.5,.5,3),(x,z)=>[x*BUNKER.half,.62*(1-x*x)+.04*Math.sin(x*7+z*5),z],{up:true})

// ---- cloth ----
const flutter=(u,v)=>[u*3.2,(v-1)*2-.22*u*u,.17*Math.sin(u*7.4+v*1.3)*Math.min(1,u*2.4)]
const flag=()=>twoSided(sheet(steps(0,1,16),steps(0,1,5),flutter))
// The badge of the fort: a beacon that throws two beams, over a wave. It lies on
// both faces of the cloth and waves with it.
function badge(){
  const patch=(at,nu=2)=>{
    const m=sheet(steps(0,1,nu),[0,1],(s,t)=>flutter(...at(s,t)))
    return merge(m.raised(.012),m.reversed().raised(.012))
  }
  const beam=side=>patch((s,t)=>[.5+side*(.055+.2*s),.7+.17*s+(t-.5)*(.05+.11*s)],3)
  return merge(patch((s,t)=>[.5+(s-.5)*mix(.13,.075,t),.3+.32*t]),patch((s,t)=>[.45+.1*s,.65+.1*t]),
    beam(-1),beam(1),patch((s,t)=>[.27+.46*s,.17+.06*t+.03*Math.sin(s*TAU*1.5)],10))
}

// ---- small ones ----
// Trapezoidal sheeting of twenty ribs across, for roofs, sheds and containers.
const ribbed=()=>twoSided(sheet(steps(-10,10,80),[-.5,.5],(x,y)=>[x,y,Math.max(-.7,Math.min(.7,Math.sin(x*TAU)))]))
const dish=()=>twoSided(sheet(steps(0,1,7),steps(0,TAU,24),(r,a)=>[r*Math.cos(a),r*Math.sin(a),.42*r*r]))
function prism(){
  const slopes=[1,-1].map(s=>sheet([-.5,.5],[0,1],(z,t)=>[s*.5*(1-t),t-.5,z],{up:true}))
  const end=sheet([0,.5,1],[0,1],(u,t)=>[(u-.5),-.5+t*(1-Math.abs(u-.5)*2),.5])
  return merge(...slopes,end,end.reversed().moved(0,0,-1))
}
// Six metres of a square lattice mast, one metre wide: four legs, five bays.
function lattice(){
  const out=[],bar=(a,b,r)=>tube(out,[vec(...a),vec(...b)],[r,r],4),bays=5,high=6/bays
  const corner=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]
  for(let k=0;k<4;k++){
    const [x,z]=corner[k],[u,w]=corner[(k+1)%4]
    bar([x,0,z],[x,6,z],.05)
    for(let i=0;i<bays;i++){
      const y=i*high
      bar(i%2?[u,y,w]:[x,y,z],i%2?[x,y+high,z]:[u,y+high,w],.026)
      bar([x,y+high,z],[u,y+high,w],.026)
    }
  }
  return out
}

let baked=null
const boxes={}
export function fortShapes(){
  if(baked)return baked
  baked={}
  const meshes={
    fortBank:bank(),fortTurf:turfRoof(),fortFlag:flag(),fortBadge:badge(),
    fortSheet:ribbed(),fortDish:dish(),fortPrism:prism()
  }
  for(const [name,mesh] of Object.entries(meshes)){
    const {p,s}=mesh.bounds()
    baked[name]=mesh.pack({p,s})
    boxes[name]={p:vec(...p),s:vec(...s)}
  }
  const mast=lattice()
  boxes.fortLattice=bounds(mast)
  baked.fortLattice=boxed(mast,boxes.fortLattice)
  return baked
}
// Place a mesh by the origin it was modelled around, at its own size or scaled.
export function shaped(name,x,y,z,color,mat,q=ID,sx=1,sy=sx,sz=sx){
  fortShapes()
  const {p,s}=boxes[name],at=vec(p.x*sx,p.y*sy,p.z*sz).applyQuaternion(q)
  return part(x+at.x,y+at.y,z+at.z,s.x*sx,s.y*sy,s.z*sz,color,mat,q,name)
}
// A sheet of corrugated steel in the plane of its own x and y.
export const steel=(x,y,z,w,h,color,mat,q=ID,d=.07)=>part(x,y,z,w,h,d,color,mat,q,'fortSheet')
export const turned=k=>rot(0,k*TAU/4)
