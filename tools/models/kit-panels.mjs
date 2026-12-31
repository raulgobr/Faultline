import {Mesh,steps} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {TAU,arc,bar,border,box,circle,disc,done,plate,rect,ring,place,tubeMesh,turn} from './kit-core.mjs'
import {screw} from './kit-fasteners.mjs'

// Openings one looks into: louvres, grilles, slats, holes and fans. All are
// centred on the origin, face +Z and carry their own dark back at z=0.
const back=(w,h,z=.001)=>[F.GAP,plate(rect(w,h),{z0:z-.001,z1:z})]
const corners=(w,h,inset,fix)=>[-1,1].flatMap(x=>[-1,1].flatMap(y=>place(fix.parts,{at:[x*(w/2-inset),y*(h/2-inset),fix.z]})))

// Louvre panel in a screwed frame. w, h outside; blades = number; d = depth; frame = its width.
export function louvre({w=.6,h=.4,blades=Math.max(3,Math.round(h/.045)),d=.03,frame=.028,screws=true,finish=F.GALVANISED,...o}={}){
  const iw=w-frame*2,ih=h-frame*2,step=ih/blades
  const parts=[back(iw,ih),[finish,border(rect(w,h,frame*.25,2),rect(iw,ih),{z1:d,bevel:.003})]]
  const blade=plate([[-d*.5,-step*.62],[d*.3,step*.42],[d*.42,step*.42],[d*.42,step*.3],[-d*.34,-step*.62]],{z0:-iw/2,z1:iw/2})
  // The profile is drawn sideways and then stretched across the opening.
  const [[,one]]=place([[finish,blade]],{yaw:-Math.PI/2})
  for(let i=0;i<blades;i++)parts.push([finish,one.moved(0,-ih/2+step*(i+.5),d*.5)])
  if(screws)parts.push(...corners(w,h,frame*.5,{parts:screw({r:Math.min(.006,frame*.2),finish}),z:d}))
  return done(parts,o)
}
// Wire mesh of real bars. pitch = opening, r = half the wire, diagonal = rhombic, frame = width of the rim (0 = none).
export function meshGrille({w=.5,h=.2,pitch=.022,r=.0018,diagonal=false,frame=.012,d=.014,dark=true,finish=F.PLASTIC,rim=finish,...o}={}){
  const iw=w-frame*2,ih=h-frame*2,parts=dark?[back(iw,ih)]:[],z=d*.55
  const wire=(a,b,k)=>parts.push([finish,bar([...a,z+k*r*.8],[...b,z+k*r*.8],r,4,false)])
  if(diagonal){
    // Each line runs at 45 degrees; clip it to the opening.
    for(let c=-(iw+ih)/2+pitch*.5;c<(iw+ih)/2;c+=pitch*1.414)for(const s of [-1,1]){
      const x0=Math.max(-iw/2,c-ih/2),x1=Math.min(iw/2,c+ih/2)
      if(x1-x0>r)wire([x0,s*(x0-c)],[x1,s*(x1-c)],s)
    }
  }else{
    const nx=Math.round(iw/pitch),ny=Math.round(ih/pitch)
    for(let i=1;i<nx;i++)wire([-iw/2+iw*i/nx,-ih/2],[-iw/2+iw*i/nx,ih/2],1)
    for(let i=1;i<ny;i++)wire([-iw/2,-ih/2+ih*i/ny],[iw/2,-ih/2+ih*i/ny],-1)
  }
  if(frame)parts.push([rim,border(rect(w,h,frame*.8,2),rect(iw,ih,frame*.4,2),{z1:d,bevel:frame*.25})])
  return done(parts,o)
}
// Horizontal (or upright) rounded bars before a dark opening. t = thickness of a bar.
export function slats({w=.4,h=.12,bars=Math.max(2,Math.round(h/.024)),t=h/bars*.45,d=.018,upright=false,frame=0,finish=F.PLASTIC,rim=finish,...o}={}){
  const iw=w-frame*2,ih=h-frame*2,parts=[back(iw,ih)]
  for(let i=0;i<bars;i++){
    const k=(i+.5)/bars-.5
    parts.push([finish,upright?box(t,ih,d,[k*iw,0,d/2],t*.35):box(iw,t,d,[0,k*ih,d/2],t*.35)])
  }
  if(frame)parts.push([rim,border(rect(w,h,frame,2),rect(iw,ih,frame*.4,2),{z1:d*1.25,bevel:frame*.25})])
  return done(parts,o)
}
// Sheet with staggered round holes. pitch = distance, r = radius of a hole, open = real openings (dearer).
export function perforated({w=.4,h=.25,pitch=.02,r=pitch*.32,edge=.014,open=false,t=.003,n=6,finish=F.STEEL,...o}={}){
  const holes=[],sy=pitch*.866
  const ny=Math.floor((h-edge*2)/sy),nx=Math.floor((w-edge*2)/pitch)
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx-(j%2);i++)holes.push(circle(r,n,(i-nx/2+(j%2)*.5)*pitch,(j-ny/2)*sy))
  const outline=rect(w,h,edge*.4,2)
  if(open)return done([[finish,plate(outline,{z1:t,bevel:t*.3,holes})],[F.GAP,plate(rect(w-edge,h-edge),{z0:-.02,z1:-.019})]],o)
  const dark=new Mesh()
  for(const hole of holes)for(let i=2;i<n;i++)dark.tri(...[hole[0],hole[i-1],hole[i]].map(p=>[p[0],p[1],t+.0006,0,0,1,0,0,0,0]))
  return done([[finish,plate(outline,{z1:t,bevel:t*.3})],[F.GAP,dark]],o)
}
// Fan in a ring with a guard. r = radius, blades, guard 'rings' | 'bars' | false, d = depth.
export function fan({r=.2,blades=7,guard='rings',d=r*.35,n=24,finish=F.DARK_STEEL,frame=F.PLASTIC,square=false,...o}={}){
  const R=r*1.1,outer=square?rect(R*2.08,R*2.08,r*.16,3):circle(R,n)
  const parts=[[F.GAP,disc(r*1.02,0,.001,n,0)],[frame,border(outer,circle(r,n),{z1:d,bevel:r*.03})]]
  const inner=turn([[r,0],[r,d-r*.03]],n,{inward:true})
  parts.push([frame,inner],[finish,turn([[r*.27,d*.15],[r*.27,d*.72],[r*.2,d*.82],[0,d*.82]],14)])
  // A blade is a twisted, slightly curved sheet with both sides.
  const blade=new Mesh(),grid=steps(0,1,4).map(u=>steps(0,1,3).map(v=>{
    const q=r*(.22+u*.74),turn=(v-.5)*(.62-u*.12)+u*.22,rise=(v-.5)*d*(.62-u*.3)
    return [q*Math.cos(turn),q*Math.sin(turn),d*.46+rise+Math.sin(v*Math.PI)*d*.05]
  }))
  const at=(i,j)=>{
    const a=grid[Math.min(4,i+1)][j],b=grid[Math.max(0,i-1)][j],c=grid[i][Math.min(3,j+1)],e=grid[i][Math.max(0,j-1)]
    const x=a.map((q,k)=>q-b[k]),y=c.map((q,k)=>q-e[k]),m=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]]
    const l=Math.hypot(...m)*(m[2]<0?-1:1)
    return [...grid[i][j],m[0]/l,m[1]/l,m[2]/l,i/4,j/3,i/4,j/3]
  }
  for(let i=0;i<4;i++)for(let j=0;j<3;j++)blade.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1))
  parts.push(...ring([[finish,blade]],blades))
  if(guard){
    const wire=r*.011+.0012,z=d*1.02,spokes=guard==='bars'?0:4
    if(guard==='bars')for(const y of steps(-r*.85,r*.85,Math.max(6,Math.round(r*1.7/.035)))){
      const x=Math.sqrt(r*r*1.05-y*y)
      parts.push([frame,bar([-x,y,z],[x,y,z],wire,4,false)])
    }else for(const q of steps(r*.28,r*1.0,Math.max(4,Math.round(r*.72/.028))))
      parts.push([F.STEEL,tubeMesh(arc(q,0,TAU,n).slice(0,-1).map(([x,y])=>[x,y,z+(r-q)*.1]),wire,{n:4,closed:true})])
    if(spokes)parts.push(...ring([[F.STEEL,bar([r*.2,0,z+r*.08],[r*1.04,0,z],wire*1.4,5,false)]],spokes,{from:.4,to:.4+TAU}),[F.STEEL,disc(r*.24,z+r*.06,z+r*.1,14)])
  }
  if(square)parts.push(...corners(R*2.08,R*2.08,r*.14,{parts:screw({r:r*.035}),z:d}))
  return done(parts,o)
}
