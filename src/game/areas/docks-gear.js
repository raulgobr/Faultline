// Machines and loose things of the harbour. Everything here is a prop: one body
// that goes flying in one piece. Long things lie along Z, their front at -Z.
import {ID,MAT as M,TAU,link,part,placed,rot,vec} from '../common.js'
import {cabShapes} from '../automotive-cab.js'
import {BOX,container,stack} from './docks-stacks.js'
import {TOP} from './docks-plan.js'

const OCHRE=0xb98a2f,DARK=0x2e3437,STEEL=0x8b8f8d,RUST=0x4a2c1c,PALE=0xb7b2a4,GLASS=0x16242c
const axle=rot(0,0,TAU/4),half=TAU/4
const box=(x,y,z,w,h,d,color,mat=M.METAL,q=ID,shape='box')=>part(x,y,z,w,h,d,color,mat,q,shape)
const hull=(x,y,z,w,h,d,weight)=>({p:vec(x,y,z),s:vec(w,h,d),q:ID,weight})
const wheel=(x,z,r,w,color=0x17181a,mat=M.TIRE)=>[box(x,r,z,r*2,w,r*2,color,mat,axle,'drum'),
  box(x+Math.sign(x)*(w*.5+.01),r,z,r*1.05,.03,r*1.05,mat===M.TIRE?0x8f9190:color,M.METAL,axle,'drum')]
const paint=a=>Object.assign(a,{cosmetic:true})

function stand(kit,kind,x,z,[w,h,d],mass,parts,{q=ID,hulls,detail,floor=TOP}={}){
  const o=kit.prop(kind,x,z,vec(w,h,d),parts,q,detail??null,floor)
  o.mass=mass
  if(hulls)o.hulls=placed(hulls,vec(0,-h*.5,0))
  return o
}

const FLAT=1.18
export function wagon(kit,x,z){
  const parts=[box(0,.98,0,2.46,.26,13.2,RUST),box(0,.84,0,.5,.5,12.4,RUST)]
  for(const s of [-1,1]){
    parts.push(box(s*1.2,.94,0,.14,.44,12.9,0x5b3a26),box(0,.62,s*4.7,1.96,.3,2.5,DARK))
    for(const z of [s*4.7-.92,s*4.7+.92])parts.push(box(0,.46,z,.9,1.6,.9,0x6d675f,M.METAL,axle,'drum'))
    for(const x of [-.86,.86])parts.push(box(x,1,s*6.85,.36,.5,.36,DARK,M.METAL,rot(half),'drum'))
  }
  const o=stand(kit,'wagon',x,z,[2.6,FLAT,13.9],18,parts,{floor:TOP+.03})
  o.hold=40
  o.floor=TOP+.03+FLAT
  return o
}
// A shunting engine: a cab between two bonnets, in the colours of the port.
export function shunter(kit,x,z){
  const parts=[box(0,1.05,0,2.7,.5,8.8,DARK),box(0,2.1,-2.5,1.9,1.6,3.5,0x8f4128),box(0,1.95,2.9,1.9,1.3,2.6,0x8f4128),
    box(0,2.75,.55,2.6,2.9,2.1,0x8f4128),box(0,4.25,.55,2.9,.16,2.5,PALE),box(0,3.35,.55,2.64,.95,1.7,GLASS,M.GLASS),
    box(0,3.35,.55,2.2,.95,2.14,GLASS,M.GLASS),box(.5,3.2,-2.9,.26,.7,.26,DARK,M.METAL,ID,'drum')]
  for(const s of [-1,1]){
    parts.push(box(0,.85,s*4.42,2.7,.9,.12,OCHRE,M.STRIPE),box(s*.8,1.4,-4.45,.3,.3,.06,0xffe2ae,M.GLOW))
    for(const at of [-2.6,0,2.6])parts.push(box(s*.76,.52,at,1.02,.16,1.02,0x6d675f,M.METAL,axle,'drum'))
    parts.push(paint(kit.sign('IRONSIDE',s*.965,2.1,-2.5,2.7,.62,0xd8d2c2,rot(0,s*half))))
  }
  return stand(kit,'shunter',x,z,[2.8,4.3,9.2],44,parts,{hulls:[hull(0,1.6,0,2.7,2.3,8.9,3),hull(0,3.4,.55,2.6,1.7,2.1,1)]})
}

// The tractor of a lorry uses the cab of the fuel tankers, see automotive-truck.js.
let cab=null
function tractor(color){
  cab??=cabShapes()
  const parts=[],piece=(name,color,mat,param=0)=>{
    const {p,s}=cab['truck'+name].box
    parts.push(part(p[0],p[1],p[2]+2.3,...s,color,mat,ID,'truck'+name,param))
  }
  piece('Cab',color,M.CAB)
  piece('Glass',0x15232c,M.GLASS,2)
  piece('Trim',0x14171b,M.PLAIN)
  piece('Bright',0x9c9d9a,M.METAL)
  parts.push(box(0,.84,.6,1.2,.4,6.2,DARK),box(0,1.2,2.2,1.5,.16,1.3,STEEL,M.METAL,ID,'drum'))
  for(const s of [-1,1]){
    for(const z of [-1.07,1.7,2.85])parts.push(...wheel(s*1.02,z,.51,.3))
    parts.push(box(s*.95,.75,.35,.5,.5,1.2,STEEL,M.METAL,rot(half),'drum'))
  }
  return parts
}
const liveries=[0x8c3a2a,0x31566d,0xb4b0a4,0x45604a,0xa67a2e]
// A lorry with its trailer, and a box on top or not.
export function lorry(kit,x,z,turn=0,{loaded=true,color=null}={}){
  const {rng}=kit,q=rot(0,turn*half),ahead=vec(0,0,-7.4).applyQuaternion(q)
  const livery=color??liveries[Math.floor(rng()*liveries.length)]
  const front=stand(kit,'lorry',x+ahead.x,z+ahead.z,[2.5,3.2,6.6],8.4,tractor(livery),{q,hulls:[hull(0,1.95,-1.9,2.4,2.4,2.4,2),hull(0,.72,0,2.2,.8,6.2,2)]})
  const parts=[box(0,1.22,.6,2.44,.2,12.3,DARK)]
  for(const s of [-1,1]){
    parts.push(box(s*.55,.98,.6,.2,.44,12.2,0x59402c),box(s*.8,.55,-3.1,.14,1.1,.2,STEEL))
    for(const z of [3,4.3,5.6])parts.push(...wheel(s*1,z,.5,.34))
    parts.push(box(s*.9,.9,6.75,.4,.14,.06,0xc62a18,M.GLOW))
  }
  parts.push(box(0,.72,6.7,2.3,.14,.12,STEEL))
  const bed=stand(kit,'trailer',x,z,[2.5,1.32,13.4],6.2,parts,{q})
  bed.hold=front.hold=12
  if(loaded)bed.above=stack(kit,x+vec(0,0,.6).applyQuaternion(q).x,z+vec(0,0,.6).applyQuaternion(q).z,[container(kit)],1-turn%2,TOP+1.32)
  return bed
}

// Straddle carriers walk over the stacks on eight legs of wheels, twelve metres high.
export function straddler(kit,x,z,turn=0,full=true){
  const parts=[],hulls=[]
  for(const s of [-1,1]){
    parts.push(box(s*2.25,1.75,0,.62,.8,9.6,OCHRE),box(s*2.25,11.4,0,.6,.9,9,OCHRE))
    hulls.push(hull(s*2.25,1.1,0,.7,2.2,9.6,3),hull(s*2.25,11.4,0,.6,.9,9,1))
    for(const d of [-3.6,3.6]){
      parts.push(box(s*2.25,6.6,d,.62,9,.72,OCHRE))
      hulls.push(hull(s*2.25,6.6,d,.62,9,.72,1))
    }
    for(const d of [-3.9,-1.4,1.4,3.9])parts.push(...wheel(s*2.25,d,.78,.52))
    parts.push(paint(kit.sign('IRONSIDE',s*2.57,1.78,0,4.4,.6,DARK,rot(0,s*half))))
  }
  for(const d of [-3.6,3.6])parts.push(box(0,11.5,d,4.6,.7,.7,OCHRE))
  parts.push(box(0,12.3,1.2,4.9,1.2,3.6,DARK,M.LOUVER),box(1.5,10.1,-4.7,1.9,2,1.7,PALE),
    box(1.5,10.2,-5.56,1.6,1.4,.06,GLASS,M.GLASS),box(.53,10.2,-4.7,.06,1.4,1.4,GLASS,M.GLASS),box(2.46,10.2,-4.7,.06,1.4,1.4,GLASS,M.GLASS))
  hulls.push(hull(0,12.2,1.2,4.9,1.3,3.6,2),hull(1.5,10.1,-4.7,1.9,2,1.7,.4))
  const low=full?4.2:7.4
  parts.push(box(0,low+BOX.high+.35,0,1.1,.4,11.4,DARK),box(0,low+BOX.high+.8,0,3.7,.5,1.2,DARK))
  for(const s of [-1,1])for(const d of [-.4,.4])parts.push(link(vec(s*1.6,low+BOX.high+.9,d),vec(s*1.6,11.2,d),.07,DARK,M.METAL))
  if(full){
    parts.push(...placed(container(kit).parts,vec(0,low+BOX.high*.5,0),rot(0,half)))
    hulls.push(hull(0,low+BOX.high*.5,0,2.44,BOX.high,12.1,2))
  }
  const o=stand(kit,'straddler',x,z,[5.2,12.9,12.2],full?74:62,parts,{q:rot(0,turn*half),hulls})
  o.hold=60
  return o
}
// A reach stacker holds a box out in front of its cab with one long arm.
export function stacker(kit,x,z,turn=0,full=false){
  const lift=full?3.4:2.2,parts=[box(0,1.35,.8,2.6,.9,6.6,0x9c3f28),box(0,2.1,3.3,2.7,1.3,1.8,0x9c3f28),box(0,2.75,1,1.5,1.7,1.7,PALE),
    box(0,2.95,1,1.54,.95,1.4,GLASS,M.GLASS),box(0,3.65,1,1.7,.12,2,DARK),link(vec(0,2.7,3.6),vec(0,lift+3.3,-4.9),.62,0x9c3f28,M.METAL,'box'),
    link(vec(.0,1.6,-1.6),vec(0,lift+1.9,-2.4),.3,STEEL,M.METAL,'rod'),box(0,lift+2.75,-5.1,11.6,.42,.5,OCHRE),box(0,lift+2.95,-5.1,3,.6,1.1,DARK)]
  const hulls=[hull(0,1.7,1,2.7,1.9,6.6,5),hull(0,2.9,1,1.5,1.6,1.8,.5),hull(0,lift+2.75,-5.1,11.6,.6,.8,.7)]
  for(const s of [-1,1]){
    for(const w of [.95,1.65])parts.push(...wheel(s*w,-1.6,.86,.6))
    parts.push(...wheel(s*1.2,3.4,.78,.55),box(s*5.4,lift+2.5,-5.1,.3,.5,2.4,OCHRE))
  }
  if(full){
    parts.push(...placed(container(kit).parts,vec(0,lift+1.15,-5.1)))
    hulls.push(hull(0,lift+1.15,-5.1,12.1,BOX.high,2.44,2))
  }
  const o=stand(kit,'stacker',x,z,[12.1,lift+3.3,12.4],full?86:70,parts,{q:rot(0,turn*half),hulls})
  o.hold=60
  return o
}
export function forklift(kit,x,z,yaw=0,loaded=true){
  const parts=[box(0,.75,.35,1.15,.8,1.9,OCHRE),box(0,1.25,1.05,1.1,.7,.6,DARK),box(0,2.12,.3,1.1,.07,1.3,DARK),box(0,.18,-1.35,.9,.07,1.1,STEEL)]
  for(const s of [-1,1]){
    parts.push(box(s*.42,1.25,-.75,.1,2.3,.12,DARK),box(s*.5,1.65,.85,.06,.95,.06,DARK),box(s*.5,1.65,-.25,.06,.95,.06,DARK),
      ...wheel(s*.5,-.45,.3,.24),...wheel(s*.5,1,.24,.2))
  }
  if(loaded)parts.push(...pallet(0,.22,-1.45,2))
  return stand(kit,'forklift',x,z,[1.25,2.3,3.2],2.9,parts,{q:rot(0,yaw),hulls:[hull(0,.8,.4,1.15,1.3,1.9,4),hull(0,1.1,-.9,1,2,1.3,1)]})
}

const wood=0x86694a,card=[0x9a7a52,0xb7b0a0,0x566a72,0x7d5a3a]
// One pallet with `rows` layers of goods on it.
function pallet(x,y,z,rows,kind=0){
  const out=[box(x,y+.07,z,1.2,.14,1,wood,M.WOOD)]
  for(let i=0;i<rows;i++)out.push(box(x+(i%2)*.03,y+.36+i*.44,z,1.12-(i%2)*.06,.42,.94,card[(kind+i*(kind%2))%4],kind===2?M.PLAIN:M.WOOD))
  return out
}
export function pallets(kit,x,z,rows,kind=0,yaw=0,floor=TOP){
  const h=.15+rows*.44
  return stand(kit,'crate',x,z,[1.2,h,1],.12+rows*.16,pallet(0,0,0,rows,kind),{q:rot(0,yaw),floor})
}
export function barrels(kit,x,z,yaw=0){
  const parts=[box(0,.07,0,1.24,.14,1.24,wood,M.WOOD)]
  for(let i=0;i<4;i++)parts.push(box((i%2-.5)*.6,.58,(i>>1)*.6-.3,.57,.87,.57,[0x35566b,0x7e3a26,0x35566b,0xa8842f][i],M.METAL,ID,'drum'))
  return stand(kit,'barrel',x,z,[1.24,1.02,1.24],.72,parts,{q:rot(0,yaw)})
}
// Cable drums lie on their side or stand on end, as tall as a man.
export function reel(kit,x,z,yaw=0){
  const on=rot(0,yaw).multiply(axle),parts=[-1,1].map(s=>part(0,.95,0,1.9,.1,1.9,wood,M.WOOD,on,'barrel')).map((a,i)=>({...a,p:vec(i?.55:-.55,0,0).applyQuaternion(rot(0,yaw)).setY(.95)}))
  parts.push(part(0,.95,0,1.35,1,1.35,0x23272a,M.PLAIN,on,'barrel'))
  return stand(kit,'reel',x,z,[1.5,1.9,1.5],1.9,parts)
}
// Cast iron, sunk into the quay. It takes more than a car to pull one out.
export function bollard(kit,x,z){
  const parts=[box(0,.08,0,1,.16,1,0x494b4a,M.METAL,ID,'drum'),box(0,.42,0,.46,.6,.46,0x2c3033,M.METAL,ID,'drum'),
    box(.08,.78,0,.78,.24,.62,0x2c3033,M.METAL,ID,'trim'),paint(box(0,.6,0,.48,.12,.48,0xc39a33,M.METAL,ID,'drum'))]
  const o=stand(kit,'bollard',x,z,[.8,.9,.7],1.1,parts)
  o.hold=70
  return o
}
// Concrete blocks with a stripe that keep the lorries on their lane.
export function barrier(kit,x,z,turn=0){
  const parts=[box(0,.2,0,.62,.4,2.4,0xa9a59b,M.CONCRETE),box(0,.6,0,.34,.5,2.4,0xa9a59b,M.CONCRETE),paint(box(0,.62,0,.36,.2,1.2,OCHRE,M.STRIPE))]
  return stand(kit,'barrier',x,z,[.62,.86,2.4],2.1,parts,{q:rot(0,turn*half)})
}
// Fish boxes with ice, and the counters of the stalls.
export function fishBoxes(kit,x,z,yaw=0,rows=3){
  const parts=[]
  for(let i=0;i<rows;i++)parts.push(box((i%2)*.05,.13+i*.26,0,.86,.25,.56,[0x4d7f93,0x9fb0b2,0xc2662f][i%3],M.PLAIN))
  parts.push(box(0,rows*.26+.02,0,.74,.05,.46,0xd9e2e4,M.PLAIN))
  return stand(kit,'crate',x,z,[.9,rows*.26+.05,.6],.05+rows*.03,parts,{q:rot(0,yaw)})
}
export function stall(kit,x,z,turn=0,color=0x39738a){
  const parts=[box(0,.45,0,3.3,.9,1.1,0x8f9ca0,M.LOUVER),box(0,.96,-.05,3.4,.1,1.3,0xb9c3c5,M.METAL,rot(-.12)),box(0,2.55,.2,3.9,.08,2.5,color,M.PLAIN,rot(.16))]
  for(const s of [-1,1]){
    parts.push(box(s*1.75,1.35,-.75,.07,2.7,.07,STEEL),box(s*1.75,1.2,1.1,.07,2.4,.07,STEEL))
    for(const d of [-1.1,-.36,.38,1.12])parts.push(paint(box(d+s*.0,1.04+(s>0?.02:0),s*.26-.04,.6,.12,.42,s>0?0xa7b6bb:0xb8785c,M.PLAIN,rot(-.12))))
    parts.push(paint(box(s*.98,2.56,.2,.97,.085,2.51,0xd6d2c4,M.PLAIN,rot(.16))))
  }
  return stand(kit,'stall',x,z,[3.9,2.75,2.5],.42,parts,{q:rot(0,turn*half),hulls:[hull(0,.5,0,3.4,1,1.2,4),hull(0,2.55,.2,3.9,.2,2.5,1)]})
}
