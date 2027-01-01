import {ID,MAT as M,part,rot,vec} from '../common.js'
import {freight} from './cargo-models.js'
import {group} from './cargo-group.js'
import {loose,parked,thing} from './cargo-parts.js'
import {AMBER,CHALK,FLOOR,SIDES,YELLOW,hull,lamp,member,quarter,trim} from './airport-parts.js'
import {gear} from './docks-models.js'
import {works} from './works-models.js'
import {PASTURES} from '../livestock-plan.js'
import {HALL,HALLS} from './cargo-plan.js'

// What the halls hold. The first one stores: racks of 11 m that fall against each other.
// The second one sorts letters and parcels on belts. The third one packs units for the
// hold, and keeps what must not wait: animals, flowers, medicine.
const {z0,bay}=HALL,CONCRETE=0x9a9b98
const FORK=[0xf0b722,0xd8581f,0x2a6f9e],TINTS=[0xaeb5b8,0x9fb4bd,0xc3c0b2,0xa8b0a2]
export const PLATFORM=1.43                    // the floor behind the docks, as high as that of a lorry

export function stock(kit){
  const [one,mail,two]=HALLS
  for(const h of HALLS)platform(kit,h)
  store(kit,one)
  sorting(kit,mail)
  units(kit,two)
  // On the apron side: what brings the units to the planes. In front of the nose of F1
  // stays room for the tug that pushes it back.
  parked(kit,['highloader',two.x0+64,713,quarter],['towtug',two.x0+40,712,-quarter],['dolly',two.x0+44.4,712,-quarter],['dolly',two.x0+48.6,712,-quarter],['dolly',two.x0+52.8,712,-quarter],
    ['highloader',one.x0+70,713,-quarter],['towtug',mail.x0+30,712,quarter],['bagcart',mail.x0+26,712,quarter],['bagcart',mail.x0+22.4,712,quarter])
}
// Behind the docks the floor is as high as that of a lorry. Two ramps lead down.
function platform(kit,{x0,bays}){
  const x1=x0+bays*bay,wide=6.8,z=z0+.2+wide/2,solid=(...a)=>kit.solid(kit.box(...a))
  solid((x0+x1)/2,PLATFORM/2+.1,z,x1-x0-.6,PLATFORM-.2,wide,CONCRETE,M.CONCRETE)
  kit.box((x0+x1)/2,PLATFORM-.09,z+wide/2+.01,x1-x0-.6,.16,.03,YELLOW,M.MARK)
  for(const x of [x0+4,(x0+x1)/2,x1-4]){
    const long=8,rise=PLATFORM-FLOOR,a=Math.asin(rise/long)
    solid(x,FLOOR+rise/2-.17,z+wide/2+Math.cos(a)*long/2,4.4,.36,long,CONCRETE,M.CONCRETE,rot(a))
    for(const s of SIDES)kit.box(x+s*2.24,FLOOR+rise/2+.03,z+wide/2+Math.cos(a)*long/2,.08,.36,long,YELLOW,M.METAL,rot(a))
  }
}
const pallet=(kit,x,z,yaw,n,floor)=>{
  const high=[1,1.35,.85][n%3]
  return loose(kit,'crate',x,z,[1.2,.15+high,1],[gear('portPallet',0,0,0,0xa7834f,M.WOOD),...n%2?[works('worksCrate',0xa98a5a,{at:vec(0,.14),k:[.78,high/1.2,.64]})]:
    [0,1,2,3,4,5].map(i=>gear('portCarton',(i%2-.5)*.58,.15+high/6+Math.floor(i/2)*high/3,0,0xb08c5c,M.PLAIN))],yaw,.35,{floor})
}
const forklift=(kit,x,z,yaw,n=0,floor=FLOOR)=>loose(kit,'tug',x,z,[1.27,2.32,3.36],[gear('portForklift',0,0,0,FORK[n%3])],yaw,3.4,{floor})

function store(kit,{x0}){
  for(let i=0;i<6;i++)for(const [k,z] of [666.6,671.7,679,684.1].entries()){
    if(i===5&&k>1)continue
    thing(kit,'frtRack',0x2d5f8a,x0+7.5+i*bay+(k%2?.4:-.4),z,[12,10.8,2.9],k%2?0:Math.PI,17,{kind:'rack'})
  }
  for(let i=0;i<10;i++)pallet(kit,x0+6+i*11.3,z0+3+(i%3)*1.1,kit.rng()*.2-.1,i,PLATFORM)
  for(let i=0;i<3;i++)pallet(kit,x0+94+i*2.4,676,kit.rng()*.3,i,FLOOR)
  for(const [u,z,yaw,n] of [[14,660.6,quarter,0],[63,689.2,-quarter,1],[97,687,.5,2]])forklift(kit,x0+u,z,yaw,n)
  forklift(kit,x0+48,z0+4,2.2,1,PLATFORM)
  thing(kit,'frtScale',0x707a7e,x0+110,679,[3.6,1.6,3],0,.6,{kind:'desk',hulls:[[0,.1,0,3.6,.2,3],[1.6,.8,-1.3,.3,1.6,.3]]})
  thing(kit,'frtScale',0x707a7e,x0+110,686,[3.6,1.6,3],0,.6,{kind:'desk',hulls:[[0,.1,0,3.6,.2,3],[1.6,.8,-1.3,.3,1.6,.3]]})
}
// Two cages on wheels, side by side.
const cages=(kit,x,z,yaw,floor=FLOOR)=>loose(kit,'cart',x,z,[1.8,1.8,.76],[-.46,.46].map(u=>freight('frtCage',0x8f989b,{at:vec(u,0,u*.1)})),yaw,.34,{floor})
// One high line runs through the hall, slides lead from it into cages.
export const LINE={z:677.5,y:3.32}
function sorting(kit,{x0,bays}){
  const long=bays*bay,members=[]
  for(let i=0;i<bays;i++){
    const u=(i+.5)*bay-long/2
    members.push(member('line'+i,2.4,70,[freight('frtLine',0xd8a02c,{at:vec(u)})],[],{hulls:[hull(u,3.1,0,14.9,1,1.5),...[-6,0,6].map(o=>hull(u+o,1.3,0,.3,2.6,1.3))]}))
    for(const s of SIDES)for(const o of [-3.75,3.75])if((i+(o>0))%5!==4)members.push(member('slide'+i+s+o,.4,45,[freight('frtSlide',0x9fa8ab,{at:vec(u+o,0,s*.8),q:s>0?ID:rot(0,Math.PI)})],['line'+i],
      {joint:0,hulls:[hull(u+o,2.1,s*3.6,1,.2,4.6,rot(s*.5))]}))
  }
  // At both ends the belt runs through a box that looks into the parcels.
  for(const [id,u] of [['line0',-long/2+.9],['line'+(bays-1),long/2-.9]])members.find(m=>m.id===id).parts.push(part(u,LINE.y+.72,0,1.8,1.5,1.5,0x2c6386,M.METAL),part(u,LINE.y+.55,0,1.84,.8,.9,0x0d0e0f,M.PLAIN),lamp(u,LINE.y+1.5,0,.3,.14,.3,AMBER,'ball'))
  kit.structure({name:'Parcel sorter',category:'structure',x:x0+long/2,y:FLOOR,z:LINE.z,yaw:0,members})
  for(let i=0;i<bays*2;i++)for(const s of SIDES)if((i*7+s)%5)cages(kit,x0+3.7+i*7.5,LINE.z+s*(6.6+kit.rng()*.3),kit.rng()*.3-.15)
  for(let i=0;i<8;i++)cages(kit,x0+7+i*9.7,z0+3.4+(i%2),kit.rng()*.6,PLATFORM)
  for(const [u,z,yaw,n] of [[10,690.5,quarter,0],[70,662.5,-quarter,2]])forklift(kit,x0+u,z,yaw,n)
}
// Panels of steel tube around straw. The horses and goats in there are alive: they belong
// to the pasture 'freight' of livestock.js, and what frightens them makes them break out.
const PEN=PASTURES.find(a=>a.id==='freight'),PANEL=4.5
function pen(kit){
  const {left,right,top,bottom,trough:[u,v]}=PEN,steel=0x9aa5a8
  const panel=(x,z,turn)=>loose(kit,'fence',x,z,[PANEL-.06,1.5,.07],[...[.3,.58,.86,1.14,1.44].map(y=>part(0,y,0,PANEL-.1,.045,.045,steel,M.METAL)),...[-1,0,1].map(s=>part(s*(PANEL/2-.08),.75,0,.06,1.5,.06,steel,M.METAL))],turn,.09)
  for(let x=left+PANEL/2;x<right;x+=PANEL)for(const z of [top,bottom])panel(x,z,0)
  for(let z=top+PANEL/2;z<bottom;z+=PANEL)for(const x of [left,right])panel(x,z,quarter)
  kit.box((left+right)/2,.27,(top+bottom)/2,right-left-.3,.03,bottom-top-.3,0xb79a5c,M.PLAIN)
  loose(kit,'trough',u,v,[2.6,.6,.7],[part(0,.3,0,2.6,.56,.7,0x6d777a,M.METAL),part(0,.59,0,2.4,.02,.52,0x35505c,M.PLAIN)],0,.5)
}
function units(kit,{x0}){
  // Rollers along the gates, with what waits for the next flight.
  for(let i=0;i<12;i++)thing(kit,'frtRoller',0x8f989b,x0+5+i*7.1,686+(i%2)*4.2,[6,.56,3.3],0,1.1,{kind:'desk'})
  for(let i=0;i<9;i++){
    const at=i*7.1+5,unit=i%3
    if(unit)for(const o of [-1.1,1.1])thing(kit,'frtUnit',TINTS[i%4],x0+at+o,686+(i%2)*4.2,[2,1.62,1.53],Math.PI*(o>0),.9,{floor:FLOOR+.56})
    else thing(kit,'frtPallet',TINTS[i%4],x0+at,686+(i%2)*4.2,[3.18,2.4,2.44],0,1.8,{floor:FLOOR+.56})
  }
  for(let i=0;i<7;i++)thing(kit,i%3?'frtUnit':'frtPallet',TINTS[(i+1)%4],x0+8+i*6.4,670+(i%2)*4.4,i%3?[2,1.62,1.53]:[3.18,2.4,2.44],kit.rng()*.2,i%3?.9:1.8)
  // Horses that travel, dogs and cats, and flowers from the hills.
  for(let i=0;i<2;i++)thing(kit,'frtStall',[0x3b2a20,0xa98457][i],x0+56+i*3.4,680.4,[2.44,2.4,3.1],Math.PI,1.3)
  pen(kit)
  for(let i=0;i<3;i++)thing(kit,'frtKennel',0x9aa39f,x0+64+i*2.5,680,[2.2,1.8,1],0,.2,{kind:'shelf'})
  for(const k of [0,1])group(kit,x0+73,679+k*2.2,0,Array.from({length:5-k*2},(_,i)=>({u:i*1.7,w:0,turn:(i%2)*.15,kind:'cart',size:[1.35,1.9,.57],mass:.22,
    parts:[freight('frtFlowers',[0xd64f6a,0xe9b23a,0xf2efe6,0xb85ac0][(i+k)%4])]})))
  for(const [text,u,z] of [['LIVE ANIMALS',64,662.6],['EXPRESS',77,677.2]]){
    const o=loose(kit,'sign',x0+u,z,[4.4,2.6,.3],[...SIDES.map(s=>part(s*2,1.3,0,.1,2.6,.1,0x59646a,M.METAL)),part(0,2.2,0,4.3,.7,.1,0x2c6386,M.PLAIN),...SIDES.map(s=>trim(kit.sign(text,0,2.2,s*.062,3.8,.46,CHALK,s>0?ID:rot(0,Math.PI))))],0,.1)
    o.hulls=[-2,2].map(u=>({p:vec(u,0),s:vec(.12,2.6,.12),q:rot()}))
  }
  for(const [u,z,yaw,n] of [[30,679,quarter,1],[84,680,.3,0]])forklift(kit,x0+u,z,yaw,n)
  thing(kit,'frtScale',0x707a7e,x0+48,678.6,[3.6,1.6,3],0,.6,{kind:'desk',hulls:[[0,.1,0,3.6,.2,3],[1.6,.8,-1.3,.3,1.6,.3]]})
  for(let i=0;i<5;i++)pallet(kit,x0+6+i*17,z0+3+(i%3)*1.2,kit.rng()*.2,i+1,PLATFORM)
}
