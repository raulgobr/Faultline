import {ID,MAT as M,TAU,part,rot,vec} from '../common.js'
import {LEVEL,treeParts} from '../forest-models.js'
import {BOXES,THINGS} from '../country-cover-kinds.js'
import {timberHouse,paints} from './hills-houses.js'
import {wires} from './hills-works.js'
import {box} from './hills-carpentry.js'
import {pine} from './pinewood-models.js'
import {logCabin,shop} from './pinewood-cabins.js'
import {steel,wood} from './pinewood-mill.js'
import {FLOOR,SIREN} from './pinewood-plan.js'

// The village: cabins and houses on the lot between Rampart Road and Sawmill
// Road, the shops on Timber Road, more cabins on Camp Lane, the rangers on the
// corner, and the poles that carry the wires.
const WEST=-TAU/4,EAST=TAU/4,NORTH=TAU/2,SOUTH=0
const GREEN=0x3f5b46
// Ferns, shrubs and stumps along the edges. They are only there to be looked at.
export function growth(kit,shape,x,z,k=1){
  const [w,h,d,sink]=BOXES[shape],stump=shape==='stub'
  kit.fixed(part(x,FLOOR+(h/2-sink)*k,z,w*k,h*k,d*k,stump?0x7d6e5e:0xffffff,M.COVER,rot(0,kit.rng()*TAU),shape,stump?THINGS.STIFF:THINGS.PLANT))
}
// Earth lies a hand above the lawn, or the two would flicker when seen from the air.
const PATH=.285

// ---- small things ----
const grown=(parts,h)=>parts.map(a=>({...a,p:a.p.clone().multiplyScalar(h),s:a.s.clone().multiplyScalar(h)}))
export function conifer(kit,x,z,kind='spruce',high=12+kit.rng()*8){
  return kit.prop('tree',x,z,vec(.5,high*.55,.5),grown(treeParts(kind,LEVEL.MIDDLE,0,Math.floor(kit.rng()*8)),high),rot(0,kit.rng()*TAU))
}
export function firewood(kit,x,z,turn,color=0x9a7850){
  const o=kit.prop('firewood',x,z,vec(2.4,1.25,.46),[pine('pineFirewood',0,0,0,color,M.WOOD)],rot(0,turn),null,FLOOR)
  o.mass=.62
  return o
}
// The block where wood is split, with the axe in it.
function block(kit,x,z){
  kit.prop('stump',x,z,vec(.5,.5,.5),[pine('pineLogB',0,.25,0,0x7a5a42,M.BARK,ID,[1,.083,1]),part(.05,.62,.02,.04,.62,.05,0xa9855a,M.WOOD,rot(0,.4,.5)),part(-.1,.42,-.04,.2,.12,.04,0x9aa0a4,M.METAL,rot(0,.4,.5))],ID,null,FLOOR-.01).mass=.08
  for(let i=0;i<7;i++)kit.box(x+(kit.rng()-.5)*2.2,FLOOR+.03,z+(kit.rng()-.5)*2.2,.12,.07,.34,0xb98f5c,M.WOOD,rot(0,kit.rng()*3))
}
export function kennel(kit,x,z,turn){
  kit.prop('kennel',x,z,vec(1,1.2,1.1),[pine('pineKennel',0,0,0,0x9b6b43,M.WOOD)],rot(0,turn),null,FLOOR).mass=.045
  const o=vec(.2,0,1.5).applyQuaternion(rot(0,turn))
  // Where a dog lies in the sun; the animals of the villages look here.
  ;(kit.city.dogs??=[]).push({p:vec(x+o.x,FLOOR,z+o.z),turn,area:kit.area.id})
}
export function table(kit,x,z,turn=0){
  kit.prop('picnic',x,z,vec(1.9,.8,1.6),[pine('pineTable',0,0,0,0x9b7a52,M.WOOD)],rot(0,turn),null,FLOOR).mass=.09
}
export const park=(kit,x,z,turn,kind='suv')=>(kit.city.yards??=[]).push({area:kit.area.id,customers:[{p:vec(x,.25,z),turn,kind}]})
const path=(kit,x0,z0,x1,z1,w=1.5)=>{
  const dx=x1-x0,dz=z1-z0,long=Math.hypot(dx,dz)
  kit.box((x0+x1)/2,PATH,(z0+z1)/2,w,.004,long,0x6b5b46,M.PLAIN,rot(0,Math.atan2(dx,dz)),'pineLane')
}
const patch=(kit,x,z,w,d,shape='pineMud',top=PATH-.012)=>kit.box(x,top,z,w,.004,d,0x6b5b46,M.PLAIN,rot(0,kit.rng()*.4-.2),shape)
export function puddle(kit,x,z,w,d,turn=0){
  kit.box(x,PATH+.012,z,w*1.25,.004,d*1.25,0x6b5b46,M.PLAIN,rot(0,turn),'pineMud')
  kit.box(x,PATH+.02,z,w,.012,d,0x4b5250,M.GLASS,rot(0,turn),'drum')
}

// ---- cabins ----
function houseAt(kit,x,z,yaw,form,color,mirror){
  const h=timberHouse(form,color,mirror)
  kit.structure({name:'House',category:'structure',x,y:FLOOR,z,yaw,members:h.members})
}
// One place between two streets: `s` is -1 for the western side, 1 for the eastern.
function place(kit,s,z,what,i){
  const {rng}=kit,x=s<0?-764:-747.6,yaw=s<0?WEST:EAST,street=s<0?-771.6:-740.4,out=x+s*5.9
  if(what.cabin)logCabin(kit,{x,z,yaw,panels:what.cabin,antlers:i%3===0})
  else houseAt(kit,x,z,yaw,what.form,what.paint,what.mirror??false)
  path(kit,street,z+(what.cabin?1.6*s:0),out,z+(what.cabin?1.6*s:0))
  const side=z+(what.cabin===1?5.4:8.6)*(i%2?1:-1)
  // The drive with what stands on it.
  patch(kit,(street+x)/2-s*.6,side,Math.abs(street-x)+1,4.4)
  park(kit,x+s*(what.form==='cottage'?5.6:4.4),side,yaw,['suv','van','hatch','suv'][i%4])
  const back=x-s*4.6
  firewood(kit,back+s*(what.cabin?.9:.2),z+(i%2?1.4:-1.4),yaw)
  if(i%2)block(kit,back-s*1.3,z+(i%4===1?3.4:-3.6))
  if(i%4===0)kennel(kit,x+s*4.6,z-(i%2?1:-1)*(what.cabin===2?7.4:5),yaw)
  if(i%3===1)kit.prop('line',back-s*1.8,z-2,vec(4.6,1.9,.3),[part(0,1,0,4.8,2,1.2,0xd8cfc0,M.PLAIN,ID,'hillLine')],rot(0,yaw),null,FLOOR).mass=.05
  conifer(kit,back-s*2+(rng()-.5)*2,z+9+(rng()-.5)*3,rng()<.7?'spruce':'birch')
}
function cabins(kit){
  const west=[{cabin:2},{cabin:1},{form:'bungalow',paint:'rust'},{cabin:2},{cabin:1}],east=[{cabin:1},{form:'cottage',paint:'sage'},{cabin:2},{cabin:1},{form:'farmhouse',paint:'cream'}]
  west.forEach((a,i)=>place(kit,-1,-1152+i*27.4,a,i))
  east.forEach((a,i)=>place(kit,1,-1154+i*27.8,a,i+1))
}

// ---- Timber Road ----
function shops(kit){
  const z=-988.7
  shop(kit,{x:-806.4,z,yaw:NORTH,text:'GENERAL STORE',clad:0x8f6b48,trim:0xe6dcc4,extra:goods})
  shop(kit,{x:-820,z,yaw:NORTH,text:'DINER',clad:0x7a3f33,trim:0xefe6d0,roof:0x4a4f52,door:0x2f4a44,extra:counter})
  shop(kit,{x:-833.6,z,yaw:NORTH,text:'BAR',clad:0x5f4a38,trim:0xb98f5c,roof:0x43392f,ink:0xe0a94a,extra:barRoom})
  // The pump of the store on its own island, and a tank under a lid beside it.
  const pump=[pine('pinePump',0,0,0,0xa8322a,M.METAL)]
  kit.structure({name:'Petrol pump',category:'structure',role:'pump',x:-795.4,y:.225,z:-994.2,yaw:NORTH,members:[
    steel('pump',pump,.55,[box(0,1.1,0,.7,2.2,.5),box(0,.09,0,1.5,.2,1)],[],{hp:42,fuel:7,burst:'gas',joint:.2})]})
  kit.box(-795.4,.262,-991.4,.8,.03,.8,0x6d7274,M.METAL,ID,'drum')
  // What stands before the doors.
  const bench=(x,color)=>kit.prop('bench',x,-994.6,vec(1.9,.9,.6),[part(0,.45,0,1.9,.9,.6,color,M.WOOD,ID,'hillSettee')],rot(0,NORTH),null,FLOOR)
  bench(-813.2,0x7c5a3c)
  bench(-826.8,0x5d4a38)
  firewood(kit,-840.6,-988,EAST)
  for(const [x,d] of [[-840,-994.6],[-812.9,-986]])kit.prop('barrel',x,d,vec(.68,.9,.68),[pine('pineBarrel',0,0,0,0x7d5a38,M.WOOD)],ID,null,FLOOR).mass=.09
  kennel(kit,-841.6,-983,NORTH+.6)
  // The school bus waits beside the pavement, its door to those who get in.
  patch(kit,-856,-992.4,13,4.6,'pineGrit')
  park(kit,-856,-992.5,TAU/4,'schoolbus')
  // Between the cabins on Camp Lane, each on a drive that comes in from the lane.
  for(const [x,turn,kind] of [[-818.2,SOUTH,'lorry'],[-814.2,NORTH,'suv'],[-833.5,SOUTH,'hatch'],[-857.5,NORTH,'van']]){
    patch(kit,x,-965.6,3.5,12)
    park(kit,x,-968.4,turn,kind)
  }
}
// Shelves with goods behind the windows, a counter, a stove.
function shelves(members,{W,D,B},color){
  const list=[]
  for(const x of [-3.6,-1.4,1.8,3.8])for(let k=0;k<3;k++)list.push(part(x,B+.3+k*.55,-1,1.8,.06,.5,color,M.WOOD),part(x+(k-1)*.2,B+.5+k*.55,-1,1.3,.3,.34,[0xb0452f,0x3f6a7a,0xd0a040,0x5f7f4a][(k+Math.round(x+4))%4],M.PLAIN))
  list.push(part(W*.3,B+.55,1.6,2.6,1.1,.6,0x7c5a3c,M.WOOD),pine('pineStove',-W*.36,B,-D*.3,0x2b2d2f,M.METAL),part(0,B+.012,0,W-.5,.03,D-.5,0x8b6c48,M.WOOD))
  for(const a of list)a.fine=true
  members.push(wood('inside',list,.6,[box(0,B+.8,-1,9,1.6,.5)],['base'],{hp:60}))
}
const goods=(members,o)=>{
  shelves(members,o,0x9b7a52)
  // Baskets and crates under the window.
  const list=[]
  for(let i=0;i<4;i++)list.push(part(-4.6+i*.95,.6,o.D/2+.55,.8,.5,.6,0xa9855a,M.WOOD),part(-4.6+i*.95,.88,o.D/2+.55,.7,.16,.5,[0xb03a2a,0xd89a2a,0x7a9a3a,0xc9b27a][i],M.PLAIN,ID,'orb'))
  members.push(wood('crates',list,.08,null,['walk'],{hp:20}))
}
const counter=(members,o)=>shelves(members,o,0x8a4a3a)
const barRoom=(members,o)=>{
  shelves(members,o,0x6b4a30)
  const crown=members.find(m=>m.id==='front')
  crown.parts.push(pine('pineAntlers',0,o.B+2.62,o.D/2+.02,0x8a6a48,M.WOOD))
}

// ---- the rangers ----
function rangers(kit){
  const look={logs:0x8a6a48,roof:GREEN,ridge:GREEN,trim:0xe0d6bd,window:'hillCraft',shutter:GREEN,door:GREEN,shingles:true}
  logCabin(kit,{x:-757,z:-984.6,yaw:NORTH,panels:2,antlers:true,name:'Ranger station',look,extra(members,{D}){
    members.find(m=>m.id==='porch').parts.push(kit.sign('RANGER STATION',0,2.72,D/2+2.42,4.4,.42,0xf0e6cc),part(0,2.72,D/2+2.37,4.7,.56,.06,0x4a3626,M.WOOD))
  }})
  path(kit,-757-1.6,-996,-757-1.6,-990.4,2)
  const map=kit.prop('mapboard',-767.6,-993.4,vec(3.2,2.9,.5),[pine('pineMapBoard',0,0,0,GREEN,M.WOOD)],rot(0,NORTH),null,FLOOR)
  map.mass=.21
  kit.prop('signpost',-774.4,-998.2,vec(.3,2.7,.3),[pine('pineSignpost',0,0,0,0x9b7a52,M.WOOD)],rot(0,NORTH+.5),null,FLOOR).mass=.09
  // Jeeps of the station, ready to go.
  patch(kit,-744.6,-985,10,15)
  park(kit,-744.2,-988,NORTH,'suv')
  park(kit,-748.2,-971.4,EAST,'suv')
  kit.vehicle('patrol',-741,-983,0)
  flag(kit,-764.6,-995.6)
  siren(kit)
  for(const [x,z] of [[-771,-971],[-739,-967],[-758,-964],[-768,-977]])conifer(kit,x,z)
  firewood(kit,-766.6,-980,WEST)
  kennel(kit,-764.2,-973,SOUTH)
}
function flag(kit,x,z){
  kit.structure({name:'Flagpole',category:'structure',role:'flag',x,y:FLOOR,z,members:[steel('pole',[part(0,4.2,0,.11,8.4,.11,0xd8d4c8,M.METAL,ID,'drum'),part(0,.15,0,.7,.3,.7,0x8f8d86,M.CONCRETE),
    part(.95,7.4,0,1.8,1.1,.03,GREEN,M.PLAIN),part(.95,7.4,0,.6,.6,.05,0xe8dfc6,M.PLAIN,rot(TAU/4),'drum')],.12,[box(0,4.2,0,.14,8.4,.14)],[],{hp:40})]})
}
// Four horns on a mast that wake the town, see pinewood-alarm.js.
function siren(kit){
  const {x,z,high}=SIREN
  kit.structure({name:'Siren',category:'structure',role:'siren',x,y:FLOOR,z,members:[
    steel('mast',[part(0,high/2,0,.24,high,.24,0x8f989b,M.METAL,ID,'drum'),part(0,.2,0,1.1,.5,1.1,0x8f8d86,M.CONCRETE),part(.3,1.5,0,.34,.8,.5,0x6f7a7d,M.LOUVER)],.55,[box(0,high/2,0,.28,high,.28)],[],{hp:75}),
    steel('horn',[pine('pineSiren',0,high+.05,0,0xd9a62e,M.METAL)],.16,[box(0,high+.4,0,.8,.8,1.5)],['mast'],{hp:35,joint:.2})]})
}

// ---- wires and what grows between the houses ----
function poles(kit){
  const line=(x,z,yaw,count,gap)=>kit.structure({...wires(count,gap),name:'Telephone line',x,y:FLOOR,z,yaw})
  line(-998,-1017.4,0,7,34)
  line(-774,-1020,TAU/4,5,36)
  line(-738,-1020,TAU/4,5,36)
}
// Who comes up the road through the wood is told where he is.
function welcome(kit,x,z,yaw){
  const post=s=>wood('post'+s,[pine(s<0?'pineLogA':'pineLogB',s*2.9,1.9,0,0x8d6a4c,M.BARK,ID,[.95,.64,.95]),part(s*2.9,.12,0,1.1,.5,1.1,0x8f8d86,M.CONCRETE)],.5,[box(s*2.9,1.9,0,.46,3.8,.46)],[],{hp:48})
  const board=[pine('pineLogA',0,3.66,0,0x8d6a4c,M.BARK,rot(0,0,TAU/4),[.7,1.18,.7])]
  for(let i=0;i<4;i++)board.push(part(0,1.5+i*.42,0,5.3-(i%2)*.16,.4,.12,i%2?0x5a4130:0x644a36,M.WOOD))
  board.push(kit.sign('PINEWOOD',0,2.32,.075,4.5,.9,0xf2e4bc),part(0,1.62,.07,4.3,.05,.03,0xd9b46a,M.WOOD),part(0,2.86,.07,4.3,.05,.03,0xd9b46a,M.WOOD))
  for(const u of [-1.6,1.6])board.push(part(u,3.24,0,.05,.6,.05,0x2f3438,M.METAL))
  kit.structure({name:'Welcome sign',category:'structure',role:'sign',x,y:FLOOR,z,yaw,members:[post(-1),post(1),wood('board',board,.45,[box(0,2.1,0,5.3,1.7,.16),box(0,3.66,0,6.6,.4,.4)],['post-1','post1'],{needs:2,hp:40})]})
  for(let i=0;i<9;i++)growth(kit,i%3?'fern':'thicket',x+(kit.rng()-.5)*8,z-.9-kit.rng()*1.6,.6+kit.rng()*.5)
}
export function village(kit){
  cabins(kit)
  welcome(kit,-796,-964,.42)
  shops(kit)
  rangers(kit)
  poles(kit)
  // Cabins on Camp Lane behind the shops.
  for(const [i,x] of [-806,-826,-846,-868].entries()){
    logCabin(kit,{x,z:-969.6,yaw:SOUTH,panels:i%2?1:2,antlers:i===1})
    firewood(kit,x+(i%2?4.4:7.4),-971,EAST)
  }
  for(const [x,z] of [[-797,-975],[-816,-976],[-836.5,-977],[-857,-978],[-878,-986],[-884,-975]])conifer(kit,x,z,kit.rng()<.75?'spruce':'larch')
  kit.place('GENERAL STORE',-806,-992,'crowd')
  kit.place('RANGER STATION',-757,-990,'landmark')
}
export {path,patch,paints}
