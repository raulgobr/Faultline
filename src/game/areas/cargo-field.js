import {ID,MAT as M,part,rot,vec} from '../common.js'
import {freight} from './cargo-models.js'
import {loose,parked,thing} from './cargo-parts.js'
import {planePieces} from './cargo-plane.js'
import {CHALK,FLOOR,SIDES,WHITE,at,hull,member,quarter,trim} from './airport-parts.js'
import {blastFence,fireStation,windsock} from './airport-field.js'
import {airliner,kite} from './airport-planes.js'
import {bench,cone,floodMast,planter} from './airport-props.js'
import {pad} from './airport-ground.js'
import {works} from './works-models.js'
import {BOX,container} from './docks-stacks.js'
import {CLUB,DRILL,JETS,STAND,STATION,WASH,WRECKS} from './cargo-plan.js'

// The open ground of Cargo City: where engines run at full power, where wings lose their
// ice, where old airliners end, where the fire brigade learns, and where people fly for
// fun. Everything high keeps clear of the lanes, see cargo-plan.js.
export function field(kit){
  testStand(kit)
  wash(kit)
  wrecks(kit)
  drills(kit)
  club(kit)
  businessJets(kit)
  fireStation(kit,STATION.x,STATION.z)
  parked(kit,['crashtender',STATION.x-7,STATION.z+18,0],['crashtender',STATION.x+.4,STATION.z+18.6,.04],['service',STATION.x+7.5,STATION.z+17,.1])
  for(const x of [-460,-540,-620,-700,-344])floodMast(kit,x,711.6)
  for(const x of [-853,-953])floodMast(kit,x,744)
}

// Three walls against the noise, an engine in its frame, and a fence that turns the hot
// air upwards. cargo-works.js runs it now and then.
function testStand(kit){
  const {x,z}=STAND,members=[],wall=(id,u,v,yaw)=>members.push(member(id,9,140,[freight('cgoSound',0x6f8790,{at:vec(u,0,v),q:rot(0,yaw)})],[],{hulls:[hull(u,6,v,10,12,.5,rot(0,yaw))]}))
  for(let i=0;i<5;i++){wall('w'+i,-14.6,-20+i*10,quarter);wall('e'+i,14.6,-20+i*10,-quarter)}
  for(const [i,u] of [-9.8,0,9.8].entries())wall('s'+i,u,29.6,Math.PI)
  members.push(member('engine',14,110,[freight('cgoRig',0xd8a02c)],[],{fuel:7,hulls:[hull(0,.3,0,4.8,.6,7),hull(0,2.7,-.6,2.9,3,6),hull(0,4.9,.4,1.8,.5,3.4)]}))
  kit.structure({name:'Engine test stand',category:'structure',x,y:FLOOR,z,yaw:0,members,engine:true})
  blastFence(kit,x,z+23,0,4)
  for(const s of SIDES)for(const v of [-24,-21,-18])cone(kit,x+s*9,z+v)
  kit.place('Engine test stand',x,z,'works')
}
function wash(kit){
  const {x,z}=WASH
  parked(kit,['deicer',x-24,z-6,.5],['deicer',x+22,z-8,-2.5],['deicer',x+16,z+26,-1.5],['fueller',x-28,z+24,1.3])
  // Three white tanks with glycol, and pallets with drums.
  for(let i=0;i<3;i++)loose(kit,'crate',x-6+i*5.4,z+34,[3.6,4.4,3.6],[part(0,2,0,3.4,4,3.4,WHITE,M.CAB,ID,'barrel'),part(0,4.15,0,3.45,.5,3.45,0x2c6386,M.CAB,ID,'cone'),part(0,1.5,0,3.44,.5,3.44,0x2c6386,M.CAB,ID,'barrel'),works('worksValve',0xb5291c,{at:vec(0,.5,1.8)})],0,5)
  for(let i=0;i<6;i++)loose(kit,'barrel',x+10+(i%3)*.7,z+30+Math.floor(i/3)*.7,[.6,.88,.6],[works('oilDrum',0x2c6386)],i,.19)
  sign(kit,'DE-ICING',x+13,z-36,Math.PI)
  kit.place('De-icing',x,z,'works')
}
function sign(kit,text,x,z,yaw,wide=Math.max(3.4,text.length*.52)){
  const q=rot(0,Math.PI)
  loose(kit,'sign',x,z,[wide,2.2,.24],[...SIDES.map(s=>part(s*wide*.4,.7,0,.1,1.4,.1,0x59646a,M.METAL)),part(0,1.65,0,wide,1,.14,0x1c3553,M.METAL),...SIDES.map(s=>trim(kit.sign(text,0,1.65,s*.082,wide*.86,.56,CHALK,s>0?ID:q)))],yaw,.12)
}

// Old airliners, cut up. Every piece lies where the saw left it: [piece, x, z, turn, roll, sink]
const HEAPS=[
  ['crown','narrow',1,null,[['nose',-19,-6.5,.5,0,1.1],['front',-10,-13,1.2,.2,1.3],['rear',3,-15,1.75,-.3,1.3],['wingL',13,-4,.4,0,0],['wingR',-21,5,2.6,0,0],['tail',22,-14,.3,0,1]]],
  ['sealark','narrow',3,0xa3a6a2,[['nose',18,15,-2.4,0,1.1],['middle',5,8,1.4,.1,1.2],['front',-8,7,1.62,.4,1.2],['tail',-18,15,2.9,0,1],['wingR',8,20,1.5,0,0]]]
]
function wrecks(kit){
  const {x,z}=WRECKS
  for(const [n,[livery,type,number,color,list]] of HEAPS.entries()){
    const pieces=planePieces(type,livery,number,color),members=[]
    for(const [id,u,v,yaw,roll,sink] of list){
      const p=pieces.get(id),q=rot(0,yaw).multiply(rot(0,0,roll)),flat=id.startsWith('wing')
      const high=flat?.75:p.s.y*.5-sink*.35
      members.push(member(id,p.mass,90,[...at(p.parts,u,high,v,q),...flat?[]:[part(u,.3,v,2.6,.6,.5,0x6b5136,M.WOOD,rot(0,yaw))]],[],{whole:true,hulls:[hull(u,high,v,p.s.x*.86,p.s.y*(flat?1:.8),p.s.z*.94,q)]}))
    }
    kit.structure({name:n?'Old airliner in pieces':'Cut airliner',category:'aircraft',x,y:FLOOR,z,yaw:0,members})
  }
  for(let i=0;i<5;i++)thing(kit,'bigMotor',0x6f6a62,x-9+i*4.6,z-3.4+(i%2)*1.2,[3.4,3.8,5.6],1.5+i*.3,4)
  kit.place('Aircraft graveyard',x,z,'landmark')
}

// A steel hull that burns every day, a house of containers to climb through, basins.
const BURNT=[0x5a3a2b,0x4a4038,0x6a4231,0x3f3a36]
function drills(kit){
  const {x,z}=DRILL
  kit.structure({name:'Fire training hull',category:'structure',x:x-8,y:FLOOR,z,yaw:.12,members:[member('hull',38,320,[freight('cgoDrill',0x5a4a40)],[],{hulls:[hull(0,2.9,-1,3.4,3.4,16.6),hull(0,2.1,-.7,6,.4,3.8),...SIDES.map(s=>hull(s*2.3,1.3,-2.4,1.3,1.3,2.4))]})]})
  burnHouse(kit,x+20,z-5)
  for(const [u,v] of [[-22,-14],[-24,12],[8,17]]){
    kit.box(x+u,.262,z+v,9,.03,9,0x3b3936,M.ROOF)
    for(const [a,b,w,d] of [[0,4.4,9,.3],[0,-4.4,9,.3],[4.4,0,.3,9],[-4.4,0,.3,9]])kit.solid(kit.box(x+u+a,.5,z+v+b,w,.6,d,0x8f8a80,M.CONCRETE))
  }
  for(let i=0;i<4;i++)loose(kit,'crate',x+6+i*2.8,z-19,[2.4,1.5,2.4],[...[0,1,2].map(k=>works('worksPallet',0x5a4632,{at:vec(0,k*.15),k:1.8})),part(0,.95,0,1.9,.9,1.9,0x2b2623,M.WOOD)],i*.4,.4)
  sign(kit,'FIRE STATION 2',x-2,z-23,Math.PI,7)
  kit.place('Fire training ground',x,z,'works')
}
// Six containers on top of each other, black around the doors, with stairs outside.
function burnHouse(kit,x,z){
  const {high,long,wide}=BOX,members=[],steel=(id,level,v,on,u=0)=>{
    const color=BURNT[members.length%BURNT.length],q=ID
    members.push(member(id,4.2,130,[...at(container(kit,{line:6}).parts.map(a=>({...a,color})),u,(level+.5)*high,v,q),
      ...[-1,1].map(s=>part(u+s*3.1,(level+.55)*high,v+(wide*.5+.01),1.3,1.1,.05,0x0e0d0c,M.PLAIN))],on,{hulls:[hull(u,(level+.5)*high,v,long,high,wide)]}))
  }
  for(const [i,v] of [-2.5,0,2.5].entries())steel('a'+i,0,v,[])
  for(const [i,v] of [-2.5,0].entries())steel('b'+i,1,v,['a'+i])
  steel('c',2,-2.5,['b0'],-1.2)
  // Stairs to the first roof on this side, two flights on the other one.
  const flight=(id,y,v,on)=>members.push(member(id,1.5,60,[freight('bigDock',0xf0b722,{at:vec(-1.5,y,v)})],on,{hulls:[hull(-1.5,y+4.4,v,6.8,.3,2.8),hull(-1.5,y+2.1,v,6.4,4.2,2.2)]}))
  flight('stairs0',0,5.3,[])
  flight('stairs1',0,-5.3,[])
  flight('stairs2',4.55,-5.3,['stairs1'])
  kit.structure({name:'Burn house',category:'structure',x,y:FLOOR,z,yaw:-.15,members})
}

// Light aircraft beside a strip of grass, their clubhouse, benches for whoever watches.
const PAINTS=[[0xe9e4d6,0xb8321f],[0xf0c24a,0x1c3553],[0xe9e4d6,0x0f6f78],[0x2c6386,0xf2f1ea]]
function club(kit){
  const {x,z0,z1}=CLUB
  for(let z=z0+4;z<z1;z+=12)for(const s of SIDES)kit.box(x+s*8,.31,z,.5,.14,2.2,CHALK,M.PLAIN)
  for(const s of [-5,0,5])for(const z of [z0+4,z1-4])kit.box(x+s,.31,z,2.6,.14,.5,CHALK,M.PLAIN)
  for(const [i,z] of [786,801,816,831].entries())kite(kit,x+22,z,quarter+(i%2?.06:-.05),PAINTS[i])
  windsock(kit,x+13,z0+14,.8)
  kit.tower(x+26,z0+100,{nx:2,nz:3,levels:1,style:5,site:{name:'FLYING CLUB WEST',kind:'office',color:0x2c6386,tint:0x9a8f7c}})
  for(const z of [842,863])bench(kit,x+18,z,-quarter)
  for(const [u,v] of [[34,94],[34,110],[20,118],[30,122]])kit.tree(x+u,z0+v,.8+kit.rng()*.3)
  kit.place('Flying club west',x+18,z0+70,'airport')
}
// Two business jets wait for their owners, and a helicopter for the player.
function businessJets(kit){
  const {x,z}=JETS
  for(const [i,v] of [-27,0].entries()){
    const {structure}=kit,named={structure:def=>structure({...def,name:'Business jet '+(i+1)})}
    airliner(named,{type:'bizjet',livery:i?'crown':'vesper',number:4+i,x,z:z+v,yaw:Math.PI+(i?.08:-.05),craft:'bizjet'})
  }
  pad(kit,x,z+34,8.5)
  kit.vehicle('helicopter',x,z+34,Math.PI)
  planter(kit,x+17,z-14,4)
}
