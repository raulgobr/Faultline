import {vec,rot,part,placed,link,quat,ID,TAU,MAT as M} from '../common.js'
import {basket} from '../northbank-parks.js'
import {timberHouse} from './hills-houses.js'
import {QUARTER,WHITE,STONE,IRON,PINE,fine,box,member,slope,turnSlope} from './hills-carpentry.js'
import {PICKET} from './hills-shapes.js'

// A plot of Fernhill: the house, its drive and path, and the garden around it.
// Its own frame starts at the kerb: u runs along the street, v away from it.
export const PAVEMENT=4.6         // from the kerb to the front gardens, see ground.js
export const FLOOR=.22            // height of the pavement
const SLAB=0xb7b1a5,DECK=0x9b7c58,SOIL=0x54402e
const LEAVES=[0x51673e,0x5d7343,0x6b7a44,0x48603d]

export class Plot{
  constructor(kit,x,z,face,wide,deep,walk=PAVEMENT){
    Object.assign(this,{kit,x,z,face:face&3,q:QUARTER[face&3],wide,deep,walk,rng:kit.rng})
  }
  at(u,v){
    const p=vec(u,0,-v).applyQuaternion(this.q)
    return [this.x+p.x,this.z+p.z]
  }
  // Flat things on the ground. `y` is the top.
  ground(u,v,w,d,top,color,mat,high=.05){
    const [x,z]=this.at(u,v)
    this.kit.fixed(part(x,top-high/2,z,w,high,d,color,mat,this.q))
  }
  lay(parts,u,v){
    const [x,z]=this.at(u,v)
    this.kit.fixed(...placed(parts,vec(x,FLOOR,z),this.q))
  }
  prop(kind,u,v,size,parts,mass,{turn=0,detail=null,hulls=null}={}){
    const [x,z]=this.at(u,v),q=turn?quat().multiplyQuaternions(this.q,rot(0,turn)):this.q
    const o=this.kit.prop(kind,x,z,size,parts,q,detail)
    if(mass)o.mass=mass
    if(hulls)o.hulls=hulls.map(h=>({...h,p:h.p.clone().setY(h.p.y-size.y/2)}))
    return o
  }
  tree(u,v,scale,name){return this.kit.tree(...this.at(u,v),scale,name)}
}

// ---- fences and hedges ----
// A run along u from u0 to u1, or along v if `side` is given as its u.
function run(plot,from,to,unit,make,side=null,v=0){
  const long=Math.abs(to-from),n=Math.max(1,Math.round(long/unit))
  if(long<1.2)return
  for(let i=0;i<n;i++){
    const t=from+(i+.5)*(to-from)/n
    make(side===null?t:side,side===null?v:t,long/n,side===null?0:TAU/4)
  }
}
export function picket(plot,from,to,{v,side=null}){
  run(plot,from,to,12,(u,w,long,turn)=>{
    const n=Math.max(1,Math.round(long/PICKET.w)),s=long/n
    const parts=Array.from({length:n},(_,i)=>part((i+.5)*s-long/2,PICKET.h/2,0,s,PICKET.h,PICKET.d,WHITE,M.PLAIN,ID,'pickets'))
    plot.prop('fence',u,w,vec(long-.05,PICKET.h,.1),parts,.011*long,{turn})
  },side,v)
}
export function boards(plot,from,to,{v,side=null,color=0x8d7355}){
  run(plot,from,to,9,(u,w,long,turn)=>{
    const parts=[part(0,.93,0,long-.04,1.62,.035,color,M.WOOD),part(0,.42,-.05,long,.09,.05,color,M.WOOD),part(0,1.45,-.05,long,.09,.05,color,M.WOOD)]
    for(const s of [-1,0,1])parts.push(part(s*(long/2-.06),.92,-.06,.1,1.84,.1,color,M.WOOD))
    plot.prop('fence',u,w,vec(long-.05,1.8,.14),parts,.022*long,{turn})
  },side,v)
}
export function hedge(plot,from,to,{v,side=null,high=1.1}){
  run(plot,from,to,12,(u,w,long,turn)=>{
    const n=Math.max(3,Math.round(long/.95)),s=long/n
    const parts=[part(0,high*.36,0,long*.96,high*.6,.5,0x3c4a2c,M.BARK)]
    for(let i=0;i<n;i++){
      const seed=.5+Math.abs(Math.sin(plot.x+u*3.1+i*1.35+w))*2.2
      parts.push(part((i+.5-n/2)*s,high*.55,0,s*1.5,high*1.12,.95/(s*1.5),LEAVES[(i+Math.floor(seed*2))%4],M.TREE,rot(-1.36,i%2?Math.PI:0,(seed-1.6)*.14),'leaf',seed))
    }
    plot.prop('hedge',u,w,vec(long-.1,high,.7),parts,.03*long,{turn})
  },side,v)
}

// ---- what stands in a garden ----
export function letterBox(plot,u,color=0x33424d){
  plot.prop('mailbox',u,Math.min(1.05,plot.walk-.5),vec(.24,1.2,.5),[
    part(0,.5,0,.1,1,.1,WHITE,M.WOOD),part(0,1.07,0,.21,.2,.48,color,M.METAL),
    part(0,1.17,0,.21,.21,.48,color,M.METAL,rot(TAU/4),'drum')
  ],.018,{detail:[part(.125,1.2,.1,.02,.2,.05,0xb93a2a),part(0,1.1,-.245,.17,.17,.01,0xd8d3c6)]})
}
// A frame for swings: two leaning pairs of legs, a bar, two seats on chains.
export function swings(plot,u,v,turn=0,color=0xb9472f){
  const parts=[link(vec(-1.7,2.2,0),vec(1.7,2.2,0),.08,color,M.METAL)],detail=[]
  for(const s of [-1,1])for(const t of [-1,1])parts.push(link(vec(s*1.65,2.2,0),vec(s*1.85,0,t*.95),.07,color,M.METAL))
  for(const s of [-1,1]){
    parts.push(part(s*.75,.5,0,.46,.05,.2,0x2c3336))
    for(const t of [-1,1])detail.push(link(vec(s*.75+t*.2,.5,0),vec(s*.75+t*.2,2.18,0),.018,0x8f979b,M.METAL))
  }
  plot.prop('swing',u,v,vec(3.7,2.24,1.9),parts,.07,{turn,detail,hulls:[box(-1.72,1.1,0,.2,2.2,1.5),box(1.72,1.1,0,.2,2.2,1.5),box(0,2.2,0,3.4,.1,.1)]})
}
export function trampoline(plot,u,v){
  const parts=[part(0,.86,0,3.5,.08,3.5,0x20262a,M.PLAIN,ID,'drum'),part(0,.88,0,3.85,.07,3.85,0x2f6fa8,M.PLAIN,ID,'barrel')],detail=[]
  parts.push(part(0,.925,0,3.1,.03,3.1,0x15191c,M.PLAIN,ID,'drum'))
  for(let i=0;i<6;i++){
    const a=i/6*TAU,x=Math.sin(a)*1.78,z=Math.cos(a)*1.78,b=a+TAU/6,X=Math.sin(b)*1.78,Z=Math.cos(b)*1.78
    parts.push(link(vec(x,0,z),vec(x,2.55,z),.06,0x59646a,M.METAL))
    detail.push(link(vec(x,2.5,z),vec(X,2.5,Z),.03,0x2f6fa8,M.METAL),link(vec(x,1.7,z),vec(X,1.7,Z),.015,0x33383b),link(vec(x,1.25,z),vec(X,1.25,Z),.015,0x33383b))
  }
  plot.prop('trampoline',u,v,vec(3.7,2.55,3.7),parts,.085,{detail,hulls:[box(0,.86,0,3.4,.16,3.4),box(-1.7,1.2,0,.1,2.4,.1),box(1.7,1.2,0,.1,2.4,.1),box(0,1.2,-1.7,.1,2.4,.1),box(0,1.2,1.7,.1,2.4,.1)]})
}
export function grill(plot,u,v){
  plot.prop('grill',u,v,vec(.62,1.1,.62),[part(0,.86,0,.6,.42,.6,0x24282a,M.METAL,ID,'ball'),part(0,1.07,0,.16,.05,.06,0x9a7a52,M.WOOD),
    ...[0,1,2].map(i=>link(vec(0,.75,0),vec(Math.sin(i*2.1)*.28,0,Math.cos(i*2.1)*.28),.035,0x8f979b,M.METAL))],.02)
}
export function lounger(plot,u,v,turn,color){
  plot.prop('lounger',u,v,vec(.7,.72,1.9),[part(0,.3,.25,.64,.07,1.3,color),part(0,.5,-.62,.64,.07,.75,color,M.PLAIN,rot(-.75)),
    part(0,.14,.25,.5,.28,1.1,WHITE,M.PLAIN)],.012,{turn})
}
// A table with benches and a parasol over it.
export function dining(plot,u,v,color){
  const parts=[part(0,.74,0,1.5,.06,.9,DECK,M.WOOD),part(0,.37,0,.09,.74,.6,DECK,M.WOOD),part(0,1.4,0,.05,2.7,.05,WHITE,M.METAL,ID,'rod'),
    part(0,2.55,0,2.9,.5,2.9,color,M.PLAIN,ID,'spire')]
  for(const s of [-1,1])parts.push(part(0,.44,s*.78,1.5,.05,.3,DECK,M.WOOD),part(0,.22,s*.78,1.1,.44,.07,DECK,M.WOOD))
  plot.prop('picnic',u,v,vec(1.6,2.8,1.9),parts,.075,{hulls:[box(0,.4,0,1.5,.8,1.8),box(0,2.5,0,1.8,.4,1.8),box(0,1.6,0,.1,1.6,.1)]})
}
export function hoop(plot,u,v,turn){
  const [x,z]=plot.at(u,v)
  basket((kind,px,pz,size,parts,q,detail)=>plot.kit.prop(kind,px,pz,size,parts,q,detail),x,z,quat().multiplyQuaternions(plot.q,rot(0,turn)))
}
export function gnome(plot,u,v){
  plot.prop('gnome',u,v,vec(.2,.5,.2),[part(0,.16,0,.2,.32,.2,0x2f5f9a,M.PLAIN,ID,'drum'),part(0,.32,.02,.17,.17,.17,0xd9a98a,M.PLAIN,ID,'ball'),
    part(0,.46,0,.18,.24,.18,0xb4322a,M.PLAIN,ID,'cone')],.009)
}

// Water between four strips of stone. The material makes the ripples.
export function pool(plot,u,v,w=7,d=3.6){
  const q=.55,top=.3
  plot.ground(u,v,w+3.4,d+3.0,.262,0xc4bba8,M.CONCRETE,.03)
  plot.ground(u,v,w,d,.272,0x63d3e6,M.GLASS,.02)
  for(const s of [-1,1]){
    plot.ground(u,v+s*(d/2+q/2),w+2*q,q,top,0xe2ddd0,M.CONCRETE,.09)
    plot.ground(u+s*(w/2+q/2),v,q,d,top,0xe2ddd0,M.CONCRETE,.09)
  }
  plot.lay([part(w/2-.5,.5,-d/2-.1,.05,.9,.05,0xd5d8d9,M.METAL,ID,'rod'),part(w/2-1.05,.5,-d/2-.1,.05,.9,.05,0xd5d8d9,M.METAL,ID,'rod'),
    link(vec(w/2-.5,.93,-d/2-.1),vec(w/2-1.05,.93,-d/2-.1),.04,0xd5d8d9,M.METAL)],u,v)
plot.lay([part(-w/2-.3,.3,0,1.7,.07,.44,0xe9e6dc),part(-w/2-.8,.14,0,.4,.26,.4,0x9fb2ba,M.METAL)],u,v)
}
// Beds of vegetables between boards.
export function beds(plot,u,v,n=2){
  for(let i=0;i<n;i++){
    const parts=[part(0,.13,0,1.2,.26,3.2,DECK,M.WOOD),part(0,.25,0,1.06,.05,3.06,SOIL,M.BARK)]
    for(let k=0;k<5;k++)parts.push(part(0,.42,(k-2)*.6,.9,.36,.62,LEAVES[(k+i)%4],M.TREE,rot(-1.3,k,0),'leaf',.7+k*.3))
    plot.prop('planter',u+(i-(n-1)/2)*1.75,v,vec(1.2,.5,3.2),parts,.5)
  }
}

// ---- parts of a plot that belong to the structure of its house ----
// A shed in the frame of the house. It stands and falls on its own.
export function shed(x,z,k=0,color=0x7b8f86){
  const w=2.6,d=2.1,h=1.95,rise=.7,look={roof:0x54504b,trim:WHITE,ridge:0x54504b}
  const parts=[part(0,h/2,0,w,h,d,color,M.LOUVER)],hulls=[box(0,h/2,0,w,h,d)]
  for(const s of [-1,1])parts.push(part(s*(w/2-.03),h+rise/2,0,.06,rise,d,color,M.LOUVER,QUARTER[1],'gable'))
  parts[1].s.set(d,rise,.06);parts[2].s.set(d,rise,.06)
  parts.push(part(-.3,.92,d/2+.02,.95,1.75,.05,WHITE,M.WOOD),part(.75,1.2,d/2+.02,.55,.5,.05,0x6f8791,M.GLASS),fine(part(.05,.95,d/2+.06,.05,.14,.05,IRON,M.METAL)))
  for(const t of [0,2])parts.push(...turnSlope(slope({x0:-w/2-.2,x1:w/2+.2,eaveY:h-.2,eaveZ:d/2+.28,ridgeY:h+rise,look,cap:!t,rafters:false,gutter:false,thick:.06}),t).parts)
  hulls.push(box(0,h+rise*.4,0,w,rise*.8,d*.6))
  const q=QUARTER[k&3],to=vec(x,0,z)
  return member('shed',placed(parts,to,q),.34,hulls.map(a=>({p:a.p.applyQuaternion(q).add(to),s:a.s,q})),[],{hp:38})
}
// A round pool of sheet steel that stands on the lawn. Holed, it floods it.
export const roundPool=()=>({name:'Garden pool',category:'structure',members:[member('pool',[
  part(0,.6,0,5,1.2,5,0x5f9bc4,M.LOUVER,ID,'barrel'),part(0,1.13,0,5.16,.12,5.16,0xe9e6dc,M.METAL,ID,'barrel'),
  part(0,1.2,0,4.72,.02,4.72,0x63d3e6,M.GLASS,ID,'barrel'),
  ...[0,1,2,3,4,5,6,7].map(i=>part(Math.sin(i*TAU/8)*2.53,.6,Math.cos(i*TAU/8)*2.53,.16,1.2,.1,0xe9e6dc,M.METAL,rot(0,i*TAU/8))),
  link(vec(2.55,1.25,-.25),vec(3.1,0,-.3),.05,0xd5d8d9,M.METAL),link(vec(2.55,1.25,.25),vec(3.1,0,.3),.05,0xd5d8d9,M.METAL)
],6,[{p:vec(0,.6,0),s:vec(5,1.2,5),q:ID,round:true}],[],{hp:45,burst:'water'})]})

// ---- the whole plot ----
// `back` is the way from the kerb to the wall of the house, `shed` a colour.
const doorOf=f=>(f.cut-f.W/2)/2+f.fl.find(a=>a.door).x
export function homestead(plot,{form,color,mirror=0,u=0,back=8.4,shed:shedAt=0,fence='picket'}){
  const {kit,wide,deep,face}=plot,house=timberHouse(form,color,mirror),{form:f}=house
  // The front of a house may be its gable, which is then turned to the street.
  const sideways=f.porch.side?1:0,W=sideways?f.D:f.W,D=sideways?f.W:f.D,v=back+D/2,[x,z]=plot.at(u,v)
  const garage=f.garage,edge=wide/2,gate=u+(sideways?0:doorOf(f)),hand=garage||(mirror?-1:1)
  const drive=u+hand*(W/2+2.05),members=house.members.map(m=>({...m}))
  if(shedAt){
    const du=-hand*(edge-2.1)-u,dv=deep-1.9-v
    members.push(sideways?shed(-dv,-du,1,shedAt):shed(du,-dv,0,shedAt))
  }
  kit.structure({name:'House',category:'structure',x,y:FLOOR,z,yaw:(face-sideways)*TAU/4,members})
  // The floor stays when the house is gone.
  plot.ground(u,v,W-.1,D-.1,.33,0x8f7352,M.WOOD,.1)
  plot.ground(u,v,W+.16,D+.16,.3,STONE,M.PLAIN,.08)
  if(garage)plot.ground(drive,back+3.9,4.1,6.3,.28,0x9b978e,M.CONCRETE,.04)
  const until=garage?back+.8:back+5
  plot.ground(drive,until/2,3.1,until,.262,SLAB,M.CONCRETE,.03)
  const porch=f.porch.deep+.5,from=plot.walk-.1
  plot.ground(gate,(from+back-porch)/2,1.3,Math.max(.3,back-porch-from),.264,0xc2b7a2,M.CONCRETE,.034)
  letterBox(plot,drive+(drive>u?-2.1:2.1),[0x33424d,0x8f3329,0x2f5b45,0x3f4a7a][Math.floor(plot.rng()*4)])
  const line=plot.walk+.35,gaps=[[gate-.9,gate+.9],[drive-1.75,drive+1.75]].sort((a,b)=>a[0]-b[0])
  const front=fence==='picket'?picket:fence==='hedge'?hedge:null
  if(front){
    let start=-edge+.3
    for(const [a,b] of [...gaps,[edge-.3,edge]]){front(plot,start,a,{v:line});start=b}
  }
  return {x,z,u,v,W,D,drive,hand,edge,gate}
}
