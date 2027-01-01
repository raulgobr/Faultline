import {vec,rot,part,link,placed,ID,TAU,MAT as M} from '../common.js'
import {HALL,clad,plainRoof,skin} from './power-buildings.js'
import {piece,stone} from './quarry-models.js'
import {hull,sheet,STEEL,DARK,WARN} from './quarry-plant.js'
import {CEMENT,CRATE,FLOOR,HUT,LOADED,PIT,SHELTER,WORKS} from './quarry-plan.js'

// What else stands in the pit and in the works: the store of explosives behind its berm,
// the shelter, the machines that have a break, buildings, the weighbridge, lamps, signs,
// barrels and stones that a car knocks over.
const YELLOW=0xc7962c,WHITE=0xe6e2d6,RED=0xb0392c,GLASS=0x26363c
const steel=(x,y,z,w,h,d,color=STEEL,q=ID,shape='box')=>part(x,y,z,w,h,d,color,M.METAL,q,shape)
const quarter=TAU/4,SIDES=[-1,1]

// A machine in one piece, solid in a few boxes. It stands on the yard or on the rock.
const MODEL={loader:'qrLoader',drill:'qrDrill'}
function machine(kit,name,key,x,y,z,yaw,mass,hp,hulls,color=YELLOW,extra={}){
  kit.structure({name,category:'structure',role:key,key,x,y,z,yaw,members:[{id:key,on:[],whole:true,joint:0,mass,hp,parts:[piece(MODEL[key],color,{})],hulls,...extra}]})
}
function machines(kit){
  machine(kit,'Wheel loader','loader',901,FLOOR,-1592,-1.1,26,190,[hull(0,1.6,.6,2.9,2.4,5.6),hull(0,3,.4,1.7,1.9,1.8),hull(0,.8,-4,3.3,1.5,1.5)])
  machine(kit,'Drill rig','drill',972.5,10.02,-1590,quarter,21,170,[hull(0,1.5,.4,2.9,2.6,4.2),hull(0,5.8,-2.35,.8,11,.8)])
  // Whoever takes the dozer finds it beside the haul road, its nose to the pit.
  kit.vehicle('dozer',959,-1483,Math.PI*.16)
  for(const a of LOADED)kit.vehicle('dumper',a.x,a.z,a.yaw)
  // One silo truck fills up, the other one waits by the gate, its nose to the silos.
  const {x,z,pitch}=CEMENT.silos,half=rot(0,Math.PI)
  const truck=(id,dz,color,dx=0,q=ID)=>({id,on:[],whole:true,joint:0,mass:17,hp:150,parts:[piece('qrTanker',color,{x:dx,z:dz,q})],
    hulls:[hull(dx,2.4,dz+(q===ID?1.2:-1.2),2.4,3,9.4),hull(dx,1.9,dz+(q===ID?-5.3:5.3),2.4,2.9,2)]})
  kit.structure({name:'Silo truck',category:'structure',role:'tanker',key:'tanker',x,y:FLOOR,z,yaw:0,members:[truck('filling',pitch*.5,0xb9402f),truck('waiting',48,0x2f5f7a,10)]})
}
// Forty tonnes of trouble. `fuel` is the reach of the blast in metres.
function explosives(kit){
  const {x,z}=HUT
  const berm=(bx,bz,yaw,k=1.35)=>kit.fixed(stone('qrBerm',0x8c867b,{x:bx,y:.18,z:bz,q:rot(0,yaw),k:[1,k*1.3,k]}))
  for(const s of SIDES){berm(x-1.6,z+s*6.6,0);berm(x+5,z+s*6.6,0)}
  berm(x+8.6,z-3.4,quarter)
  berm(x+8.6,z+3.4,quarter)
  // Six charges ready to go, for whoever finds them: see quarry-crew.js.
  const sticks=[0,1,2,3,4,5].map(k=>part(-.3+k*.12,.47,-.02,.1,.1,.4,0xd8643a,M.PLAIN,rot(quarter),'drum'))
  const crate=[part(0,.05,0,.9,.1,.64,0xb0392c,M.WOOD),...SIDES.flatMap(s=>[part(s*.43,.26,0,.05,.44,.64,0xb0392c,M.WOOD),part(0,.26,s*.3,.9,.44,.05,0xb0392c,M.WOOD)]),...sticks,
    part(0,.27,.33,.5,.2,.01,0xe8b53a,M.PLAIN),part(.1,.62,-.44,.9,.05,.64,0x8f2e24,M.WOOD,rot(-1.1))]
  const dx=CRATE.x-x,dz=CRATE.z-z,side=rot(0,-quarter)
  for(const a of crate)a.p.add(vec(dx,0,dz))
  kit.structure({name:'Explosives store',category:'structure',role:'store',key:'store',x,y:FLOOR,z,yaw:0,members:[
    {id:'store',on:[],whole:true,joint:0,mass:9,hp:70,fuel:30,parts:[piece('qrStore',RED,{q:side})],hulls:[hull(0,1.4,0,6.1,2.7,2.5)]},
    {id:'crate',on:[],whole:true,mass:.12,hp:18,fuel:9,parts:crate,hulls:[hull(dx,.28,dz,.95,.56,.75)]}]})
}
function shelter(kit){
  const {x,z,yaw}=SHELTER,parts=[piece('qrShelter',0x9a9d9f,{})]
  // The mast with the siren stands beside it.
  const siren={id:'siren',on:[],mass:.6,hp:45,
    parts:[steel(4,4,1,.18,8,.18,0xc9ccc9,ID,'drum'),...[0,1,2,3].map(k=>steel(4+Math.sin(k*quarter)*.42,8,1+Math.cos(k*quarter)*.42,.5,.62,.5,YELLOW,rot(quarter,0,0).premultiply(rot(0,k*quarter)),'cone')),
      part(4,8.5,1,.26,.3,.26,0xffa030,M.GLOW,ID,'drum'),steel(4,1.4,1.16,.4,.6,.2,DARK)],hulls:[hull(4,4,1,.3,8,.3)]}
  kit.structure({name:'Blast shelter',category:'structure',role:'shelter',key:'shelter',x,y:FLOOR,z,yaw,members:[siren,{id:'shelter',on:[],mass:14,hp:260,parts,
    hulls:[hull(-1.95,1,0,.2,2,4.8),hull(1.95,1,0,.2,2,4.8),hull(0,2.25,0,3.2,.25,4.8),hull(0,1.1,2.3,3.7,2.2,.3),...SIDES.map(s=>hull(s*2.2,.55,-.1,.5,.8,4.6))]}]})
}
// The scale by the gate: a steel deck in the ground, a cabin, two barriers.
function weighbridge(kit){
  const x=822,z=-1420
  kit.box(x,FLOOR+.03,z,3.6,.06,19,0x5b6166,M.METAL)
  for(const s of SIDES)kit.box(x+s*1.75,FLOOR+.12,z,.12,.2,19,WARN,M.METAL)
  const q=rot(0,quarter),words=kit.sign('WEIGHBRIDGE',1.62,3.05,0,3.2,.5,WHITE,q)
  kit.structure({name:'Weighbridge',category:'structure',role:'scale',key:'scale',x:x-4.8,y:FLOOR,z,yaw:0,members:[
    {id:'cabin',on:[],mass:6,hp:110,parts:[sheet(0,1.4,0,3,2.5,5.4,0xcfcabb),steel(0,2.78,0,3.4,.2,5.8,DARK),part(1.52,1.7,0,.05,1.1,3.8,GLASS,M.GLASS),part(0,1.7,2.72,1.8,1.1,.05,GLASS,M.GLASS),
      part(0,1.1,-2.72,.9,2,.05,0x5d4a38,M.WOOD),part(1.6,3.05,0,.04,.6,3.4,0x2c4a3e,M.METAL),words],hulls:[hull(0,1.4,0,3,2.7,5.4)]},
    ...SIDES.map(s=>({id:'gate'+s,on:[],mass:.3,hp:30,parts:[steel(2.6,.5,s*10.4,.4,1,.4,WARN),...[0,1,2,3,4].map(k=>part(3.1+k*.85,1,s*10.4,.85,.12,.08,k%2?RED:WHITE,M.PLAIN))],hulls:[hull(4.4,.9,s*10.4,4,.3,.2)]}))]})
}
// The office has windows. Halls of corrugated steel stand around it, with roller doors
// and their name on the roof towards `look`.
function buildings(kit){
  kit.tower(753,-1424,{nx:4,nz:3,levels:3,style:2,site:{name:'GREYROCK OFFICE',kind:'office',color:0x3f6a5a,tint:0xb9b2a2}})
  const hall=(x,z,size,text,place,rows,shade,look)=>{
    const b=kit.tower(x,z,{...size,style:0}),n=vec(0,0,1).applyQuaternion(look),wide=Math.min(13,text.length*1.15)
    Object.assign(b,{name:text,place})
    clad(b,rows,shade)
    plainRoof(b,DARK)
    b.crown.push(...placed([part(0,0,-.1,wide+1.4,2,.16,shade,M.METAL),kit.sign(text,0,0,0,wide,1.4,0xf0ece0),...SIDES.map(s=>steel(s*wide*.4,-.7,-.5,.14,1.8,.7,DARK))],
      vec(b.x+n.x*(b.w/2-.15),b.top+2.1,b.z+n.z*(b.d/2-.15)),look))
  }
  const south=ID,east=rot(0,quarter),sand=skin(0xa8a294),grey=skin(0x8f9a97)
  hall(751.5,-1541,{nx:5,nz:6,levels:2},'WORKSHOP','Workshop',[skin(0x3d5a6b),skin(0x7f93a0,HALL)],0x3d5a6b,east)
  hall(813,-1546,{nx:4,nz:7,levels:2},'BAG STORE','Bag store',[sand,sand],0x6f5a3e,east)
  hall(783,-1441,{nx:4,nz:4,levels:5},'CEMENT MILL','Cement mill',[skin(0x767f7b),grey,grey,skin(0xa5aeaa,HALL),grey],0x56645f,south)
  hall(800,-1420,{nx:3,nz:2,levels:1},'CHANGING ROOMS','Changing rooms',[skin(0xb3a68f,HALL)],0x7a4a3a,south)
}
// Tall lamps, boards, barrels, tyres and cones, all of them loose.
function things(kit){
  const {rng}=kit
  const mast=(x,z,yaw)=>kit.prop('lamp',x,z,vec(.5,11,.5),[steel(0,5.5,0,.24,11,.24,0x8f9696,ID,'drum'),steel(0,11,0,2.6,.16,.2,DARK),
    ...[-1,-.35,.35,1].map(k=>part(k,10.9,-.16,.5,.4,.14,0xffe9c0,M.GLOW)),part(0,.1,0,.9,.4,.9,0x9a958a,M.CONCRETE)],rot(0,yaw),null,FLOOR)
  for(const [x,z,yaw] of [[950,-1540,2],[906,-1470,.6],[852,-1500,-1.6],[985,-1500,2.4],[850,-1612,-2.6],[948,-1412,.4],[770,-1512,1],[800,-1570,-.8],[798,-1452,1.8],[740,-1484,-1.2]])mast(x,z,yaw)
  const board=(text,x,z,yaw,w=3.2)=>kit.prop('sign',x,z,vec(w,2.8,.16),[...SIDES.map(s=>steel(s*w*.4,1.2,-.05,.1,2.4,.1,0x9a9d9f)),part(0,2,0,w,1.1,.06,WARN,M.METAL),kit.sign(text,0,2,.04,w*.86,.62,0x1d1c1a)],rot(0,yaw),null,FLOOR)
  board('BLASTING',949,-1558,-.9)
  board('BLASTING',998.3,-1557,quarter)
  board('KEEP OUT',975,-1477.5,-quarter)
  board('KEEP OUT',878,-1486,.4)
  board('GREYROCK',850.6,-1410.4,0,3.6)
  board('CEMENT',828.6,-1410.2,0)
  // Old tyres of the haul trucks lie by the workshop and mark the turning place.
  const tyre=(x,z,flat=true)=>kit.prop('tyre',x,z,vec(2.7,flat?1:2.7,flat?2.7:1),[part(0,flat?.5:1.35,0,2.8,1,2.8,0x1a1c1f,M.TIRE,flat?ID:rot(quarter),'barrel'),part(0,flat?.5:1.35,0,1.5,1.04,1.5,0x3a3c3e,M.PLAIN,flat?ID:rot(quarter),'drum')],rot(0,rng()*TAU),null,FLOOR)
  for(const [x,z] of [[770,-1530],[773,-1527],[770.5,-1523.5],[934.6,-1488],[934.8,-1500],[934.6,-1512],[905,-1424]])tyre(x,z)
  for(let i=0;i<14;i++){
    const [x,z]=i<6?[738+rng()*6,-1468+rng()*6]:i<10?[960+rng()*5,-1492+rng()*5]:[872+rng()*6,-1480+rng()*6],color=[0x2f5f7a,0xb0392c,0x3f5f46][i%3]
    kit.prop('barrel',x,z,vec(.6,.9,.6),[steel(0,.45,0,.58,.88,.58,color,ID,'drum'),steel(0,.45,0,.61,.05,.61,color,ID,'drum'),steel(0,.9,0,.5,.03,.5,DARK,ID,'drum')],ID,null,FLOOR)
  }
  for(let i=0;i<16;i++){
    // Cones around the place where the rock will come down.
    kit.prop('cone',i<8?944.6+i*1.7:943.4,i<8?-1556.5:-1557-(i-7)*1.7,vec(.42,.7,.42),[part(0,.36,0,.36,.7,.36,0xe0642a,M.PLAIN,ID,'cone'),part(0,.03,0,.44,.05,.44,0x2a2a2a,M.PLAIN)],ID,null,FLOOR)
  }
}
// Posts and wire along the streets, with gaps for the gates.
function fences(kit){
  const run=(x0,z0,x1,z1)=>{
    const long=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(long/12)),yaw=Math.atan2(x1-x0,z1-z0)
    for(let i=0;i<n;i++){
      const w=long/n,x=x0+(x1-x0)*(i+.5)/n,z=z0+(z1-z0)*(i+.5)/n,parts=[part(0,1.15,0,.03,2,w,0x9aa09c,M.LOUVER,ID,'box',110)]
      for(let k=0;k<3;k++)parts.push(steel(0,1.2,(k/2-.5)*(w-.1),.09,2.4,.09,0x8f9696,ID,'drum'))
      parts.push(link(vec(0,2.2,-w/2),vec(0,2.2,w/2),.05,0x8f9696,M.METAL,'rod'))
      kit.prop('fence',x,z,vec(.14,2.4,w),parts,rot(0,yaw))
    }
  }
  // The plots end at the kerb.
  const IN=.6,west=PIT.x0+IN,east=PIT.x1-IN,gate=PIT.z1-IN,left=WORKS.x0+IN,right=WORKS.x1-IN
  run(west,PIT.z0+2,west,-1569.5)
  run(west,-1555,west,-1424)
  run(PIT.x0+18,gate,948,gate)
  run(east,-1548,east,-1416)
  run(left,WORKS.z0+2,left,-1420)
  run(right,WORKS.z0+2,right,-1440)
  run(WORKS.x0+6,gate,808,gate)
}
export function yard(kit){
  machines(kit)
  explosives(kit)
  shelter(kit)
  weighbridge(kit)
  buildings(kit)
  things(kit)
  fences(kit)
  // Workers stand about in the pit, beside the shelter, and between the silos.
  kit.place('Blasting pit',962,-1534,'crowd')
  kit.place('Cement works',797,-1502,'crowd')
}
