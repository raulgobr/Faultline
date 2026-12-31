import {vec,rot,part,placed,link,quat,ID,TAU,MAT as M} from '../common.js'
import {basket} from '../northbank-parks.js'
import {timberHouse} from './hills-houses.js'
import {QUARTER,WHITE,STONE,box,member} from './hills-carpentry.js'
import {PICKET} from './hills-shapes.js'
import {FAR_PLANT} from '../greens.js'

// A plot of Fernhill: the house, its drive and path, and the garden around it.
// Its own frame starts at the kerb: u runs along the street, v away from it.
export const PAVEMENT=4.6         // from the kerb to the front gardens, see ground.js
export const FLOOR=.22            // height of the pavement
const SLAB=0xb7b1a5,DECK=0x9b7c58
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
  if(long<2.2)return
  for(let i=0;i<n;i++){
    const t=from+(i+.5)*(to-from)/n
    make(side===null?t:side,side===null?v:t,long/n,side===null?0:TAU/4)
  }
}
// The gate to the path hangs on the fence that begins behind it, wide open.
const GATE={w:1.6,h:1,d:.1},OPEN=1.79
const gateAt=(x,z=.03)=>part(x+Math.cos(OPEN)*GATE.w/2,GATE.h/2,z-Math.sin(OPEN)*GATE.w/2,GATE.w,GATE.h,GATE.d,WHITE,M.PLAIN,rot(0,OPEN),'hillGate')
export function picket(plot,from,to,{v,side=null,gate=null}){
  run(plot,from,to,12,(u,w,long,turn)=>{
    const n=Math.max(1,Math.round(long/PICKET.w)),s=long/n
    const parts=Array.from({length:n},(_,i)=>part((i+.5)*s-long/2,PICKET.h/2,0,s,PICKET.h,PICKET.d,WHITE,M.PLAIN,ID,'pickets'))
    if(gate!==null&&Math.abs(u-long/2-gate)<.05)parts.push(gateAt(-long/2))
    plot.prop('fence',u,w,vec(long-.05,PICKET.h,.1),parts,.011*long,{turn})
  },side,v)
}
export function boards(plot,from,to,{v,side=null,color=0x8d7355}){
  run(plot,from,to,9,(u,w,long,turn)=>plot.prop('fence',u,w,vec(long-.05,1.8,.14),[part(0,.92,0,long,1.84,.15,color,M.WOOD,ID,'hillPlanks')],.022*long,{turn}),side,v)
}
const TURNED=rot(0,Math.PI)
export function hedge(plot,from,to,{v,side=null,high=1.1,gate=null}){
  run(plot,from,to,15,(u,w,long,turn)=>{
    const n=Math.max(3,Math.round(long/.95)),s=long/n
    const parts=[part(0,high*.42,0,long*.96,high*.5,.34,0x3c4a2c,M.BARK)]
    if(gate!==null&&Math.abs(u-long/2-gate)<.05)parts.push(gateAt(-long/2),part(-long/2,.55,.03,.11,1.1,.11,WHITE))
    for(let i=0;i<n;i++)parts.push(part((i+.5-n/2)*s,high*.5,0,s,high,.72,LEAVES[(i*3+Math.floor(Math.abs(u+w)))%4],M.GRASS,i%2?TURNED:ID,'hedgerow',FAR_PLANT))
    plot.prop('hedge',u,w,vec(long-.1,high,.7),parts,.03*long,{turn})
  },side,v)
}

// ---- what stands in a garden ----
export function letterBox(plot,u,color=0x33424d){
  plot.prop('mailbox',u,Math.min(1.05,plot.walk-.5),vec(.24,1.2,.5),[part(0,.6,0,.24,1.2,.5,color,M.METAL,ID,'hillMail')],.018)
}
// A frame for swings: two leaning pairs of legs, a bar, two seats on chains.
export function swings(plot,u,v,turn=0,color=0xb9472f){
  plot.prop('swing',u,v,vec(3.7,2.24,1.9),[part(0,1.12,0,3.7,2.24,1.9,color,M.METAL,ID,'hillSwings')],.07,
    {turn,hulls:[box(-1.72,1.1,0,.2,2.2,1.5),box(1.72,1.1,0,.2,2.2,1.5),box(0,2.2,0,3.4,.1,.1)]})
}
export function trampoline(plot,u,v){
  plot.prop('trampoline',u,v,vec(3.7,2.55,3.7),[part(0,1.275,0,3.7,2.55,3.7,0x2f6fa8,M.PLAIN,ID,'hillTramp')],.085,
    {hulls:[box(0,.86,0,3.4,.16,3.4),box(-1.7,1.2,0,.1,2.4,.1),box(1.7,1.2,0,.1,2.4,.1),box(0,1.2,-1.7,.1,2.4,.1),box(0,1.2,1.7,.1,2.4,.1)]})
}
export function lounger(plot,u,v,turn,color){
  plot.prop('lounger',u,v,vec(.7,.72,1.9),[part(0,.36,0,.7,.72,1.9,color,M.PLAIN,ID,'hillLounger')],.012,{turn})
}
// A table with benches and a parasol over it.
export function dining(plot,u,v,color){
  plot.prop('picnic',u,v,vec(1.6,2.8,1.9),[part(0,1.4,0,1.6,2.8,1.9,color,M.PLAIN,ID,'hillPicnic')],.075,
    {hulls:[box(0,.4,0,1.5,.8,1.8),box(0,2.5,0,1.8,.4,1.8),box(0,1.6,0,.1,1.6,.1)]})
}
export function hoop(plot,u,v,turn){
  const [x,z]=plot.at(u,v)
  basket((kind,px,pz,size,parts,q,detail)=>plot.kit.prop(kind,px,pz,size,parts,q,detail),x,z,quat().multiplyQuaternions(plot.q,rot(0,turn)))
}
export function gnome(plot,u,v){
  plot.prop('gnome',u,v,vec(.2,.5,.2),[part(0,.25,0,.2,.5,.2,0x2f5f9a,M.PLAIN,ID,'hillGnome')],.009)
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
export function beds(plot,u,v,n=1){
  for(let i=0;i<n;i++)plot.prop('planter',u+(i-(n-1)/2)*1.75,v,vec(1.2,.5,3.2),[part(0,.25,0,1.2,.5,3.2,DECK,M.WOOD,ID,'hillBed')],.5)
}

// ---- parts of a plot that belong to the structure of its house ----
// A shed in the frame of the house. It stands and falls on its own.
export function shed(x,z,k=0,color=0x7b8f86){
  const w=2.6,d=2.1,h=1.95,rise=.7,q=QUARTER[k&3],to=vec(x,0,z)
  const parts=[part(0,h/2,0,w,h,d,color,M.LOUVER,ID,'hillShed')],hulls=[box(0,h/2,0,w,h,d),box(0,h+rise*.4,0,w,rise*.8,d*.6)]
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
    for(const [a,b] of [...gaps,[edge-.3,edge]]){front(plot,start,a,{v:line,gate:gate+.9});start=b}
  }
  return {x,z,u,v,W,D,drive,hand,edge,gate}
}
