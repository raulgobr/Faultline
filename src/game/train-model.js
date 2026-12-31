import {vec,rot,part,placed,link,seeded,ID,MAT as M} from './common.js'
import {inscriptions} from './labels.js'
import {CAR,NOOK,WALL,shaped} from './rail-shapes.js'

// One car of the elevated railway: a hollow shell with open windows, benches,
// lamps and the people who ride in it. It is built upward from the top of the
// rails and forward along -Z, then moved so that its middle lies at the origin.
// Its pieces are baked models, see rail-shapes.js.
export const {LONG,WIDE,TALL,BOGIE}=CAR
export const GAP=.72
export const SPACING=LONG+GAP
// Height of the middle of a car above the rails.
export const MIDDLE=TALL/2
export const {FLOOR}=CAR
export const ROOF=TALL
const {SILL,HEAD,EAVE,DOOR}=CAR
// Brake dust has made one brown of all iron below the floor.
const steel=0xb7bcbd,dark=0x24292d,seat=0xc06a2c,dust=0x43342b
export const liveries=[{line:0xa2362b,shade:0x7c281f},{line:0x23657a,shade:0x1a4c5c}]
const HALF=rot(0,Math.PI)
// Doors open on the right, where the platforms are.
const DOORS=[-4.75,0,4.75]
const quarter=Math.PI/2

export const carHulls=()=>[
  {p:vec(0,(TALL+.85)/2-MIDDLE,0),s:vec(WIDE,TALL-.85,LONG-.1),q:ID,weight:8},
  {p:vec(0,.425-MIDDLE,-BOGIE),s:vec(2.05,.85,2.8),q:ID,weight:3},
  {p:vec(0,.425-MIDDLE,BOGIE),s:vec(2.05,.85,2.8),q:ID,weight:3}
]
export const carSize=()=>vec(WIDE,TALL,LONG)

// Every piece looks the same after half a turn, so those of the left side are the ones
// of the right side turned round.
const turnTo=side=>side<0?HALF:ID
// Middles of the stretches of wall between the doors, and of the short ones at the ends.
const WALLS=[-2.375,2.375],NOOKS=[-1,1].map(e=>e*(LONG/2-.06-NOOK/2))
const below=()=>[...[-1,1].map(e=>shaped('carBogie',0,0,e*BOGIE,dust,{q:turnTo(e)})),shaped('carBelly',0,0,0,dust)]
const pane=(x,y,z,h,l)=>part(x,y,z,.012,h,l,0x7f9298,M.GLASS)
// Glass is not seen through here, so only the vent above the bar of a window has any.
// Below it one looks at the people and the seats.
const vent=(x,z,l)=>pane(x,2.815,z,.24,l)
function sides({line}){
  const list=[]
  for(const side of [-1,1]){
    const q=turnTo(side),x=side*(WIDE/2-.03)
    for(const z of WALLS){
      list.push(shaped('carWall',0,0,z,line,{q}))
      for(const e of [-1,1])list.push(vent(x,z+e*.815,1.46))
    }
    for(const z of NOOKS)list.push(shaped('carNook',0,0,z,line,{q}),vent(x,z,1.31))
    for(const z of DOORS)list.push(shaped('carDoorway',0,0,z,line,{q}))
  }
  return list
}
// One half of a door with its window, on the outside of the wall at `x`.
function doors({shade},side,half){
  const x=side*(WIDE/2-.045),q=turnTo(side)
  return DOORS.flatMap(d=>{
    const z=d+half*DOOR/4
    return [shaped('carLeaf',x,0,z,shade,{q}),pane(x-side*.02,2.42,z,.84,.4)]
  })
}
const roof=({line})=>[-1,1].map(e=>shaped('carRoof',0,0,e*(LONG-.1)/4,line,{q:turnTo(e)}))
// The walls to the next car. The first one of a train looks ahead.
const ends=({line})=>[-1,1].flatMap(e=>[shaped('carEnd',0,0,e*(LONG/2-.03),line,{q:e<0?HALF:ID}),
  ...[-.9,.9].map(x=>part(x,2.47,e*(LONG/2-.055),.66,.84,.012,0x3c4a50,M.GLASS))])
// What the lamps in the car shine on is bright by itself at night. The city
// outside has no light for it.
const dimmed=(color,k)=>[16,8,0].reduce((sum,bit)=>sum|Math.round((color>>bit&255)*k)<<bit,0)
const lampLit=(a,k=.34)=>a.mat===M.GLOW||a.mat===M.METAL?a:{...a,color:dimmed(a.color,k),mat:M.GLOW}
function inside(glow){
  const list=cabin(glow)
  return glow?list.map(a=>lampLit(a)):list
}
function cabin(glow){
  const list=[part(0,FLOOR,0,WIDE-.12,.05,LONG-.14,0x55585a),
    part(0,EAVE-.03,0,WIDE-.42,.04,LONG-.14,glow?0x9a8f7a:0xd3cfc4,glow?M.GLOW:M.PLAIN)]
  // The lamps shine on the lining, so by night it is bright by itself.
  const cream=glow?0x776a55:0xc9c2b0,plain={mat:M.PLAIN},wall={mat:glow?M.GLOW:M.PLAIN}
  for(const x of [-.62,.62])list.push(part(x,EAVE-.08,0,.2,.05,LONG-1.4,0xfff0cf,M.GLOW))
  for(const side of [-1,1]){
    const q=turnTo(side)
    for(const z of WALLS)list.push(shaped('carLining',0,0,z,cream,{q,...wall}),shaped('carBench',0,0,z,seat,{q,...plain}))
    for(const z of NOOKS)list.push(shaped('carShort',0,0,z,cream,{q,...wall}))
  }
  list.push(shaped('carBars',0,0,0,0xc7ccce))
  return list
}

// From where to where along the car people sit.
const BENCHES=WALLS.map(z=>[z-WALL/2,z+WALL/2])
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
  for(const [a,b] of BENCHES)for(const side of [-1,1])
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
const lamp=(x,y,z,w,h,color)=>part(x,y,z,w,h,.03,color,M.GLOW,ID,'ball')
const down=vec(0,-MIDDLE,0),lowered=parts=>placed(parts,down)
const sign=(text,x,y,z,w,h,q)=>Object.assign(part(x,y,z,w,h,.016,0xffd08a,M.SIGN,q,'box',inscriptions.indexOf(text)),{cosmetic:true})

const shells=new Map()
// What all cars of one livery share, by day and by night.
export function carShell(livery,glow){
  const key=livery*2+Number(glow)
  if(!shells.has(key)){
    const l=liveries[livery]
    const shell=[...below(),...sides(l),...doors(l,-1,-1),...doors(l,-1,1),...roof(l),...ends(l)]
    for(const side of [-1,1])shell.push(sign('LOOP LINE',side*(WIDE/2+.013),3.12,2.4,1.15,.13,rot(0,side*quarter)))
    shells.set(key,{shell:lowered([...shell,...inside(glow)]),plain:lowered(plain(l,glow)),
      leaves:[lowered(doors(l,1,-1)),lowered(doors(l,1,1))],
      front:lowered([lamp(-.95,1.45,-LONG/2+.004,.15,.15,0xfff3d2),lamp(.95,1.45,-LONG/2+.004,.15,.15,0xfff3d2),
        sign('LOOP LINE',0,3.2,-LONG/2+.018,1.2,.17,HALF)]),
      rear:lowered([-1,1].flatMap(s=>[lamp(s*1.135,1.5,LONG/2-.006,.075,.075,0xff2a14),lamp(s*1.12,3.2,LONG/2-.003,.075,.075,0xff2a14)]))})
  }
  return shells.get(key)
}
export const carRiders=seed=>{
  const {parts,count}=riders(seeded(seed)),seated=lowered(parts)
  return {parts:seated,lit:seated.map(a=>lampLit(a,.2)),count}
}
