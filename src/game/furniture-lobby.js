import {seededChoice as pick,rot,MAT as M,TAU} from './common.js'
import {ROOM,STOCK,finish} from './room-kinds.js'
import {inscriptions} from './labels.js'
import {loosePlant,plant,shelf,cupboard,picture,rug,bin,papers} from './furniture-basics.js'
import {frontOf} from './furniture-office.js'
import {fit} from './room-fittings.js'

// The sign over the street door names the house, inside as well.
const nameOf=(b,door)=>{
  let sign=null,least=5
  if(door)for(const t of b.rows[0]?.tiles??[])for(const a of t.parts)if(a.mat===M.SIGN&&inscriptions[a.param]){
    const d=a.p.distanceTo(door.p)
    if(d<least){least=d;sign=a.param}
  }
  return sign??Math.max(0,inscriptions.indexOf(b.name),inscriptions.indexOf('LEVEL')*(inscriptions.includes(b.name)?0:1))
}
const LOUNGE=[0x6e5140,0x47525e,0x8f8674,0x394640]
// Models of tools/models/lobby-hall.mjs: middle and size of their boxes. The
// colour and the finish count for the pieces of stone, steel or paint in them.
const PIECES={
  receptionDesk:[0,.565,.14,2.96,1.13,.9],letterWall:[0,1.4,.09,1.25,1.06,.18],nameBoard:[0,1.55,.03,.95,1.2,.06],
  chandelier:[0,-.5,0,1.5,1,1.5],wallField:[0,1.35,.0125,1.3,2.7,.025],floorRose:[0,.006,0,3,.012,3],
  ribbedMat:[0,.012,0,1.98,.024,1.58],ropePosts:[0,.5,0,1.5,1,.34]
}
const piece=(k,name,x,y,z,color,kind,variant=0,q=null)=>{
  const [px,py,pz,w,h,d]=PIECES[name]
  return k.put(name,x+px,y+py,z+pz,w,h,d,color,M.ROOM,finish(kind,variant),q)
}
const FIELD=1.3                       // width of one field of the panelled walls
const INWARD=[TAU/2,-TAU/4,0,TAU/4]

// The entrance hall: a desk that looks at the street door, seats, and on the
// solid walls the letter boxes, the directory and the lifts.
export function lobby(room,style,b){
  const {rng,kit}=room,street=room.r.doors.find(d=>d.street),name=nameOf(b,street)
  mat(room,street)
  if(!style.home)panels(room,style)
  if(room.area>34)reception(room,style,street,name)
  const lounge=pick(rng,LOUNGE)
  for(const [dx,dz] of [[.3,.28],[-.3,.28],[.3,-.28],[-.3,-.28]])if(seating(room,style,room.x+dx*room.w,room.z+dz*room.d,lounge))break
  const solid=room.walls()
  for(const [i,side] of solid.entries()){
    if(!i)room.against(side,2.7,.1,k=>lifts(k,style),{solid:false,front:1})
    room.against(side,1.5,.2,k=>letterBoxes(k,style),{h:1.6,front:.5,want:room.length(side)*.3})
    room.against(side,1.1,.06,k=>directory(k,name,rng),{solid:false,front:.4,want:-room.length(side)*.3})
  }
  for(let i=0;i<3;i++)room.corner(.62,k=>loosePlant(k,rng,1.7+rng()*.6))
  if(Math.min(room.w,room.d)>4)middle(room,style)
  if(solid[0]!==undefined)room.against(solid[0],1.6,.04,k=>picture(k,1.75,1.5,1.05,Math.floor(rng()*64)),{solid:false,front:0})
  kit.at(room.x,room.z)
}
// A dirt trapping mat and two umbrella stands behind the street door.
function mat(room,door){
  if(!door)return
  const {p,dir}=door
  room.kit.at(p.x-dir.x*1.45,p.z-dir.z*1.45,Math.atan2(dir.x,dir.z))
  piece(room.kit,'ribbedMat',0,0,0,0x2c2e30,ROOM.CARPET,3)
}
// A compass rose in the floor under a chandelier.
function middle(room,style){
  const {kit,r}=room
  kit.at(room.x,room.z)
  piece(kit,'floorRose',0,.001,0,style.deskStone,ROOM.STONE,2)
  if(r.high>2.9)piece(kit,'chandelier',0,r.high,0,0xffe2b4,ROOM.LAMP)
}
// Marble in brass over a wooden dado, on the walls without doors or windows.
function panels(room,style){
  const {kit,r}=room
  for(const side of room.walls()){
    if(room.doorOn(side))continue
    const L=room.length(side),n=Math.floor((L-.1)/FIELD),wide=(L-.1)/FIELD/n
    for(let i=0;i<n;i++){
      const a=(side%2?room.z:room.x)+(i-(n-1)/2)*FIELD*wide
      kit.at(side===1?r.x1:side===3?r.x0:a,side===0?r.z1:side===2?r.z0:a,INWARD[side])
      piece(kit,'wallField',0,0,0,style.deskStone,ROOM.STONE,2).s.x*=wide
    }
  }
}
function reception(room,style,street,name){
  const {rng}=room,dir=street?.dir,turn=dir?Math.atan2(dir.x,dir.z):room.long()?TAU/4:0
  const back=dir?-Math.min(2.6,(dir.x?room.w:room.d)*.5-1.6):0
  const x0=room.x+(dir?.x||0)*back,z0=room.z+(dir?.z||0)*back
  for(const o of [0,-1.9,1.9,-2.8,2.8]){
    const x=x0+Math.cos(turn)*o,z=z0-Math.sin(turn)*o
    if(room.island(x,z,2.9,1.9,turn,k=>desk(k,style,rng,name),{gap:.1,solid:false}))return
  }
}
function desk(k,style,rng,name){
  // Visitors stand at +z, two people work behind.
  piece(k,'receptionDesk',0,0,0,style.deskStone,ROOM.STONE,2)
  k.box(ROOM.LAMP,0,.035,.51,2.5,.02,.012,0xffcf8e,0)
  k.lamp(0,.08,.72,[1,.72,.42],.12,{reach:2.4,down:0})
  k.put('box',0,.66,.5635,1.3,.17,.008,0xe9dcc0,M.SIGN,name)
  k.solid(0,.55,.28,2.9,1.1,.62)
  for(const s of [-1,1]){
    k.toss(k.model('workset',s*.62,.758,.05,0,{variant:Math.floor(rng()*8)+8,turn:TAU/2}))
    const {ox,oz,turn}=k
    k.at(...frontOf(k,s*.62,-.55),turn+(rng()-.5)*.8)
    k.free(.6,1.1,.6,()=>k.model('officeChair',0,0,0,style.chair))
    if(s<0||rng()<.4)k.person(0,.04)
    k.at(ox,oz,turn)
  }
  papers(k,rng,0,.758,.05,3)
  const {ox,oz,turn}=k
  k.at(...frontOf(k,-1.05,.44),turn,1.122)
  plant(k,rng,.55)
  k.at(ox,oz,turn)
}
function seating(room,style,x,z,color){
  const {rng}=room,turn=Math.abs(x-room.x)/room.w>Math.abs(z-room.z)/room.d?(x>room.x?-TAU/4:TAU/4):z>room.z?TAU/2:0
  const wide=room.area>30
  return room.island(x,z,wide?2.7:2.2,wide?2.7:1,turn,k=>{
    if(wide)rug(k,2.7,2.5,pick(rng,[0x6d6a62,0x8b7c66,0x44525a]),Math.floor(rng()*64))
    k.whole(()=>{
      k.model('sofa',0,0,wide?-.85:0,color,{variant:Math.floor(rng()*8)})
      k.solid(0,.32,wide?-.88:-.03,2.1,.64,.86)
    })
    if(rng()<.55)k.person(rng()<.5?-.5:.5,wide?-.76:.09,.42,false)
    if(!wide)return
    k.soft(ROOM.STONE,0,.33,.18,.95,.06,.6,style.deskStone,2)
    k.box(ROOM.STEEL,0,.16,.18,.7,.3,.36,0x2a2c2e)
    k.solid(0,.18,.18,.95,.36,.6)
    papers(k,rng,.2,.36,.18,3)
    const {ox,oz,turn:base}=k
    for(const s of [-1,1]){
      k.at(...frontOf(k,s*.78,.95),base+TAU/2+s*.45)
      k.free(.86,.84,.87,()=>k.model('armchair',0,0,0,color,{variant:3}))
      k.at(ox,oz,base)
    }
  },{gap:.1,solid:false})
}
function letterBoxes(k,style){
  piece(k,'letterWall',0,0,.002,style.home?0x9c8a63:0xa9adad,ROOM.LETTERS)
}
function directory(k,name,rng){
  piece(k,'nameBoard',0,0,.003,0x1d2225,ROOM.BOARD,32+Math.floor(rng()*16))
  k.put('box',0,2.02,.062,.72,.13,.006,0xe7dfcc,M.SIGN,name)
}
function lifts(k,style){
  for(const s of [-1,1]){
    // The panelling of the wall is 25 mm deep, the leaves stand before it.
    fit(k,'liftDoor',s*.72,0,.012,0xb9bdbd,{param:finish(ROOM.STEEL,3)})
    k.box(ROOM.SCREEN,s*.72,2.4,.03,.26,.12,.03,0x14171a,48)
  }
  fit(k,'liftPanel',0,1.12,.01,0xc9cccb)
  for(const y of [1.07,1.16])k.drum(ROOM.LAMP,0,y,.034,.032,.008,.032,0xffd9a0,1,rot(TAU/4))
}

// Corridors stay empty but for what hangs on the wall.
export function corridor(room,style,b,f){
  const {rng}=room,sides=room.walls(),ends=sides.filter(s=>room.length(s)<3),runs=sides.filter(s=>room.length(s)>=3)
  for(const [i,side] of runs.entries()){
    const L=room.length(side)
    if(!i||L>12)room.against(side,.36,.22,k=>{
      k.model('extinguisher',0,.62,0,0xb3231c,{variant:1})
      k.box(ROOM.BOARD,0,1.62,.008,.2,.2,.01,0xb3231c,80)
    },{solid:false,front:0,want:L*.22})
    room.against(side,.9,.05,k=>style.home?picture(k,1.6,.6,.45,Math.floor(rng()*64)):k.box(ROOM.BOARD,0,1.55,.015,.85,.6,.025,0xb58a58,16+Math.floor(rng()*16)),
      {solid:false,front:0,want:-L*.2})
    if(L>9)room.against(side,1.0,.06,k=>picture(k,1.6,.8,.6,Math.floor(rng()*64)),{solid:false,front:0,want:L*.06})
  }
  for(const side of ends)if(rng()<.7)room.against(side,.5,.4,k=>loosePlant(k,rng,1.3),{solid:false,front:0})
  exits(room)
  if(f&&runs.length)room.against(runs[0],.5,.05,k=>{
    k.box(ROOM.STEEL,0,1.72,.012,.42,.3,.02,0x23292c,1)
    k.box(ROOM.BOARD,0,1.72,.024,.36,.24,.006,0xeae6da,64+f%10)
  },{solid:false,front:0,want:0})
}
// Green signs hang where the way to the stairs turns.
function exits(room){
  const {kit,r}=room,long=room.long(),L=long?room.w:room.d
  for(const s of L>12?[-1,1]:[0]){
    kit.at(room.x+(long?s*L*.36:0),room.z+(long?0:s*L*.36),long?TAU/4:0)
    kit.box(ROOM.EXIT,0,r.high-.19,0,.5,.2,.045,0x1f8a4c,s<0?1:0)
    kit.box(ROOM.STEEL,0,r.high-.045,0,.03,.09,.03,0xb9bcbc)
  }
}
export function store(room,style){
  const {rng}=room
  for(const side of room.walls({windows:true}))for(const at of [-.3,.3,0])room.against(side,1.5,.55,k=>{
    if(rng()<.75)shelf(k,1.5,2.0,.5,0x7d8386,STOCK.BOXES,Math.floor(rng()*16))
    else for(let i=0;i<4;i++)k.box(ROOM.PAINT,(i%2-.5)*.62,.2+(i>>1)*.38,.27,.55,.37,.44,pick(rng,[0xa98458,0xb39367,0x9b7850]),2,rot(0,(rng()-.5)*.24))
  },{h:2,front:.8,want:at*room.length(side)})
  room.corner(.5,k=>{bin(k,0,0,0x7a8c3a);k.box(ROOM.VENEER,.02,.8,.02,.025,1.5,.025,0xb08a58,0,rot(.12,0,.1))})
}
export {cupboard}
