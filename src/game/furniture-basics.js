import {rot,seededChoice as pick,MAT as M,TAU} from './common.js'
import {ROOM,STOCK} from './room-kinds.js'
import {shelfModel,cupboardModel,kitchenModel,PLANTS,POTS} from './furniture-rich.js'

// Pieces that several kinds of rooms share. Each works in the frame that the
// room has set: +z is the front, y=0 the floor. Against a wall z=0 is the wall.
const LEAVES=[0x657766,0x72806a,0x5c6e61,0x7c8a5c]
const POTTERY=[0xe4e0d6,0x3b3e40,0xb0714d,0x8f9a94]

// Near by, one model with leaves of its own stands for the pot and all cards.
export function plant(k,rng,high=1.5){
  const pot=k.model('potted',0,0,0,pick(rng,POTTERY),{wide:.8+high*.2,high:.8+high*.14,deep:.8+high*.2,variant:1}),first=k.parts.length
  const base=.32+high*.04,tall=high>1,n=tall?7:3,size=tall?.62:high*.62
  if(tall)for(let i=0;i<3;i++){
    const a=i*2.2+rng()*2
    k.put('rod',Math.sin(a)*.05,base+high*.24,Math.cos(a)*.05,.02,high*.5,.02,0x6b563f,M.PLAIN,0,rot(Math.cos(a)*.13,0,-Math.sin(a)*.13))
  }
  for(let i=0;i<n;i++){
    const a=i*2.4+rng(),r=tall?.17:high*.1,up=tall?high*(.30+.55*i/n):high*(.32+.12*i)
    k.put('leaf',Math.sin(a)*r,base+up,Math.cos(a)*r,size*(.85+rng()*.3),size*.8,size*(.85+rng()*.3),pick(rng,LEAVES),M.TREE,.5+rng()*1.4,rot(-.5+rng()*.6,a*1.7,0))
  }
  // Chosen by the place, so that the dice fall as before.
  const kinds=tall?PLANTS:POTS
  pot.rich=kinds[Math.floor(Math.abs(pot.p.x*7.3+pot.p.z*3.1))%kinds.length]
  for(const a of k.parts.slice(first))k.inside(pot.rich,a)
}
export const loosePlant=(k,rng,high)=>k.free(.4,high,.4,()=>plant(k,rng,high))
// Shelves full of things. The shader draws boards and contents.
export function shelf(k,w,h,d,color,stock,seed=0){
  return k.near(shelfModel(stock,h),k.box(ROOM.SHELF,0,h/2+.012,d/2+.005,w,h,d,color,stock+16*(seed%16)))
}
export function picture(k,y,w,h,seed,frame=0x2b2724){
  k.near('framed',k.box(ROOM.PICTURE,0,y,.018,w,h,.03,frame,seed%64))
}
// Cupboards with doors. Variant counts the doors.
export function cupboard(k,w,h,d,color,doors=2,y=0){
  return k.near(cupboardModel(doors,h),k.box(ROOM.CABINET,0,y+h/2+.012,d/2+.004,w,h,d,color,doors))
}
export function rug(k,w,d,color,seed){k.box(ROOM.RUG,0,.017,0,w,.012,d,color,seed%64)}
export function papers(k,rng,x,y,z,n=3){
  for(let i=0;i<n;i++)k.box(ROOM.PAINT,x+(rng()-.5)*.16,y+.003+i*.004,z+(rng()-.5)*.12,.21,.003,.297,0xf4f2ea,1,rot(0,rng()*TAU))
}
export function mug(k,rng,x,y,z){k.near('mug',k.drum(ROOM.PLASTIC,x,y+.045,z,.078,.09,.078,pick(rng,[0xf0ece2,0x33526a,0x9b3f2e,0xd0a23c]),1))}
export function bin(k,x,z,color=0x3a3d3f){k.near('bin',k.drum(ROOM.PLASTIC,x,.15,z,.24,.3,.24,color))}

// Worktop, sink, hob and cupboards in one line, w metres long.
export function kitchenRow(k,rng,w,style,{fridge=true}={}){
  const cool=fridge?.64:0,x0=-w/2+cool,run=w-cool,x=x0+run/2,doors=Math.max(1,Math.round(run/.6))
  if(rng()<.35){
    const {ox,oz,turn}=k,at=k.place(x+(rng()-.5)*run*.5,0,.94)
    k.at(at.x,at.z,turn+TAU/2)
    k.person(0,0,0)
    k.at(ox,oz,turn)
  }
  if(fridge)k.near('fridge',k.box(ROOM.STEEL,-w/2+.31,.93,.34,.6,1.84,.64,style.fridge,2))
  k.near(kitchenModel('Base',doors),k.box(ROOM.CABINET,x,.5,.3,run,.78,.58,style.fronts,doors))
  k.box(ROOM.PAINT,x,.055,.28,run,.1,.5,0x2a2b2c)
  k.near(kitchenModel('Top',doors),k.box(ROOM.STONE,x,.905,.31,run+.01,.035,.64,style.worktop,2))
  k.box(ROOM.TILE,x,1.2,.008,run,.55,.012,style.splash,3)
  k.near(kitchenModel('Wall',doors),k.box(ROOM.CABINET,x,1.83,.17,run,.7,.34,style.fronts,doors))
  k.box(ROOM.LAMP,x,1.472,.2,run-.1,.012,.03,0xffe2b8,0)
  k.lamp(x,1.44,.25,[1,.8,.55],.17,{reach:3})
  k.model('sink',x0+run*.3,.925,.3,0xffffff,{variant:0})
  // A glass hob with four dark rings, and a hood of steel over it.
  k.near('hob',k.box(ROOM.PLASTIC,x0+run*.75,.928,.31,.58,.012,.5,0x111315,2))
  k.near('hood',k.box(ROOM.STEEL,x0+run*.75,1.5,.24,.6,.07,.46,0xb9bcbc))
  // Close up, the units bring what stands on them.
  const first=k.parts.length
  for(let i=0;i<2+Math.floor(rng()*3);i++){
    const at=x0+run*(.08+.84*rng()),tall=rng()
    if(tall<.4)k.model('tableLamp',at,.92,.14,0,{variant:4})
    else k.drum(ROOM.PLASTIC,at,.92+.06+tall*.05,.16,.09,.12+tall*.1,.09,pick(rng,[0xc9583a,0xe8e2d0,0x5d7a55,0x2f3336]),1)
  }
  for(const a of k.parts.slice(first))k.inside(kitchenModel('Base',doors),a)
}
// A box that is part of a wall: letter boxes, notice boards, switches.
export function onWall(k,kind,y,w,h,d,color,variant=0){return k.box(kind,0,y,d/2+.002,w,h,d,color,variant)}
export function wallSign(k,y,w,h,text,color,board=0x22272a){
  k.box(ROOM.STEEL,0,y,.012,w,h,.02,board,1)
  k.put('box',0,y,.026,w*.86,h*.62,.008,color,M.SIGN,text)
}
export {STOCK}
