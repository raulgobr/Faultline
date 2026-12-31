import {seededChoice as pick,TAU} from './common.js'
import {ROOM,STOCK} from './room-kinds.js'
import {plant,loosePlant,shelf,cupboard,picture,rug,kitchenRow,mug} from './furniture-basics.js'
import {tableFor,frontOf} from './furniture-office.js'

const SOFAS=[0x8c8678,0x5a6b66,0x9a5a3c,0x47525e,0xb7aa95,0x6e4f45]
const COVERS=[0xb9c2c4,0xd9d0c0,0x55697a,0x9b4c3a,0x6b7b63,0xe6e2d8]
const RUGS=[0x9a4a38,0x56687a,0xb8a887,0x6f7f66,0x40464d]

// A flat of several rooms lists each of them as `flat`. The one with a door
// to the corridor is the living room, one behind it the bedroom.
export function flat(room,style,ways){
  const {rng}=room
  if(ways.bedroom)return bedroom(room,style)
  living(room,style)
  if(room.area>40&&ways.whole)sleepingCorner(room,style)
  if(room.area>24)room.corner(.6,k=>loosePlant(k,rng,1.5+rng()*.4))
  room.corner(.4,k=>{k.model('floorLamp',0,0,0,0,{variant:1});k.lamp(0,1.5,0,[1,.74,.46],.42,{reach:5,down:0})})
}
function living(room,style){
  const {rng}=room,sofa=pick(rng,SOFAS),sides=room.walls({windows:true}).filter(s=>room.length(s)>2.5)
  for(const side of sides){
    const deep=Math.min(3.7,room.depth(side)-.7)
    if(deep<2.3)continue
    if(!room.against(side,2.3,deep,k=>{
      k.whole(()=>{
        k.model('sofa',0,0,.5,sofa,{variant:Math.floor(rng()*8)})
        k.solid(0,.32,.47,2.1,.64,.86)
      })
      if(rng()<.5)k.person(rng()<.5?-.5:.5,.59,.42,false)
      const {ox,oz,turn}=k
      k.at(...frontOf(k,0,1.55),turn)
      rug(k,2.3,1.7,pick(rng,RUGS),Math.floor(rng()*64))
      k.whole(()=>{
        k.near('coffeeTable',k.soft(ROOM.VENEER,0,.36,0,1.05,.045,.55,style.wood))
        for(const s of [-1,1])k.inside('coffeeTable',k.box(ROOM.STEEL,s*.44,.17,0,.03,.34,.46,0x26292b))
        k.solid(0,.2,0,1.05,.4,.55)
        if(rng()<.7)k.inside('coffeeTable',k.box(ROOM.SHELF,.28,.4,.05,.24,.045,.18,0xe5ddca,STOCK.BOOKS+16*Math.floor(rng()*16)))
        if(rng()<.6)mug(k,rng,-.25,.383,.1)
      })
      k.at(ox,oz,turn)
      if(!room.hasWindow(side))k.whole(()=>picture(k,1.62,1.2,.75,Math.floor(rng()*64)))
    },{solid:false,front:0,want:(rng()-.5)*1.2}))continue
    // The television faces the sofa across the room, on a low board.
    const across=(side+2)%4
    if(!room.openTo(across))room.against(across,1.8,.42,k=>{
      cupboard(k,1.7,.46,.4,style.furniture,3)
      k.near('television',k.box(ROOM.SCREEN,0,.92,.16,1.25,.72,.04,0x141618,rng()<.5?40+Math.floor(rng()*8):0))
      k.inside('television',k.box(ROOM.PLASTIC,0,.52,.2,.5,.1,.16,0x17191a))
    },{h:1.2,front:.5})
    break
  }
  room.somewhere(1.4,.34,k=>shelf(k,1.4,2.1,.31,style.furniture,STOCK.BOOKS,Math.floor(rng()*16)),{h:2.1,want:(rng()-.5)*3})
  if(room.area>24)for(const [dx,dz] of [[.27,.27],[-.27,.27],[.27,-.27],[-.27,-.27]]){
    if(room.island(room.x+dx*room.w,room.z+dz*room.d,1.9,1.9,0,k=>tableFor(k,rng,style,4),{gap:.15,solid:false}))break
  }
  hang(room,2)
}
function hang(room,n){
  const {rng}=room
  for(const side of room.walls().slice(0,n))room.against(side,.9,.04,k=>picture(k,1.6,.55+rng()*.3,.5+rng()*.4,Math.floor(rng()*64),pick(rng,[0x2b2724,0xe9e4d8,0x9a7a52])),
    {solid:false,front:0,want:(rng()-.5)*3})
}
function bed(room,side,want=0){
  const {rng}=room
  return room.against(side,2.7,2.2,k=>{
    k.model('bedding',0,0,1.09,pick(rng,COVERS),{variant:Math.floor(rng()*8)})
    k.solid(0,.28,1.08,1.7,.56,2.12)
    for(const s of [-1,1])k.whole(()=>{
      const {ox,oz,turn}=k
      k.at(...frontOf(k,s*1.1,0),turn)
      cupboard(k,.45,.48,.4,room.style.furniture,33)
      if(s>0||rng()<.5){k.model('tableLamp',0,.49,.2,0x8a6d50,{variant:1});k.lamp(0,.9,.24,[1,.72,.44],.24,{reach:3.5,down:0})}
      k.at(ox,oz,turn)
    })
  },{solid:false,front:.6,want})
}
function bedroom(room,style){
  const {rng}=room
  room.style=style
  room.walls({windows:true}).some(side=>bed(room,side))
  room.somewhere(1.9,.62,k=>cupboard(k,1.9,2.25,.6,style.furniture,4),{h:2.25,front:.7})
  room.against(room.walls({windows:true}).at(-1)??0,1.1,.5,k=>{cupboard(k,1.0,.8,.45,style.furniture,2);const {ox,oz,turn}=k;k.at(...frontOf(k,.2,.2),turn,.82);plant(k,rng,.4);k.at(ox,oz,turn)},{h:.8,front:.5})
  const {kit}=room
  kit.at(room.x,room.z)
  rug(kit,1.9,1.3,pick(rng,RUGS),Math.floor(rng()*64))
  hang(room,2)
}
function sleepingCorner(room,style){
  room.style=style
  room.walls({windows:true}).some(side=>bed(room,side,room.length(side)/2-1.4)||bed(room,side,1.4-room.length(side)/2))
  room.somewhere(1.5,.6,k=>cupboard(k,1.5,2.2,.58,style.furniture,3),{h:2.2,front:.6})
}
export function kitchen(room,style){
  const {rng}=room
  for(const w of [4.2,3.6,3,2.4])if(room.somewhere(w,.66,k=>kitchenRow(k,rng,w,style),{h:1.9,front:.95}))break
  for(const [dx,dz] of [[0,0],[.2,.2],[-.2,.2],[.2,-.2],[-.2,-.2]])
    if(room.island(room.x+dx*room.w,room.z+dz*room.d,1.9,1.9,0,k=>tableFor(k,rng,style,4),{gap:.1,solid:false}))break
  room.somewhere(.8,.34,k=>shelf(k,.8,1.9,.32,style.furniture,STOCK.DECOR,Math.floor(rng()*16)),{h:1.9,front:.4})
}
export function bath(room,style){
  const {rng}=room
  if(!style.home)return washroom(room,style)
  const towels=pick(rng,COVERS)
  room.walls({windows:true}).some(side=>room.against(side,1.75,.8,k=>{
    k.model('bathtub',0,0,.4,0xffffff)
    k.near('showerCurtain',k.box(ROOM.CURTAIN,.35,1.1,.78,1.0,1.78,.05,towels,Math.floor(rng()*8)))
  },{h:.6,front:.6}))
  basinPlace(room,style)
  room.walls({windows:true}).some(side=>room.against(side,.55,.72,k=>k.model('toilet',0,0,.36,0xffffff),{h:.42,front:.5}))
  room.somewhere(.7,.06,k=>{
    k.box(ROOM.STEEL,0,1.32,.05,.62,.02,.02,0xc9ccce)
    k.near('towel',k.box(ROOM.CURTAIN,-.05,1.0,.055,.44,.66,.03,towels,3))
  },{solid:false,front:0})
  const {kit}=room
  kit.at(room.x,room.z)
  rug(kit,.9,.55,towels,5)
}
function basinPlace(room){
  return room.walls().concat(room.walls({windows:true})).some(side=>room.against(side,.8,.5,k=>{
    k.model('basin',0,0,.24,0xffffff)
    k.box(ROOM.MIRROR,0,1.56,.014,.62,.8,.02,0xffffff)
    k.box(ROOM.LAMP,0,2.05,.04,.5,.035,.05,0xfff0d8)
    k.lamp(0,2.0,.12,[1,.88,.7],.3,{reach:4,down:0})
  },{h:.85,front:.6}))
}
// Offices share theirs: a row of cubicles across from the basins.
function washroom(room){
  const long=room.walls()[0]??0,n=Math.max(1,Math.min(4,Math.floor((room.length(long)-.4)/1.05)))
  for(let i=0;i<n;i++)room.against(long,1.0,1.5,k=>{
    k.model('toilet',0,0,.36,0xffffff)
    for(const s of [-1,1])k.box(ROOM.PAINT,s*.49,1.12,.75,.025,1.95,1.5,0x6f8288,1)
    k.box(ROOM.PAINT,-.3,1.12,1.5,.38,1.95,.03,0x6f8288,1)
    k.solid(0,.2,.36,.4,.42,.66)
  },{front:.7,solid:false,want:(i-(n-1)/2)*1.05})
  for(let i=0;i<3;i++)basinPlace(room)
}
export {TAU}
