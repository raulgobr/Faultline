import {seeded,seededChoice as pick,rot,H,TAU} from './common.js'
import {ROOM,COVER} from './room-kinds.js'
import {Kit} from './furniture-kit.js'
import {Room} from './furnish-room.js'
import {partitions,columns,floorAndCeiling,doorway,ceilingLamps,finishes,TINTS} from './furniture-walls.js'
import {office,meeting,pantry} from './furniture-office.js'
import {flat,kitchen,bath} from './furniture-home.js'
import {lobby,corridor,store} from './furniture-lobby.js'
import {shop,tradeOf} from './furniture-shop.js'
import {works} from './furniture-works.js'
import {dressWindows,sockets} from './room-windows.js'

// Everything inside one storey, in world coordinates and always the same for
// one address:
//   parts   what is drawn
//   solids  the larger pieces as boxes {p,s,q}. Every door and every way
//           through a room keeps at least 90 cm. The partitions themselves
//           come from plan.walls(f).
//   lamps   {p,color,power,reach,down}, see render/indoor-light.js
//   loose   runs of `parts` that a blast can throw about {first,count,p,s,q}
//   seats   where people sit or stand {p,yaw,on,busy}, see tenants.js
const LOOKS={
  corporate:{wall:0,accent:7,carpet:0x59636b,carpet2:0x3f4d5a,wood:0x8a6a4c,furniture:0xd8d6cf,desk:0xe6e3db,deskKind:0,chair:0x2f3a44,screenCloth:0x64788a,
    door:0x8a6a4c,trim:0xd9d7d0,metal:0xb9bdbd,table:0x7b5c42,accentColor:0x3a6f8f,light:TINTS.soft,stone:0xbab3a6,lobbyWall:COVER.SLATS},
  warm:{wall:14,accent:5,carpet:0x6b5d50,carpet2:0x54483e,wood:0x6f4b31,furniture:0x5b3f2b,desk:0x6a4a32,deskKind:1,chair:0x3a2f28,screenCloth:0x7d6a55,
    door:0x5d412c,trim:0x4c3625,metal:0x33363a,table:0x553923,accentColor:0xb5793a,light:TINTS.warm,stone:0x77706a,lobbyWall:COVER.SLATS},
  light:{wall:15,accent:4,carpet:0x9aa09b,carpet2:0x74857e,wood:0xb89468,furniture:0xe9e6de,desk:0xc9a679,deskKind:1,chair:0x6f8a80,screenCloth:0xa8b8ae,
    door:0xc2a07a,trim:0xefece4,metal:0xe4e4e0,table:0xc09c70,accentColor:0xd9a441,light:TINTS.soft,stone:0xd4cfc4,lobbyWall:COVER.MARBLE},
  loft:{wall:15,accent:13,carpet:0x6a6c6c,carpet2:0x6d4a3c,wood:0x7d5a3c,furniture:0x3a3d40,desk:0x8b6a48,deskKind:1,chair:0x2a2d30,screenCloth:0x9a5b45,
    door:0x34383b,trim:0x2b2e30,metal:0x2f3336,table:0x7a5638,accentColor:0xd06a35,light:TINTS.soft,stone:0x8f8b85,lobbyWall:COVER.BRICK}
}
const HOMES=[
  {wall:1,accent:4,wood:0x9b744c,furniture:0xe4e0d5,fronts:0xdedad0,worktop:0x4a4744,splash:0xe9e6de,door:0xe6e1d6,trim:0xeeeae0,runner:0x7a3b32},
  {wall:14,accent:9,wood:0x7a5636,furniture:0x7a5638,fronts:0x4d6158,worktop:0xb8ada0,splash:0xdcd6c6,door:0x7d5a3e,trim:0xd9cdbb,runner:0x46574d},
  {wall:0,accent:6,wood:0xb08a5e,furniture:0xc5a273,fronts:0xf0eee8,worktop:0x8a6a48,splash:0x8fa7ab,door:0xb5915f,trim:0xf1eee6,runner:0x4b5a70},
  {wall:11,accent:5,wood:0x6b472e,furniture:0x4b3a2e,fronts:0x3c4a57,worktop:0xd9d4c8,splash:0xcfd6d2,door:0x51392a,trim:0xe7e0d0,runner:0x8a6b3e}
]
export function styleOf(b,f){
  const tower=seeded(b.index*9176+77),home=!!b.residential||b.use==='housing'||b.name==='HOTEL'
  const kinds=Object.keys(LOOKS),kind=home?pick(tower,['light','warm']):pick(tower,kinds)
  const rng=seeded(b.index*613+f*8171+29),mood=rng()
  // The owner of a storey may have a taste of his own.
  const own=home?HOMES[Math.floor(rng()*HOMES.length)]:{}
  return {...LOOKS[!home&&rng()<.25?pick(rng,kinds):kind],...own,home,kind:home?'home':kind,
    state:f>0&&mood<.1&&!b.works?'renovation':'used',tidy:mood<.3?.15:.45+rng()*.5,threshold:0x6d6257,
    bathFloor:pick(rng,[0x55605f,0x8f8a80,0xc9c4b8]),bathWall:pick(rng,[15,0,3,6]),kitchenFloor:pick(rng,[0xb9b0a0,0x6a6c6a,0xd8d2c4]),
    fronts:own.fronts??pick(rng,[0xe8e6e0,0x4c5a5c,0x7a6048]),worktop:own.worktop??pick(rng,[0x3f4041,0xc9c3b7]),splash:own.splash??0xe4e2da,
    fridge:pick(rng,[0xd4d6d5,0xaab0b2,0x33373a]),tableTop:pick(rng,[0xd9d2c4,0x7d5a3c,0xe7e4dc]),deskStone:pick(rng,[0x5c5550,0xcfc9bd,0x39403f]),liftTrim:0x8d8f8c}
}

const SCREED=.008,WORKS=.045      // the yard of a lot lies higher than a pavement
export function furnishStorey(b,f,plan){
  const work=furnishing(b,f,plan)
  for(;;){
    const {done,value}=work.next()
    if(done)return value
  }
}
// The same work with a pause after every room, for a storey that is furnished
// while the player is on his way to it.
export function* furnishing(b,f,plan){
  // The pavement runs through below the house, so the ground floor lies higher.
  const style=styleOf(b,f),kit=new Kit(b.base+f*H+(f?0:b.works?WORKS:SCREED))
  // The plan stays as it is. What belongs to the furnishing sits on copies.
  const rooms=plan.rooms(f).map((r,index)=>({...r,index,rng:seeded(b.index*4391+f*733+index*57+3)}))
  for(const r of rooms)r.look=finishes(r.use,style,r.rng,!f)
  const walls=partitions(kit,plan,f,rooms)
  columns(kit,plan,rooms)
  yield
  for(const r of rooms){
    floorAndCeiling(kit,r,b)
    ceilingLamps(kit,r,style)
  }
  doors(kit,rooms,style)
  const ways=homeWays(rooms)
  for(const r of rooms){
    const room=new Room(kit,r,plan.pillars??[],r.rng)
    room.style=style
    if(style.state==='renovation'&&f&&r.use!=='corridor')repairs(room)
    else contents(room,style,b,f,ways.get(r))
    if(r.use!=='works')dressWindows(room,style,b,f)
    sockets(room,walls)
    yield
  }
  const {parts,solids,lamps,loose,seats}=kit
  return {parts,solids,lamps,loose,seats,rooms,style}
}
// A door belongs to two rooms. It opens into the one that is not a corridor.
function doors(kit,rooms,style){
  const done=new Map()
  for(const r of rooms)for(const d of r.doors)if(!d.open&&!d.street){
    const key=Math.round(d.p.x*20)+','+Math.round(d.p.z*20),old=done.get(key)
    if(!old||old.r.use==='corridor'&&r.use!=='corridor')done.set(key,{r,d})
  }
  for(const {r,d} of done.values())doorway(kit,r,d,style)
}
// Which rooms of a home are bedrooms: those without a door to the corridor.
function homeWays(rooms){
  const key=d=>Math.round(d.p.x*20)+','+Math.round(d.p.z*20),halls=new Set()
  for(const r of rooms)if(r.use==='corridor'||r.use==='lobby')for(const d of r.doors)halls.add(key(d))
  return new Map(rooms.map(r=>{
    const hall=r.doors.some(d=>halls.has(key(d)))
    return [r,{bedroom:!hall&&r.doors.every(d=>d.width<1.2),whole:hall&&r.doors.length===1}]
  }))
}
function contents(room,style,b,f,ways){
  const {r,rng}=room
  if(r.use==='works')return works(room,style,b,f)
  if(r.use==='lobby')return lobby(room,style,b)
  if(r.use==='corridor')return corridor(room,style,b,f)
  if(r.use==='office')return office(room,style)
  if(r.use==='meeting')return meeting(room,style)
  if(r.use==='kitchen')return style.home?kitchen(room,style):pantry(room,style)
  if(r.use==='flat')return flat(room,style,ways)
  if(r.use==='bath')return bath(room,style)
  if(r.use==='shop')return shop(room,style,tradeOf(b,rng))
  return store(room,style)
}
// A room that builders have taken over.
function repairs(room){
  const {rng,kit}=room
  room.corner(1.2,k=>k.free(.5,1.8,1.2,()=>k.model('ladder',0,0,0,0)))
  room.somewhere(2.4,.5,k=>{
    // Boards of plaster lean on the wall.
    for(let i=0;i<4;i++)k.box(ROOM.PAINT,i*.06,.62,.1+i*.05,2.2,1.22,.014,0xd5d3cb,1,rot(-.13))
  },{h:1.2,front:.3})
  for(let i=0;i<5;i++){
    const x=room.x+(rng()-.5)*(room.w-1.4),z=room.z+(rng()-.5)*(room.d-1.4)
    room.island(x,z,.4,.4,0,k=>k.free(.3,.32,.3,()=>{
      k.drum(ROOM.PLASTIC,0,.16,0,.28,.3,.28,pick(rng,[0xe8e6e0,0xd9d4c6,0x3f6f8f]),1)
      k.drum(ROOM.PAINT,0,.306,0,.25,.012,.25,pick(rng,[0xc9cdca,0x8fa39a,0xe2cf9f]))
    }),{gap:.02,solid:false})
  }
  kit.at(room.x,room.z)
  room.island(room.x,room.z,2,.7,rng()<.5?0:TAU/4,k=>{
    k.box(ROOM.VENEER,0,.82,0,2,.03,.6,0xb08a58)
    for(const s of [-1,1])for(const t of [-1,1])k.box(ROOM.VENEER,s*.7,.4,t*.2,.05,.82,.05,0x9b744a,0,rot(t*.2))
    for(let i=0;i<3;i++)k.drum(ROOM.PLASTIC,(i-1)*.4,.92,.05,.13,.17,.13,[0xb8391f,0x2f5f8a,0xd9a21f][i],1)
  },{gap:.9,h:.85})
  if(room.r.windows.length)for(const side of room.r.windows)room.against(side,Math.min(2.4,room.length(side)-.4),.03,
    k=>k.box(ROOM.FOIL,0,1.7,.02,Math.min(2.4,room.length(side)-.4),3.1,.006,0xe9eef0),{solid:false,front:0})
}
