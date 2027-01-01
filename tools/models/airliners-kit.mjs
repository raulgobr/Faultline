import {TYPES,REGION} from '../../src/game/airliner-types.js'
import {skin,section} from '../../src/game/airliner-shape.js'
import {F,Mesh,TAU,beam,bead,bolt,box,curved,face,hide,hose,model,patch,rect,rim,rod,rounded,slab,steps,surface,trace,turnedX,turnedY,turnedZ,unit,vertex,wheel} from './airport-kit.mjs'
import {dense,pod} from '../../src/game/automotive-mesh.js'

// Words for the modellers of the airliners, on top of those of the airport.
export const {PI,cos,sin,abs,min,max,hypot}=Math
export const SIDES=[1,-1]
export {F,Mesh,REGION as R,TAU,TYPES,beam,bead,bolt,box,curved,dense,face,hide,hose,model,patch,pod,rect,rim,rod,rounded,slab,steps,surface,trace,turnedX,turnedY,turnedZ,unit,vertex,wheel}

// What belongs to the fixed plane is modelled in the frame of the whole plane, what
// moves around its hinge in a cube of FRAME metres: the game knows both boxes.
export const FRAME=10
export const planeBox=type=>{const t=TYPES[type];return {p:[0,t.high/2,0],s:[t.span,t.high,t.long]}}
export const hingeBox={p:[0,0,0],s:[FRAME,FRAME,FRAME]}

// Painted corners carry the region of the plane that they belong to.
export const painted=(mesh,region,place=0)=>mesh.map(v=>{const k=typeof place==='function'?place(v):place;v[6]=region;v[7]=k})
export const paint=(m,region,place,...meshes)=>m.put(F.OWN,...meshes.map(a=>painted(a,region,place)))
// The skin of a hull as a surface of angle and place.
export const hullOf=type=>surface((a,z)=>skin(type,a,z),p=>[p[0],p[1]-section(type,p[2]).yc,0])
// One side of it by the metres up from the widest line, near the full section only.
export function flankOf(type,s,from=-6.5,to=7){
  const long=TYPES[type].long,table=[],n=90
  // Angles for arc lengths, measured at the full section and used everywhere.
  let u=0,last=skin(type,-PI/2,0)
  for(let i=0;i<=n;i++){const a=-PI/2+PI*i/n,p=skin(type,a,0);u+=hypot(p[0]-last[0],p[1]-last[1]);last=p;table.push([u,a])}
  const zero=table.reduce((best,[v,a])=>abs(a)<abs(best[1])?[v,a]:best)[0]
  const angle=w=>{const t=w+zero;let i=1;while(i<n&&table[i][0]<t)i++;const [u0,a0]=table[i-1],[u1,a1]=table[i];return a0+(a1-a0)*(t-u0)/(u1-u0||1)}
  return surface((v,z)=>skin(type,s>0?angle(v):PI-angle(v),max(-long/2+.01,z)),p=>[p[0],p[1]-section(type,p[2]).yc,0])
}
export const noise=n=>{const x=Math.sin(n*127.1+11.7)*43758.5453;return x-Math.floor(x)}
// A swept blade between a root and a tip, for aerials and fences.
export function blade(p,n,h,chord,sweep=.35,thick=.02,finish=F.WHITE,m=model()){
  const side=unit(n[1]*1-n[2]*0,-n[0],0),t=hypot(...side)>.1?side:[1,0,0]
  const at=(k,d,s)=>[p[0]+n[0]*k+t[0]*s,p[1]+n[1]*k+t[1]*s,p[2]+n[2]*k+d]
  const ring=(k,c,w)=>[[-c/2,0],[-c*.2,w],[c/2,0],[-c*.2,-w]].map(([d,s])=>at(k,d+sweep*k,s))
  const a=ring(-.03,chord,thick),b=ring(h,chord*.62,thick*.6),middle=at(h*.5,sweep*h*.5,0)
  for(let i=0;i<4;i++){const j=(i+1)%4,c=[a[i],a[j],b[j],b[i]],q=c.reduce((o,v)=>o.map((x,k)=>x+v[k]/4),[0,0,0]);m.put(finish,face(c,unit(...q.map((x,k)=>x-middle[k]))))}
  return m.put(finish,face(b,n))
}
