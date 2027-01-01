import {MAT as M,ID,part,rot,vec} from '../common.js'
import {BELTS,BOARDS,DECK,GALLERY,LINE,MIDDLE,SHOPS,WAVE,centre} from './concourse-plan.js'
import {stand} from './concourse-shapes.js'
import {CHALK,NAVY,SAFETY,SIDES,TEAL,hull,quarter} from './airport-parts.js'
import {shopParts} from './concourse-shops.js'
import {DOWN,UP,back,carousel,counter,info,island,kiosk,label,lane,planter,seats,trolleys,washroom} from './concourse-things.js'

// What fills the great hall. Houses, boards and the old racer belong to the bay that
// carries them, everything else stands on the floor by itself.
const HOLD=.35

// ---- parts of the bays ----
export function houses(kit,add,i){
  for(const [n,[u,trade,name,paint]] of (SHOPS[i]??[]).entries()){
    const o={p:vec(u,DECK+.012,23.4),q:ID},shell=[stand('cncShop',o.p.x,o.p.y,o.p.z,paint),label(kit,name,u,DECK+3.48,o.p.z-3.575,name.length*.42,.5,0xfff4e0,back)]
    add('shop'+n,4,110,...Object.values(shopMember(shell,trade,i*3+n,o)))
  }
}
const shopMember=(shell,trade,seed,o)=>{
  const {parts,hulls}=shopParts(shell,trade,seed,o)
  return {parts,on:['deck2'],more:{hulls,whole:true,brittle:true,joint:.5}}
}
// A board hangs on four rods below the roof; its words are drawn by concourse-life.js.
export function boards(add,i,roof){
  const at=BOARDS[i]
  if(!at)return
  const [x,y,z]=at,top=roof.y+.4
  add('board',.9,60,[stand('cncBoard',x,y,z,TEAL),...[-3.5,3.5].map(u=>part(x+u,(y+1.8+top)/2,z,.05,top-y-1.8,.05,CHALK,M.METAL,ID,'rod'))],['roofB'],
    {joint:HOLD,whole:true,hulls:[hull(x,y,z,11.3,3.5,.34)]})
}
export function racer(add,i,roof){
  if(i!==9)return
  const q=rot(.06,.5,-.12),p=vec(0,13.4,-7),wires=[[-3,.0,-1],[3,0,-1],[0,.6,3.6]]
  add('racer',1.1,70,[stand('cncRacer',p.x,p.y,p.z,0xc33d2a,{q}),...wires.map(w=>{
    const a=vec(...w).applyQuaternion(q).add(p),top=roof.y+WAVE*.5
    return part(a.x,(a.y+top)/2,a.z,.025,top-a.y,.025,CHALK,M.METAL,ID,'rod')
  })],['roofB'],{joint:.3,whole:true,hulls:[hull(p.x,p.y,p.z,1.4,1.4,7.4,q),hull(p.x,p.y-.3,p.z,10,.3,1.8,q)]})
}
// Names that lead the way, on the edges of the floors and over the piers.
export function signs(kit,i){
  if(i===3||i===15)return [label(kit,i===3?'PIER A':'PIER B',0,DECK+7.05,27.86,7,1.3,0xffffff,back)]
  return []
}
export function edgeSigns(kit,i){
  const words={6:'PIER A',7:'DEPARTURES',9:'ARRIVALS',11:'DEPARTURES',12:'PIER B'}[i]
  return words?[label(kit,words,i===7||i===11?6.6:0,DECK-.25,GALLERY-.03,words.length*.36,.42,0xffffff,back)]:[]
}

// ---- what stands on the floor ----
const WINGS=[[0,1,2,3,4,5],[13,14,15,16,17,18]],LETTERS='123456ABCDEF'
function upstairs(kit){
  for(const [w,bays] of WINGS.entries()){
    for(const [n,i] of bays.entries())island(kit,centre(i),LINE-7.2,0,w?SAFETY:TEAL,UP,LETTERS[w*6+n])
    // Security in front of the way into the pier, with a sign over it.
    for(let n=0;n<6;n++)lane(kit,centre(w?15:3)+(n-2.5)*5.6,LINE+8.2,0,w?0xb8622a:0x2d6f8f,UP)
    for(const i of bays)if(!SHOPS[i]&&i!==3&&i!==15)for(const u of [-6.4,-2.4,2.4,6.4])for(const v of [21.5,25.2])seats(kit,centre(i)+u,LINE+v,0,v>23?NAVY:0x9a4a32)
    for(const i of bays)for(const s of SIDES)if((i+(s>0))%2)kiosk(kit,centre(i)+s*4.6,LINE-13.4,Math.PI,TEAL,UP)
  }
  for(const i of [7,9,11])for(const u of i===9?[-6.4,-2.4,2.4,6.4]:[-7.6,7.6])for(const v of [20,24.6])seats(kit,centre(i)+u,LINE+v,0,v>23?NAVY:TEAL)
  for(const i of [6,8,10,12])planter(kit,centre(i)+7.6,LINE+12.4,0,0xe9e6df,UP,i)
}
function downstairs(kit){
  info(kit,MIDDLE,652,0,TEAL,DOWN)
  // Trees in the light, with a bench around each.
  for(const x of [-54,-31,31,54])for(const z of [648,657]){
    planter(kit,MIDDLE+x,z,0,0xe9e6df,DOWN,(x+z)&1)
    const tree=kit.tree(MIDDLE+x+3.4,z,.95)
    tree.p.y+=.05
  }
  for(const x of [-13,13])for(let n=0;n<4;n++)kiosk(kit,MIDDLE+x+(n-1.5)*1.1,658,Math.PI,SAFETY,DOWN)
  for(const x of [-22,22])for(const z of [648,651.6])seats(kit,MIDDLE+x,z,0,SAFETY,DOWN)
  for(const {n,x,z} of BELTS){
    kit.city.concourse.belts.push({x,y:DOWN,z,prop:carousel(kit,x,z,0,TEAL,DOWN,String(n))})
    trolleys(kit,x-10.4,z-6,quarter);trolleys(kit,x-10.4,z-7.2,quarter)
    for(const u of [-3,3])seats(kit,x+u,z-7.6,0,NAVY,DOWN)
  }
}
// Below the gallery: washrooms at both ends, desks for those who go on by car or train.
function services(kit){
  for(const i of [6,12])washroom(kit,centre(i),LINE+24.6,0,i===6?0x2d6f8f:0xb8622a,DOWN)
  for(const [i,text,paint] of [[8,'CAR RENTAL',SAFETY],[8,'EXCHANGE',0x3f8f6b],[10,'TICKETS',0x2d6f8f],[10,'TRAINS',TEAL]])
    counter(kit,centre(i)+(text==='CAR RENTAL'||text==='TICKETS'?-5:5),LINE+25,0,paint,DOWN,text)
  for(const [name,i,z,kind] of [['Check-in west',2,LINE-7,'queue'],['Check-in east',16,LINE-7,'queue'],['Baggage hall',3,LINE+15,'crowd']])kit.place(name,centre(i),z,kind)
}
export function inside(kit){
  upstairs(kit)
  downstairs(kit)
  services(kit)
}
