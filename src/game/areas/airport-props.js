import {MAT as M,ID,part,rot,vec} from '../common.js'
import {AMBER,BLACK,CHALK,DARK,FLOOR,GALV,NAVY,SAFETY,SIDES,SILVER,STEEL,STONE,TEAL,WHITE,WHITE_LIGHT,YELLOW,
  hull,lamp,member,quarter,rod,trim,tyre} from './airport-parts.js'
import {rich} from './airport-rich.js'

// Everything small on and around the apron. Things with wheels are loose props
// that a car, a blast or the wash of an engine moves; trucks full of fuel are
// small structures, because they have to burn.
const CLEAR=0x9fc6cc,GLASS=0x0d1418
const loose=(kit,kind,x,z,size,parts,yaw,mass,floor=FLOOR)=>{
  const o=kit.prop(kind,x,z,vec(...size),parts,rot(0,yaw),null,floor)
  o.mass=mass
  return o
}
const wheels=(w,d,r=.24,wide=.2)=>SIDES.flatMap(s=>SIDES.map(t=>tyre(s*w,r,t*d,r,wide)))

// ---- the train for the luggage ----
const BAGS=[0x23394d,0x7c2f28,0x2f5c46,0x1d1e20,0x8a6b3f,0x57606a,0xa8562c]
function cart(kit,x,z,yaw,n){
  const parts=[...wheels(.62,.85,.2,.14),part(0,.44,0,1.5,.12,2.5,STEEL,M.METAL),part(0,2.02,0,1.6,.07,2.6,YELLOW,M.METAL),
    ...SIDES.flatMap(s=>SIDES.map(t=>part(s*.72,1.22,t*1.2,.06,1.6,.06,GALV,M.METAL))),part(0,1.25,0,.04,1.5,2.4,GALV,M.METAL)]
  for(let i=0;i<7;i++){
    const s=i%2?1:-1,h=.36+.12*kit.rng()
    parts.push(part(s*.36,.52+h/2+(i>3?.44:0),-.9+(i%4)*.62,.58,h,.44+.2*kit.rng(),BAGS[(i*3+n)%BAGS.length],M.PLAIN,rot(0,kit.rng()*.3-.15),'rampBag'))
  }
  return loose(kit,'cart',x,z,[1.55,2.05,2.6],rich('rampCart',parts,{color:YELLOW}),yaw,.55)
}
function tractor(kit,x,z,yaw,color=YELLOW){
  return loose(kit,'tug',x,z,[1.5,1.7,2.9],rich('rampTractor',[...wheels(.62,.95,.33,.26),part(0,.62,.05,1.45,.5,2.7,color,M.CAB),part(0,.98,.95,1.4,.3,.8,color,M.CAB),
    part(0,1.05,-.35,1.2,.5,.12,BLACK,M.PLAIN),part(0,.95,-.05,1.1,.16,.5,BLACK,M.PLAIN),rod([.3,1,.62],[.3,1.36,.36],.05,DARK),part(.3,1.38,.35,.36,.04,.36,BLACK,M.PLAIN,rot(.5),'ring'),
    ...SIDES.flatMap(s=>[rod([s*.62,.9,-.55],[s*.62,1.66,-.5],.05,STEEL),rod([s*.62,.9,.62],[s*.62,1.66,.5],.05,STEEL)]),part(0,1.68,0,1.4,.06,1.2,WHITE,M.PLAIN)],{color,mat:M.CAB}),yaw,2.6)
}
// Along its own -Z the tractor pulls, the carts follow.
export function luggageTrain(kit,x,z,yaw,n=3){
  const back=vec(0,0,1).applyQuaternion(rot(0,yaw))
  tractor(kit,x,z,yaw+Math.PI)
  for(let i=0;i<n;i++)cart(kit,x+back.x*(3.2+i*2.95),z+back.z*(3.2+i*2.95),yaw,i)
}
// The low, heavy tug that pushes aircraft off the stand.
export function pusher(kit,x,z,yaw){
  return loose(kit,'tug',x,z,[2.7,1.6,5.4],rich('rampPusher',[...wheels(1.1,1.65,.5,.42),part(0,.72,0,2.6,.62,5.3,SAFETY,M.CAB),part(0,1.1,.9,2.5,.22,3.3,SAFETY,M.CAB),
    part(0,1.45,-1.75,1.9,.85,1.4,WHITE,M.CAB),part(0,1.55,-1.75,1.95,.5,1.44,GLASS,M.CAB),part(0,1.92,-1.75,1.7,.08,1.3,WHITE,M.PLAIN),
    lamp(0,2.06,-1.75,.2,.2,.2,0xffab2e,'ball'),rod([0,.5,2.6],[0,.5,6],.14,YELLOW)],{color:SAFETY,mat:M.CAB}),yaw,11)
}
export function stairs(kit,x,z,yaw){
  const steps=Array.from({length:13},(_,i)=>part(0,.42+i*.2,2.2-i*.3,1.4,.05,.32,GALV,M.VENT))
  return loose(kit,'stairs',x,z,[2,3.9,5],rich('rampStairs',[...wheels(.8,1.4,.3,.22),part(0,.5,0,1.9,.3,4.4,WHITE,M.CAB),...steps,
    part(0,2.98,-1.95,1.7,.1,1.1,GALV,M.VENT),...SIDES.flatMap(s=>[rod([s*.76,.62,2.3],[s*.76,3,-1.5],.16,WHITE,M.CAB,'box'),rod([s*.76,1.5,2.3],[s*.76,3.9,-1.5],.06,TEAL),
      rod([s*.76,3.95,-1.5],[s*.76,3.95,-2.4],.06,TEAL),...[0,1,2,3].map(i=>rod([s*.76,.6+i*.72,2.2-i*1.2],[s*.76,1.5+i*.74,2.2-i*1.2],.05,TEAL)),rod([s*.7,.6,-1.7],[s*.7,2.95,-1.7],.12,STEEL)])],{color:WHITE,mat:M.CAB}),yaw,2.4)
}
export function beltLoader(kit,x,z,yaw){
  return loose(kit,'loader',x,z,[1.9,2.1,6.4],rich('rampLoader',[...wheels(.76,1.5,.34,.26),part(0,.66,.3,1.8,.5,4.2,YELLOW,M.CAB),part(.55,1.2,1.2,.6,.6,.9,YELLOW,M.CAB),part(.55,1.5,.9,.5,.1,.5,BLACK,M.PLAIN),
    part(-.3,1.5,-.4,.84,.16,6.6,STEEL,M.METAL,rot(-.2)),part(-.3,1.6,-.42,.66,.04,6.5,BLACK,M.PLAIN,rot(-.2)),...SIDES.map(s=>part(-.3+s*.43,1.62,-.42,.05,.12,6.5,SILVER,M.METAL,rot(-.2)))],{color:YELLOW,mat:M.CAB}),yaw,3)
}
// Freight in round-shouldered boxes of aluminium, some below a net.
export function freight(kit,x,z,yaw,tint=SILVER){
  return loose(kit,'crate',x,z,[2.4,1.7,1.6],rich('rampFreight',[part(0,.08,0,2.44,.12,1.62,GALV,M.METAL),part(0,.94,0,2.3,1.56,1.52,tint,M.LOUVER),part(0,1.72,0,2.32,.05,1.54,GALV,M.METAL),
    trim(part(0,.98,.78,1.3,1.1,.03,CHALK,M.PLAIN)),...SIDES.map(s=>part(s*1.15,.94,.74,.08,1.56,.08,GALV,M.METAL))],{color:tint,mat:M.METAL}),yaw,.9)
}
export function cone(kit,x,z,floor=FLOOR){
  return loose(kit,'cone',x,z,[.42,.72,.42],rich('kerbCone',[part(0,.03,0,.42,.05,.42,BLACK,M.PLAIN),part(0,.38,0,.3,.68,.3,0xe5521b,M.PLAIN,ID,'cone'),part(0,.42,0,.17,.1,.17,CHALK,M.PLAIN,ID,'drum')],{color:0xe5521b}),0,.02,floor)
}
// Blocks and a power cart below the nose of a parked aircraft.
export function powerCart(kit,x,z,yaw){
  return loose(kit,'cart',x,z,[1.5,1.5,2.6],rich('rampPower',[...wheels(.6,.9,.24,.18),part(0,.95,0,1.45,1.1,2.4,TEAL,M.CAB),part(0,1.1,1.22,1,.6,.04,DARK,M.LOUVER),part(0,1.56,-.6,.5,.16,.5,STEEL,M.METAL,ID,'drum')],{color:TEAL,mat:M.CAB}),yaw,1.6)
}

// ---- trucks that burn ----
const cabin=(z,color,w=2.4)=>[part(0,1.65,z,w,1.7,1.9,color,M.CAB),part(0,2,z-.02,w+.03,.75,1.6,GLASS,M.CAB),part(0,2.05,z-.94,w-.3,.8,.06,GLASS,M.GLASS),part(0,.75,z-.9,w,.5,.4,DARK,M.PLAIN),
  ...SIDES.map(s=>lamp(s*.85,.95,z-1.11,.34,.2,.05,WHITE_LIGHT)),lamp(0,2.62,z,.9,.16,.26,0xffab2e)]
const axles=(list,w=1.02,r=.5)=>list.flatMap(z=>SIDES.map(s=>tyre(s*w,r,z,r,.36)))
export function fuelTruck(kit,x,z,yaw,n){
  return kit.structure({name:'Fuel truck '+n,category:'structure',x,y:FLOOR,z,yaw,members:[
    member('chassis',5,110,rich('rampFuelCab',[...axles([-2.9,1.6,2.8]),part(0,.86,0,1.1,.3,8.6,DARK,M.METAL),...cabin(-3.3,WHITE),part(0,1.05,3.9,2.3,.9,.7,YELLOW,M.CAB)],{color:WHITE,mat:M.CAB}),[],{hulls:[hull(0,1.1,0,2.4,1.5,8.6),hull(0,2,-3.3,2.4,1.3,1.9)]}),
    member('tank',9,90,rich('rampFuelTank',[part(0,2.05,.9,2.3,5.9,1.9,WHITE,M.CAB,rot(quarter),'barrel'),...[-1.6,.9,3.4].map(v=>part(0,2.05,v,2.36,.1,1.96,SAFETY,M.METAL,rot(quarter),'barrel')),
      part(0,3.05,.9,.8,.08,5.4,GALV,M.VENT),...SIDES.map(s=>trim(kit.sign('AVFUEL',s*1.17,2.1,.9,2.6,.62,0xb8321f,rot(0,s*quarter))))],{color:WHITE,mat:M.CAB,keep:a=>a.shape==='barrel'&&a.color===WHITE}),['chassis'],{fuel:6,hulls:[hull(0,2.05,.9,2.2,1.8,5.9)]})
  ]})
}
export function crashTender(kit,x,z,yaw,n){
  const RED=0xc22a1a
  return kit.structure({name:'Crash tender '+n,category:'structure',x,y:FLOOR,z,yaw,members:[
    member('chassis',11,170,rich('rampTender',[...axles([-3,1.4,2.9],1.12,.62),part(0,1.1,0,1.4,.4,9,DARK,M.METAL),part(0,2.05,-3.5,2.8,1.9,2.2,RED,M.CAB),part(0,2.45,-3.52,2.84,.85,2.24,GLASS,M.CAB),
      part(0,1.15,-4.5,2.8,.6,.5,CHALK,M.CAB),...SIDES.map(s=>lamp(s*1,1.5,-4.63,.36,.24,.05,WHITE_LIGHT)),lamp(0,3.12,-3.4,1.9,.18,.3,0x3a78ff)],{color:RED,mat:M.CAB}),[],{hulls:[hull(0,1.2,0,2.7,1.7,9.2),hull(0,2.4,-3.5,2.8,1.4,2.2)]}),
    member('body',9,140,rich('rampTenderBody',[part(0,2.3,1.3,2.8,2,6.2,RED,M.CAB),part(0,1.7,1.3,2.84,.3,6.22,CHALK,M.CAB),part(0,3.36,1.3,2.5,.12,5.8,GALV,M.VENT),
      ...SIDES.flatMap(s=>[-.6,1.3,3.2].map(v=>trim(part(s*1.42,2.55,v,.04,1.1,1.6,SILVER,M.LOUVER,ID)))),rod([0,3.4,-.9],[0,3.9,-1.6],.3,STEEL),rod([0,3.9,-1.6],[0,4.1,-3.4],.2,CHALK)],{color:RED,mat:M.CAB}),['chassis'],{burst:'water',hulls:[hull(0,2.4,1.3,2.8,2.1,6.2)]})
  ]})
}

// ---- light over the apron ----
// A mast of 16 m with three pairs of lamps that look down. It counts as a street
// lamp, so it lights the ground at night and goes out with the power.
export function floodMast(kit,x,z,yaw=0){
  const high=16,parts=[part(0,.4,0,1.2,.8,1.2,STONE,M.CONCRETE,ID,'drum'),part(0,high/2,0,.34,high,.34,GALV,M.METAL,ID,'drum'),part(0,high,0,5.4,.2,.3,STEEL,M.METAL)]
  for(const u of [-2.3,-.8,.8,2.3])parts.push(part(u,high-.22,.35,1,.26,.7,STEEL,M.METAL,rot(-.35)),trim(part(u,high-.38,.4,.86,.06,.56,0xffe9c4,M.GLOW,rot(-.35))))
  return Object.assign(kit.prop('lamp',x,z,vec(.5,high,.5),rich('kerbMast',parts),rot(0,yaw),null,FLOOR),{mass:1.5})
}

// ---- in front of the building ----
export function busShelter(kit,x,z,yaw){
  return loose(kit,'shelter',x,z,[6.4,2.7,1.9],rich('kerbShelter',[...SIDES.flatMap(s=>SIDES.map(t=>part(s*3,1.3,t*.8,.1,2.6,.1,STEEL,M.METAL))),part(0,2.66,.1,6.6,.12,2.1,TEAL,M.METAL),part(0,1.35,.84,5.9,2,.04,CLEAR,M.GLASS),
    ...SIDES.map(s=>part(s*3.04,1.35,.1,.04,2,1.4,CLEAR,M.GLASS)),part(0,.48,.5,4.2,.08,.42,0x9a6b3f,M.WOOD),...SIDES.map(s=>part(s*1.8,.24,.5,.08,.46,.36,STEEL,M.METAL)),
    lamp(0,2.56,.1,3.2,.05,.14,AMBER)],{color:TEAL}),yaw,.6)
}
export function taxiSign(kit,x,z){
  return loose(kit,'sign',x,z,[.9,2.9,.2],rich('kerbTaxi',[part(0,1.45,0,.1,2.9,.1,STEEL,M.METAL,ID,'rod'),part(0,2.6,0,1.5,.56,.14,YELLOW,M.METAL),...SIDES.map(s=>trim(kit.sign('TAXI',0,2.6,s*.085,1.1,.36,BLACK,rot(0,s>0?0:Math.PI))))],{color:YELLOW}),0,.06)
}
export function bench(kit,x,z,yaw){
  return loose(kit,'bench',x,z,[2.6,.85,.7],rich('kerbBench',[part(0,.45,0,2.6,.08,.5,0x9a6b3f,M.WOOD),part(0,.75,.26,2.6,.3,.06,0x9a6b3f,M.WOOD,rot(.15)),...SIDES.map(s=>part(s*1.05,.22,0,.08,.44,.5,STEEL,M.METAL))],{color:0x9a6b3f,mat:M.WOOD}),yaw,.07)
}
// A row of seats in the hall, back to back.
export function seats(kit,x,z,yaw,color=NAVY){
  return loose(kit,'bench',x,z,[3.2,.9,1.3],rich('hallSeats',[part(0,.36,0,3.2,.08,.14,SILVER,M.METAL),...SIDES.map(s=>part(s*1.3,.18,0,.1,.36,1,SILVER,M.METAL)),
    ...SIDES.flatMap(s=>[-1.2,-.4,.4,1.2].flatMap(u=>[part(u,.45,s*.33,.68,.1,.5,color,M.PLAIN),part(u,.74,s*.09,.68,.5,.07,color,M.PLAIN,rot(s*.14))]))],{color}),yaw,.12)
}
export function trolleys(kit,x,z,yaw,n=6){
  const parts=[]
  for(let i=0;i<n;i++)parts.push(part(0,.3,i*.34,.62,.05,.7,SILVER,M.METAL),part(0,.66,i*.34+.34,.58,.72,.04,SILVER,M.LOUVER),part(0,1.03,i*.34+.42,.62,.05,.05,TEAL,M.PLAIN))
  return loose(kit,'cart',x,z,[.7,1.1,2.6],rich('hallTrolleys',parts.map(a=>({...a,p:a.p.clone().add(vec(0,0,-(n-1)*.17))})),{color:TEAL}),yaw,.09)
}
// A desk with its belt and a lit sign above it.
export function checkIn(kit,x,z,n){
  return loose(kit,'desk',x,z,[4.6,3.1,2.4],rich('hallDesk',[...SIDES.flatMap(s=>[part(s*1.2,.55,-.7,1.7,1.1,.7,WHITE,M.PLAIN),part(s*1.2,1.13,-.7,1.8,.07,.85,0x8d5a36,M.WOOD),part(s*1.2,1.4,-.6,.5,.36,.05,BLACK,M.PLAIN,rot(.15))]),
    part(0,.3,-.2,.6,.24,2.2,BLACK,M.PLAIN),part(0,1.5,1.05,4.6,3,.14,n%2?TEAL:NAVY,M.PLAIN),part(0,2.9,.2,4.6,.36,.14,DARK,M.METAL),...SIDES.map(s=>rod([s*2.1,0,.2],[s*2.1,2.9,.2],.07,STEEL)),
    trim(kit.sign('CHECK-IN',0,2.9,.11,2.4,.28,CHALK,rot(0,Math.PI)))],{color:n%2?TEAL:NAVY}),0,.8)
}
// A boom across the entrance of a car park.
export function barrier(kit,x,z,yaw){
  return loose(kit,'sign',x,z,[.5,1.15,.5],rich('kerbBarrier',[part(0,.55,0,.42,1.1,.42,YELLOW,M.METAL),...[0,1,2,3].map(i=>part(.5+i*.75,1,0,.75,.1,.07,i%2?0xc22a1a:CHALK,M.PLAIN))],{color:YELLOW}),yaw,.12)
}
// A lit board beside a taxiway: which runway it leads to.
export function runwayBoard(kit,x,z,yaw){
  return loose(kit,'sign',x,z,[2.6,1.3,.4],rich('kerbBoard',[...SIDES.map(s=>part(s*.9,.2,0,.1,.4,.1,STEEL,M.METAL)),part(0,.85,0,2.6,.9,.3,0xa61f16,M.PLAIN),...SIDES.map(s=>trim(kit.sign('09-27',0,.85,s*.16,2,.6,CHALK,rot(0,s>0?0:Math.PI))))],{color:0xa61f16}),yaw,.08,.24)
}
export function planter(kit,x,z,long=3){
  kit.box(x,.52,z,long,.6,1.1,STONE,M.CONCRETE)
  kit.box(x,.84,z,long-.2,.12,.9,0x5d7437,M.GRASS)
}
