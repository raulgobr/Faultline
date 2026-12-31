import {vec,rot,part,placed,link,seeded,ID,MAT as M} from './common.js'
import {inscriptions} from './labels.js'

// One car of the elevated railway: a hollow shell with open windows, benches,
// lamps and the people who ride in it. It is built upward from the top of the
// rails and forward along -Z, then moved so that its middle lies at the origin.
export const LONG=14.2,WIDE=2.86,TALL=3.8,BOGIE=4.9,GAP=.72
export const SPACING=LONG+GAP
// Height of the middle of a car above the rails.
export const MIDDLE=TALL/2
export const FLOOR=1
export const ROOF=TALL
const SILL=1.95,HEAD=2.98,EAVE=3.42
const steel=0xb7bcbd,dark=0x24292d,frame=0x565d60,seat=0xc06a2c
export const liveries=[{line:0xa2362b,shade:0x7c281f},{line:0x23657a,shade:0x1a4c5c}]
const Z90=rot(0,0,Math.PI/2)
// Doors open on the right, where the platforms are.
const DOORS=[-4.75,0,4.75],DOOR=1.36
const quarter=Math.PI/2

export const carHulls=()=>[
  {p:vec(0,(TALL+.85)/2-MIDDLE,0),s:vec(WIDE,TALL-.85,LONG-.1),q:ID,weight:8},
  {p:vec(0,.425-MIDDLE,-BOGIE),s:vec(2.05,.85,2.8),q:ID,weight:3},
  {p:vec(0,.425-MIDDLE,BOGIE),s:vec(2.05,.85,2.8),q:ID,weight:3}
]
export const carSize=()=>vec(WIDE,TALL,LONG)

function bogies(){
  const list=[]
  for(const z of [-BOGIE,BOGIE]){
    list.push(part(0,.62,z,1.9,.34,2.7,dark,M.METAL),part(0,.86,z,1.2,.2,.8,frame,M.METAL))
    for(const x of [-.75,.75])for(const e of [-.98,.98])list.push(part(x,.42,z+e,.84,.13,.84,0x6e6a64,M.METAL,Z90,'drum'))
    list.push(part(1.12,.24,z,.3,.07,.5,0x7a4c33,M.METAL))
  }
  return list
}
function underframe(){
  const list=[part(0,.93,0,WIDE-.2,.14,LONG-.3,dark,M.METAL)]
  for(const [z,l,x,w] of [[-1.9,2.1,-.65,.9],[.7,1.5,-.65,.9],[-1.2,1.7,.68,.8],[1.5,2,.68,.8]])
    list.push(part(x,.62,z,w,.5,l,0x3a4145,M.LOUVER))
  for(const e of [-1,1])list.push(part(0,.62,e*(LONG/2+GAP/2-.17),.22,.24,GAP-.02,frame,M.METAL))
  return list
}
// Stretches of wall between the doors, as [from, to] along the car.
const walls=[]
{
  let at=-LONG/2+.06
  for(const d of [...DOORS,LONG/2-.06+DOOR/2]){
    walls.push([at,d-DOOR/2])
    at=d+DOOR/2
  }
}
function sides({line},glow){
  const list=[]
  for(const side of [-1,1]){
    const x=side*(WIDE/2-.035)
    list.push(part(x,(EAVE+HEAD)/2,0,.07,EAVE-HEAD,LONG-.12,steel,M.PLAIN),
      part(x+side*.012,HEAD+.1,0,.07,.13,LONG-.14,line,M.METAL))
    for(const [a,b] of walls){
      const z=(a+b)/2,l=b-a
      list.push(part(x,(FLOOR+SILL)/2-.06,z,.07,SILL-FLOOR+.12,l,steel,M.LOUVER),
        part(x+side*.012,SILL-.2,z,.07,.2,l,line,M.METAL),
        // The lining inside, which is what the lamps light at night.
        part(x-side*.06,(FLOOR+SILL)/2,z,.03,SILL-FLOOR,l-.02,glow?0x776a55:0xc9c2b0,glow?M.GLOW:M.PLAIN))
      const panes=Math.max(1,Math.round(l/1.65))
      for(let i=0;i<=panes;i++)list.push(part(x,(SILL+HEAD)/2,a+.05+(l-.1)*i/panes,.075,HEAD-SILL,.1,steel,M.PLAIN))
      // Only the upper pane can be tilted. The large one is drawn as a gap.
      list.push(part(x,HEAD-.14,z,.03,.26,l-.08,0x7f9298,M.GLASS))
    }
  }
  return list
}
// One leaf of a door with its window. `x` is the outside of the wall.
const leaf=(x,z,{shade})=>[
  part(x,(FLOOR+SILL)/2+.02,z,.05,SILL-FLOOR+.02,DOOR/2-.02,shade,M.METAL),
  part(x,(SILL+HEAD)/2,z,.034,HEAD-SILL,DOOR/2-.2,0x7f9298,M.GLASS),
  part(x,(SILL+HEAD)/2,z-DOOR/4+.06,.05,HEAD-SILL,.1,shade,M.METAL),
  part(x,(SILL+HEAD)/2,z+DOOR/4-.06,.05,HEAD-SILL,.1,shade,M.METAL)
]
function doors(livery,side,half){
  const list=[]
  for(const d of DOORS)list.push(...leaf(side*(WIDE/2-.09),d+half*DOOR/4,livery))
  return list
}
function roof(){
  const list=[part(0,EAVE+.05,0,WIDE-.02,.12,LONG-.1,0x8f9698,M.METAL),part(0,EAVE+.17,0,WIDE-.5,.16,LONG-.16,0x858c8f,M.METAL)]
  for(const z of [-3.9,3.9])list.push(part(0,TALL-.12,z,1.7,.26,2.5,0x767d80,M.LOUVER))
  for(const z of [-1.2,1.2])list.push(part(0,TALL-.14,z,.6,.2,.6,0x5d6467,M.VENT,ID,'drum'))
  for(const x of [-1.1,1.1])list.push(part(x,EAVE+.25,0,.05,.05,LONG-1,frame,M.METAL))
  return list
}
function ends(){
  const list=[]
  for(const e of [-1,1]){
    const z=e*(LONG/2-.04)
    for(const x of [-.93,.93])list.push(part(x,(FLOOR+SILL)/2,z,.96,SILL-FLOOR,.08,steel,M.PLAIN),
      part(x,(SILL+HEAD)/2,z,.8,HEAD-SILL-.06,.03,0x3c4a50,M.GLASS),part(x*1.45,(SILL+HEAD)/2,z,.12,HEAD-SILL,.08,steel,M.METAL))
    list.push(part(0,(FLOOR+HEAD)/2-.02,z+e*.02,.84,HEAD-FLOOR,.07,0x8d9496,M.METAL),part(0,2.5,z+e*.06,.5,.7,.02,0x3c4a50,M.GLASS),
      part(0,(HEAD+EAVE)/2,z,WIDE-.04,EAVE-HEAD,.08,steel,M.PLAIN),part(0,FLOOR-.1,z+e*.08,1.7,.22,.2,dark,M.METAL))
  }
  return list
}
// What the lamps in the car shine on is bright by itself at night. The city
// outside has no light for it.
const dimmed=(color,k)=>[16,8,0].reduce((sum,bit)=>sum|Math.round((color>>bit&255)*k)<<bit,0)
const lampLit=(a,k=.34)=>a.mat===M.GLOW||a.mat===M.METAL?a:{...a,color:dimmed(a.color,k),mat:M.GLOW}
function inside(glow){
  const list=cabin(glow)
  return glow?list.map(a=>lampLit(a)):list
}
function cabin(glow){
  const list=[part(0,FLOOR,0,WIDE-.12,.07,LONG-.14,0x55585a),
    part(0,EAVE-.03,0,WIDE-.12,.04,LONG-.14,glow?0x9a8f7a:0xd3cfc4,glow?M.GLOW:M.PLAIN)]
  for(const x of [-.62,.62])list.push(part(x,EAVE-.08,0,.2,.05,LONG-1.4,0xfff0cf,M.GLOW))
  for(const [a,b] of walls.slice(1,3))for(const side of [-1,1]){
    list.push(part(side*1.08,FLOOR+.42,(a+b)/2,.48,.09,b-a-.1,seat),part(side*1.3,FLOOR+.72,(a+b)/2,.07,.5,b-a-.1,seat),
      part(side*1.12,FLOOR+.2,(a+b)/2,.36,.36,b-a-.2,0x4b5154,M.METAL))
  }
  for(const z of [-4.75,-1.6,1.6,4.75])list.push(part(0,(FLOOR+EAVE)/2,z,.045,EAVE-FLOOR,.045,0xc7ccce,M.METAL,ID,'rod'))
  return list
}

const coats=[0x2b3440,0x5b2f2c,0x6f6a5c,0x28483f,0x8a7a52,0x3b3f6a,0x9a9384,0x1f2326,0x7a3f52,0x42607a]
const skins=[0xd9a583,0xb67f5b,0x8a5a3c,0xe3b595,0x5d3a28,0xc79270]
const hairs=[0x1e1814,0x3b2a1e,0x6a4a2c,0x9a8f84,0x15120f]
// People as they are seen through a window: sitting or holding on.
export function riders(rng){
  const list=[],pick=a=>a[Math.floor(rng()*a.length)]
  let count=0
  const person=(x,z,face,standing)=>{
    count++
    const coat=pick(coats),skin=pick(skins),legs=pick([0x22262c,0x3a3f4a,0x4d4337]),tall=.94+rng()*.1
    const h=(standing?.86:.47)*tall+FLOOR,parts=[
      part(0,h+.3*tall,0,.31,.6*tall,.2,coat,M.PLAIN,ID,'trim'),part(0,h+.52*tall,0,.42,.13,.19,coat,M.PLAIN,ID,'trim'),
      part(0,h+.77*tall,-.01,.17,.24,.2,skin,M.PLAIN,ID,'ball'),part(0,h+.82*tall,.02,.19,.18,.21,pick(hairs),M.PLAIN,ID,'ball')]
    if(standing){
      for(const side of [-1,1])parts.push(part(side*.085,FLOOR+.43*tall,0,.14,.86*tall,.17,legs,M.PLAIN,ID,'trim'))
      parts.push(link(vec(.2,h+.52*tall,0),vec(.12,h+tall,-.2),.085,coat,M.PLAIN,'box'),
        link(vec(-.21,h+.54*tall,0),vec(-.22,h+.02,-.04),.085,coat,M.PLAIN,'box'))
    }else for(const side of [-1,1])parts.push(part(side*.095,h+.06,-.23,.15,.15,.48,legs),part(side*.095,FLOOR+.24,-.44,.12,.46,.13,legs),
      link(vec(side*.2,h+.5*tall,0),vec(side*.13,h+.17,-.26),.085,coat,M.PLAIN,'box'))
    list.push(...placed(parts,vec(x,0,z),rot(0,face)))
  }
  for(const [a,b] of walls.slice(1,3))for(const side of [-1,1])
    for(let z=a+.38;z<b-.2;z+=.6)if(rng()<.5)person(side*1.02,z,side*quarter,false)
  for(let i=0;i<5;i++)if(rng()<.7)person((rng()-.5)*.7,-5.6+i*2.7+rng()*1.2,rng()*6.28,true)
  return {parts:list,count}
}

// From further away: the same outline without what is inside.
function plain({line,shade},glow){
  const band=glow?[0xe8c88c,M.GLOW]:[0x2d383d,M.GLASS],list=[
    part(0,(FLOOR+SILL)/2-.03,0,WIDE,SILL-FLOOR+.06,LONG,steel,M.METAL),part(0,SILL-.16,0,WIDE+.03,.2,LONG-.1,line,M.METAL),
    part(0,(SILL+HEAD)/2,0,WIDE-.06,HEAD-SILL,LONG-.08,...band),
    part(0,(HEAD+EAVE)/2,0,WIDE,EAVE-HEAD,LONG,steel,M.METAL),part(0,EAVE+.12,0,WIDE-.2,.24,LONG-.1,0x858c8f,M.METAL),
    part(0,.55,-BOGIE,2,.7,2.8,dark,M.METAL),part(0,.55,BOGIE,2,.7,2.8,dark,M.METAL),part(0,.72,0,WIDE-.5,.5,5.6,0x3a4145,M.METAL)
  ]
  for(const d of DOORS)list.push(part(0,(FLOOR+SILL)/2,d,WIDE+.02,SILL-FLOOR,DOOR,shade,M.METAL),part(0,(SILL+HEAD)/2,d+DOOR/2+.1,WIDE,HEAD-SILL,.14,steel,M.METAL),
    part(0,(SILL+HEAD)/2,d-DOOR/2-.1,WIDE,HEAD-SILL,.14,steel,M.METAL))
  for(const z of [-3.9,3.9])list.push(part(0,TALL-.12,z,1.7,.26,2.5,0x767d80,M.LOUVER))
  return list
}
const lamp=(x,y,z,w,h,color)=>part(x,y,z,w,h,.05,color,M.GLOW)
const down=vec(0,-MIDDLE,0),lowered=parts=>placed(parts,down)
const sign=(text,x,y,z,w,h,q)=>Object.assign(part(x,y,z,w,h,.016,0xffd08a,M.SIGN,q,'box',inscriptions.indexOf(text)),{cosmetic:true})

const shells=new Map()
// What all cars of one livery share, by day and by night.
export function carShell(livery,glow){
  const key=livery*2+Number(glow)
  if(!shells.has(key)){
    const l=liveries[livery]
    const shell=[...bogies(),...underframe(),...sides(l,glow),...doors(l,-1,-1),...doors(l,-1,1),...roof(),...ends()]
    for(const side of [-1,1])shell.push(sign('LOOP LINE',side*(WIDE/2+.02),3.24,2.4,1.9,.24,rot(0,side*quarter)))
    shells.set(key,{shell:lowered([...shell,...inside(glow)]),plain:lowered(plain(l,glow)),
      leaves:[lowered(doors(l,1,-1)),lowered(doors(l,1,1))],
      front:lowered([lamp(-.95,1.45,-LONG/2-.05,.26,.2,0xfff3d2),lamp(.95,1.45,-LONG/2-.05,.26,.2,0xfff3d2),
        lamp(0,3.2,-LONG/2-.02,1.3,.2,0x33302a),sign('LOOP LINE',0,3.2,-LONG/2-.06,1.2,.17,rot(0,Math.PI))]),
      rear:lowered([lamp(-1.05,1.42,LONG/2+.05,.2,.16,0xff2a14),lamp(1.05,1.42,LONG/2+.05,.2,.16,0xff2a14)])})
  }
  return shells.get(key)
}
export const carRiders=seed=>{
  const {parts,count}=riders(seeded(seed)),seated=lowered(parts)
  return {parts:seated,lit:seated.map(a=>lampLit(a,.2)),count}
}
