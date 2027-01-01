import {rot,vec} from '../common.js'
import {freight} from './cargo-models.js'
import {group} from './cargo-group.js'
import {loose,parked,thing} from './cargo-parts.js'
import {TYPES} from '../airliner-types.js'
import {planeMembers} from './cargo-plane.js'
import {FLOOR,SIDES,YELLOW,at,hull,member,piece,quarter} from './airport-parts.js'
import {gear} from './docks-models.js'
import {works} from './works-models.js'
import {HANGARS} from './cargo-plan.js'

// What goes on in the hangars. In the open one a wide airliner stands on three jacks,
// one engine is off its wing. Whoever breaks two jacks drops 200 tonnes on the floor.
const DOCK=0xf0b722,BLUE=0x2a6f9e,RED=0xb23a24,LIFT=.55

export function repairs(kit){
  const [open,paint]=HANGARS
  jacked(kit,open.x,open.z+4)
  benches(kit,open)
  sprayed(kit,paint.x,paint.z+6)
  benches(kit,paint)
  kit.place('Repair hangar',open.x,open.z,'works')
  parked(kit,['pushback',open.x+20,open.z+58,2.7],['service',open.x-30,open.z-26,.4],['pushback',paint.x-18,paint.z+60,2.6])
}
// A storey of scaffolding, or a few on top of each other.
function scaffold(prefix,x,z,yaw,storeys){
  return Array.from({length:storeys},(_,i)=>member(prefix+i,1.5,60,[freight('bigDock',DOCK,{at:vec(x,i*4.5,z),q:rot(0,yaw)})],i?[prefix+(i-1)]:[],
    {joint:1,hulls:[hull(x,i*4.5+4.4,z,6.8,.3,2.8,rot(0,yaw)),hull(x,i*4.5+2.1,z,6.4,4,.5,rot(0,yaw))]}))
}
function jacked(kit,x,z){
  const t=TYPES.wide,members=planeMembers('wide','meridian',{lift:LIFT,feet:['jackL','jackR'],front:['jackN'],without:['engR'],fuel:.6})
  const jack=(id,jx,jz,top)=>member(id,2.2,95,[freight('bigJack',BLUE,{at:vec(jx,0,jz),k:[1,(top+LIFT)/3.4,1]})],[],{hulls:[hull(jx,(top+LIFT)*.5,jz,1.3,top+LIFT,1.3)]})
  members.push(jack('jackL',-7.4,-2.4,t.wing.y-.5),jack('jackR',7.4,-2.4,t.wing.y-.5),jack('jackN',0,t.gear.nose+4.6,t.axis-t.tall))
  kit.structure({name:'Airliner on jacks',category:'aircraft',x,y:FLOOR,z,yaw:0,craft:'airliner',members})
  // Scaffolding round the tail, along the hull and below the wing that lost its engine.
  const long=t.long*.5
  kit.structure({name:'Tail dock',category:'structure',x,y:FLOOR,z,yaw:0,members:[
    ...scaffold('l',-4.6,long-9,quarter,3),...scaffold('r',4.6,long-9,quarter,3),
    member('bridge',1.6,55,[...[-1,0,1].map(u=>freight('bigDock',DOCK,{at:vec(u*3.1,8.4,long+1.3),k:[.5,.24,.8]}))],['l1','r1'],{needs:1,hulls:[hull(0,9.6,long+1.3,10,.4,2.2)]})
  ]})
  kit.structure({name:'Hull dock',category:'structure',x,y:FLOOR,z,yaw:0,members:[...scaffold('f',-5.4,-21,quarter,1),...scaffold('g',-5.4,-13.4,quarter,1),...scaffold('w',9.5,-13.5,0,1)]})
  // The engine that came off, and the one that goes on.
  thing(kit,'bigMotor',0xaeb5b8,x+17.5,z-14,[3.4,3.8,5.6],.25,5.4)
  thing(kit,'bigMotor',0x9fa9ad,x+27,z-6,[3.4,3.8,5.6],-.4,5.4)
  thing(kit,'bigLift',RED,x-13,z+14,[2.4,6.4,4.4],.3,2.6,{hulls:[[0,.9,0,2.2,1.8,4.2],[0,5.3,0,2.2,1.4,4]]})
  thing(kit,'bigLift',DOCK,x+14.5,z-25,[2.4,6.4,4.4],-.7,2.6,{hulls:[[0,.9,0,2.2,1.8,4.2],[0,5.3,0,2.2,1.4,4]]})
}
// The second one waits for its colours: primer all over, lifts and lamps around it.
function sprayed(kit,x,z){
  const t=TYPES.narrow,members=planeMembers('narrow','breakwater',{lift:.3,feet:['chockL','chockR'],front:['chockN'],without:['engL','engR'],fuel:0,color:0xa9ab74})
  const leg=(id,lx,lz,top)=>member(id,1.6,80,[freight('bigJack',BLUE,{at:vec(lx,0,lz),k:[.8,top/3.4,.8]})],[],{hulls:[hull(lx,top*.5,lz,1,top,1)]})
  members.push(leg('chockL',-4.6,-.6,t.wing.y),leg('chockR',4.6,-.6,t.wing.y),leg('chockN',0,t.gear.nose+3.6,t.axis-t.tall+.3))
  kit.structure({name:'Airliner in primer',category:'aircraft',x,y:FLOOR,z,yaw:0,craft:'airliner',members})
  const long=t.long*.5
  kit.structure({name:'Paint dock',category:'structure',x,y:FLOOR,z,yaw:0,members:[...scaffold('l',-4,long-6,quarter,2),...scaffold('r',4,long-6,quarter,2)]})
  for(const s of SIDES)for(const v of [-12,2])thing(kit,'bigLift',v>0?RED:DOCK,x+s*(v>0?15:4.6),z+v,[2.4,6.4,4.4],s*.1,2.6,{hulls:[[0,.9,0,2.2,1.8,4.2],[0,5.3,0,2.2,1.4,4]]})
}
// Along the walls: benches, shelves, stores, tool chests, drums, wheels, a forklift.
function benches(kit,{x,z,id}){
  const stand=(shape,kind,px,pz,yaw,size,mass,color=0x4a5a60)=>loose(kit,kind,px,pz,size,[piece(shape,color)],yaw,mass)
  for(const [i,v] of [-32,-20,-8,16,28].entries()){
    stand('hangarBench','desk',x-42.6,z+v,quarter,[3.2,2.2,1],.3,BLUE)
    if(i%2===0)stand('hangarShelves','shelf',x+42.6,z+v,-quarter,[3,2.6,.9],.5,BLUE)
    else stand('hangarStores','shelf',x+42.4,z+v,-quarter,[3.4,2.6,1.2],.7,RED)
  }
  for(const [u,v,yaw] of [[-34,-37,.2],[33,-36,-.3],[26,-37.5,0]])loose(kit,'tug',x+u,z+v,[1.27,2.32,3.36],[gear('portForklift',0,0,0,YELLOW)],yaw,3.4)
  group(kit,x-41.2,z-37.6,0,[0,1,2,3,4].map(i=>({u:(i%3)*.68,w:Math.floor(i/3)*.7,turn:i,kind:'barrel',size:[.6,.88,.6],mass:.19,parts:[works('oilDrum',i%2?BLUE:RED)]})))
  group(kit,x+36.5,z-38,0,[0,1,2,3].map(i=>({u:(i%2)*1.8,w:Math.floor(i/2)*1.8,turn:i*.1,kind:'crate',size:[1.5,1.2,1.5],mass:.5,parts:[works('worksCrate',0x9a7a4c)]})))
  if(id==='b')return
  for(const [u,v,yaw] of [[-22,-30,.4],[20,30,-.2]])loose(kit,'crate',x+u,z+v,[3.18,2.4,2.44],[freight('frtPallet',0x9fb4bd)],yaw,1.6)
}
