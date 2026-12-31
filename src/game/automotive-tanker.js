import {TAU,ID,MAT as M} from './common.js'
import {merge,sheet,lathe,block,steps,mix,unit} from './automotive-mesh.js'

// The fuel tanker behind its cab, in metres: x from the middle, y above the
// road, z along the chassis. These are the light shapes for the street. The
// close-ups in tools/models/tanker*.mjs are drawn around the same measures, so
// nothing moves when one replaces the other.
export const TANK={a:1.19,b:.985,y:2.235,z:1.33,half:3.265,power:.84}
// Dished ends: how wide the section is, and how far that is from the very end.
export const DOME=[[0,0],[.24,.008],[.45,.03],[.64,.07],[.79,.125],[.9,.19],[.965,.26],[1,.35]]
// The welded joints between the rings of plate, with a band around each.
export const BANDS=[-1.42,-.32,.78,1.88,2.98,4.08]

const pow=(x,e)=>Math.sign(x)*Math.abs(x)**e
// A point of the barrel: t runs around it from the top towards +x, k shrinks
// the section for the ends. The sides are a little fuller than an ellipse.
export function around(t,z,lift=0,k=1){
  const {a,b,y,power:e}=TANK,s=Math.sin(t),c=Math.cos(t)
  const n=unit(pow(s,2-e)/a,pow(c,2-e)/b,0)
  return {p:[pow(s,e)*a*k+n[0]*lift,y+pow(c,e)*b*k+n[1]*lift,z],n}
}
// The same by the way along the plate from the top, in metres, so that stripes
// and letters keep their shape on the curve.
const TURN=720,ways=[0]
for(let i=1;i<=TURN;i++){
  const p=around(Math.PI*(i-1)/TURN,0).p,q=around(Math.PI*i/TURN,0).p
  ways.push(ways[i-1]+Math.hypot(q[0]-p[0],q[1]-p[1]))
}
export const GIRTH=ways[TURN]*2
export function angle(way){
  const far=Math.min(ways[TURN],Math.abs(way))
  let lo=0,hi=TURN
  while(hi-lo>1){const m=(lo+hi)>>1;if(ways[m]>far)hi=m;else lo=m}
  return Math.sign(way)*Math.PI/TURN*(lo+(far-ways[lo])/(ways[hi]-ways[lo]))
}
export const skin=(way,z,lift=0)=>around(angle(way),z,lift)

// Rows of the barrel as [z, width of the section, lift].
export function rows(bands=true){
  const {z,half}=TANK,a=z-half,b=z+half,front=DOME.map(([k,d])=>[a+d,k,0]),back=DOME.map(([k,d])=>[b-d,k,0]).reverse()
  const ring=bands?BANDS.flatMap(at=>[[at-.045,1,0],[at-.03,1,.022],[at+.03,1,.022],[at+.045,1,0]]):[]
  return [...front,...ring,...back]
}
export function barrel(n,list,options){
  const last=list.length-1
  return sheet(steps(0,TAU,n),list.map((_,i)=>i),(t,v)=>{
    const i=Math.max(0,Math.min(last-1,Math.floor(v))),f=v-i,[p,q]=[list[i],list[i+1]]
    return around(t,mix(p[0],q[0],f),mix(p[2],q[2],f),Math.max(1e-4,mix(p[1],q[1],f))).p
  },{flip:true,k:.3,uv:(t,v,p)=>[p[2],t/TAU*GIRTH],...options})
}
export const stripe=(side,from,to,z0,z1,lift,n=3,m=1)=>sheet(steps(from,to,n),steps(z0,z1,m),
  (way,z)=>skin(side*way,z,lift).p,{flip:side>0,uv:(way,z)=>[z*.2+.5,way]})

const both=mesh=>mesh.both()
const box=(at,size,bevel=.012)=>block(at,size,bevel)
const TOP=TANK.y+TANK.b
function tank(){
  const [a,b]=[BANDS[0]-.05,BANDS[5]+.12],mid=(a+b)/2,long=b-a
  const lids=steps(0,4,4).map(i=>lathe([[.27,0],[.27,.12],[.2,.17],[0,.18]],12).moved(-.12,TOP-.03,mix(BANDS[i],BANDS[i+1],.5)))
  const ladder=merge(...[-.9,-.5].map(x=>box([x,2.35,4.66],[.045,2.3,.045])),...steps(0,7,7).map(i=>box([-.7,1.32+i*.27,4.66],[.38,.035,.035],.006)))
  return merge(barrel(28,rows()),both(box([.47,TOP+.02,mid],[.025,.2,long])),...lids,ladder,
    box([.47,TOP+.42,mid],[.03,.03,long-.5],.006),...steps(a+.3,b-.3,4).map(z=>box([.47,TOP+.25,z],[.03,.34,.03],.006)))
}
export const LIVERY={wide:[1.04,1.62],thin:[1.68,1.75]}
function livery(){
  const [a,b]=[BANDS[0]-.12,BANDS[5]+.12],lift=.026
  return merge(...[-1,1].flatMap(s=>Object.values(LIVERY).map(([from,to])=>stripe(s,from,to,a,b,lift))))
}
function sides(){
  const tube=lathe([[0,-2.84],[.1,-2.84],[.1,2.84],[0,2.84]],8).turned(0,Math.PI/2).moved(1.055,1.27,1.48)
  return merge(both(merge(box([1.15,1.46,1.26],[.11,.15,6.7]),box([1.07,1.12,-1.78],[.25,.25,.6],.03),tube)),box([-.88,.775,.95],[.57,.72,2.16],.02))
}
// Where the boards hang that warn of the load: at the back as [x, y], on the
// sides as [way, z]. They are inventions, like the numbers on them.
export const BOARDS={back:[.36,2.3],plate:[.36,1.66],side:[2.2,3.53]}

let shapes=null
export function tankerShapes(){
  if(shapes)return shapes
  shapes={}
  for(const [name,mesh] of Object.entries({vessel:tank(),tankerKit:livery(),tankerSides:sides()})){
    const at=mesh.bounds()
    shapes[name]={mesh:mesh.pack(at),box:at}
  }
  return shapes
}

// The three pieces for the part list of tankerStyle(). The kit wears the paint
// of the company and holds everything that is bolted to the barrel. The Canvas
// fallback draws parts as their boxes, so it leaves out the thin ones: those of
// the kit and of the sides would hide the barrel and the wheels.
export function tankParts(add){
  const piece=(name,color,mat,flags)=>{
    const {p,s}=tankerShapes()[name].box
    return add(...p,...s,color,mat,ID,name,flags)
  }
  piece('vessel',0xd1d3cb,M.METAL,{outline:true})
  piece('tankerKit',-1,M.CAB,{road:true,thin:true})
  piece('tankerSides',0xa5aaa0,M.METAL,{thin:true})
}
