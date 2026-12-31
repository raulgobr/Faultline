import {seededChoice as pick,MAT as M,TAU} from './common.js'
import {ROOM,STOCK} from './room-kinds.js'
import {inscriptions} from './labels.js'
import {loosePlant,plant,shelf,rug,picture,papers} from './furniture-basics.js'
import {tableFor,frontOf} from './furniture-office.js'
import {shelfModel} from './furniture-rich.js'

const label=text=>inscriptions.indexOf(text)
// What a shop sells: wall stock, stock of the racks in the middle, wood tone.
const TRADES={
  books:{wall:STOCK.BOOKS,rack:STOCK.BOOKS,wood:0x5a3b26,low:true,sign:'BOOKS'},
  grocery:{wall:STOCK.GROCERY,rack:STOCK.GROCERY,wood:0x8d9294,fresh:true,cold:true,sign:'GROCER'},
  clothes:{wall:STOCK.FOLDED,rack:null,wood:0xb08d64,rails:true,sign:'STUDIO'},
  cafe:{wall:STOCK.DECOR,rack:null,wood:0x6b4a32,tables:true,bar:true,sign:'CAFE'},
  bakery:{wall:STOCK.BREAD,rack:null,wood:0x9b744a,tables:true,bar:true,sign:'BAKERY'},
  records:{wall:STOCK.RECORDS,rack:STOCK.RECORDS,wood:0x6f4b30,low:true,sign:'STUDIO'},
  bar:{wall:STOCK.BOTTLES,rack:null,wood:0x43281b,tables:true,bar:true,stools:true,sign:'PORT'},
  chemist:{wall:STOCK.GROCERY,rack:STOCK.FILES,wood:0xd9dcd8,low:true,sign:'PHARMACY'},
  flowers:{wall:STOCK.DECOR,rack:null,wood:0x7a6148,plants:true,sign:'FLOWERS'}
}
const NAMES=[[/BAKERY/,'bakery'],[/CAFE|FERRY HOUSE/,'cafe'],[/BOOK|LIBRARY/,'books'],[/MARKET|FOODS|GROCER|DELI|FRESH/,'grocery'],
  [/PHARMACY|HOSPITAL|CARE/,'chemist'],[/FLOWERS/,'flowers'],[/PALACE|HOTEL/,'bar']]
export function tradeOf(b,rng){
  const known=NAMES.find(([word])=>word.test(b.name||''))
  return known&&rng()<.7?known[1]:pick(rng,Object.keys(TRADES))
}

export function shop(room,style,trade){
  const {rng,kit}=room,t=TRADES[trade],pattern=Math.floor(rng()*16)
  counter(room,style,t)
  // Shelves on every wall without a window, bay by bay.
  for(const side of room.walls())for(let n=0,gap=0;n<7&&gap<2;n++){
    const cold=t.cold&&n%3===1
    if(!room.against(side,1.24,.4,k=>{
      shelf(k,1.22,2.35,.38,t.wood,cold?STOCK.CHILLED:t.wall,(pattern+n*5)%16)
      if(rng()<.14)visitor(k,rng)
    },
      {h:2.35,front:.8,want:((n+1>>1)*(n%2?1:-1))*1.25}))gap++
  }
  if(t.rack!==null)racks(room,t)
  if(t.rails)rails(room,style,t)
  if(t.tables)tables(room,style,t)
  if(t.fresh)crates(room,t)
  if(t.plants)for(let i=0;i<9;i++)greenery(room)
  for(let i=0;i<2;i++)room.corner(.55,k=>loosePlant(k,rng,1.4+rng()*.6))
  kit.at(room.x,room.z)
  if(room.area>30&&!t.fresh)rug(kit,2.6,1.7,pick(rng,[0x8d3f34,0x7c5a44,0x4c5a66]),Math.floor(rng()*64))
}
// Somebody in front of the shelves.
function visitor(k,rng){
  const {ox,oz,turn}=k
  k.at(...frontOf(k,(rng()-.5)*.5,.84),turn+TAU/2+(rng()-.5)*.5)
  k.person(0,0,0,false)
  k.at(ox,oz,turn)
}
function counter(room,style,t){
  const {rng}=room,w=t.bar?3.2:1.9
  for(const wide of [w,w*.7])if(room.somewhere(wide,1.75,k=>{
    const z=1.35,h=t.bar&&t.stools?1.08:.95
    k.near(t.bar?'counterBar':'counterShop',k.box(t.bar?ROOM.VENEER:ROOM.CABINET,0,h/2,z,wide,h,.62,t.wood,t.bar?1:33))
    k.box(ROOM.STONE,0,h+.02,z,wide+.06,.04,.7,style.worktop,2)
    k.solid(0,h/2,z,wide,h,.66)
    k.person(-wide*.12,z-.58,0)
    k.model('till',-wide*.3,h+.04,z,0,{turn:TAU/2,variant:8})
    if(t.bar){
      k.model('espresso',wide*.24,h+.04,z-.06,0)
      k.whole(()=>{
        shelf(k,wide,1.1,.3,t.wood,t.wall,3)
        k.parts.at(-1).p.y+=1.15
        k.box(ROOM.CABINET,0,.47,.3,wide,.9,.56,t.wood,33)
        k.solid(0,.47,.3,wide,.94,.58)
      })
    }else{
      k.put('box',0,1.75,.03,1.2,.22,.02,0xe9dcc0,M.SIGN,label(t.sign))
      papers(k,rng,.3,h+.04,z,2)
    }
    if(t.sign==='BAKERY')k.near('shelfBread1',k.box(ROOM.SHELF,wide*-.02,h+.2,z+.1,.9,.34,.42,0xd9dcd8,STOCK.BREAD))
    if(!t.stools)return
    const {ox,oz,turn}=k
    for(let i=0;i<Math.floor(wide/.65);i++){
      k.at(...frontOf(k,(i+.5)*.65-wide/2,z+.62),turn+rng()*6)
      k.free(.4,.78,.4,()=>k.model('stool',0,0,0,0x7a2d24))
      k.at(ox,oz,turn)
    }
  },{solid:false,front:t.stools?1.3:1}))return
}
// Free standing racks in rows, both sides stocked.
function racks(room,t){
  const long=room.long(),L=long?room.w:room.d,W=long?room.d:room.w,h=t.low?1.05:1.65,n=Math.floor((W-2.6)/1.9)
  for(let i=0;i<n;i++)for(const part of L>7?[-.24,.24]:[0]){
    const a=((i+.5)/n-.5)*(W-2.2),o=part*L,x=room.x+(long?o:a),z=room.z+(long?a:o)
    room.island(x,z,L>7?L*.32:L*.4,.78,long?0:TAU/4,k=>{
      const w=L>7?L*.32:L*.4
      for(const s of [0,1]){
        const {turn}=k
        k.at(x,z,turn+s*TAU/2)
        // Bays of about 1.2 metres stand side by side.
        const bays=Math.max(1,Math.round(w/1.2))
        for(let n=0;n<bays;n++)k.near(shelfModel(t.rack,h),k.box(ROOM.SHELF,((n+.5)/bays-.5)*w,h/2+.012,.195,w/bays,h,.375,t.wood,t.rack+16*((i*3+s*7+n*5+(part>0?2:0))%16)))
        k.at(x,z,turn)
      }
    },{h,gap:.94})
  }
}
function rails(room,style,t){
  const {rng}=room
  for(const [dx,dz] of [[-.25,-.25],[.25,.25],[-.25,.25],[.25,-.25],[0,0]])room.island(room.x+dx*room.w,room.z+dz*room.d,1.6,.6,rng()<.5?0:TAU/4,
    k=>k.free(1.6,1.5,.6,()=>k.model('clothesRail',0,0,0,pick(rng,[0xd8d0c0,0x39424c,0x8c4a3a,0x59685c]),{variant:Math.floor(rng()*16)})),{gap:.95,solid:false})
  room.island(room.x,room.z,1.5,.8,0,k=>{
    k.box(ROOM.STONE,0,.42,0,1.5,.84,.8,style.stone,2)
    for(let i=0;i<4;i++)k.near('clothesPile',k.soft(ROOM.FABRIC,(i-1.5)*.34,.9,(i%2-.5)*.24,.28,.12,.32,pick(rng,[0xd9d2c3,0x3f4a55,0x9b5a45,0x7c8a76])))
  },{h:.85,gap:.9})
}
function tables(room,style){
  const {rng}=room,nx=Math.max(1,Math.floor((room.w-1)/2.3)),nz=Math.max(1,Math.floor((room.d-1)/2.3))
  for(let i=0;i<nx;i++)for(let k=0;k<nz;k++)
    room.island(room.r.x0+(i+.5)*room.w/nx,room.r.z0+(k+.5)*room.d/nz,1.8,1.8,rng()*0,kit=>tableFor(kit,rng,{...style,tableTop:0xd9d2c6},3),{gap:.05,solid:false})
}
function crates(room){
  const {rng}=room
  for(const side of room.walls({windows:true}).reverse())for(const want of [-1.2,0,1.2])room.against(side,1.2,.95,k=>{
    k.near('stand',k.box(ROOM.VENEER,0,.36,.47,1.18,.7,.9,0x9b744a,1))
    for(let i=0;i<4;i++)k.model('crate',(i%2-.5)*.59,.73+(i<2?.12:0),i<2?.24:.68,pick(rng,[0xb8281c,0xe39a1f,0x5f8a2a,0xd9c23a,0x7b3a55,0xd9641c]),{variant:1})
  },{h:.75,front:.7,want})
}
function greenery(room){
  const {rng}=room,x=room.x+(rng()-.5)*(room.w-1),z=room.z+(rng()-.5)*(room.d-1)
  room.island(x,z,.6,.6,0,k=>loosePlant(k,rng,.6+rng()*1.1),{gap:.35,solid:false})
}
export {picture,plant}
