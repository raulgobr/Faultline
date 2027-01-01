import {vec,part,link,rot,ID,TAU,MAT as M} from '../common.js'
import {machine} from './reactor-models.js'
import {hull} from './power-yard.js'
import {SHEET,cladding,pale,piece} from './power-models.js'
import {PAINTED,STACK} from './power-cooling.js'

// What the two reactors need around them: the stack for the air of their
// buildings, the store with the pool for spent fuel, the pumps at the quay that
// cool them, and the diesels that drive those when the grid is gone.
const steel=0x4e595e,dark=0x32393d,concrete=0xb4afa3,red=0xa8392c,white=0xe0ddd3,yellow=0xd2a03a,blue=0x3f6b84
const out=(angle,r,y=0)=>vec(Math.sin(angle)*r,y,Math.cos(angle)*r)
const sheet=(x,y,z,w,h,d,color,q=ID)=>part(x,y,z,w,h,d,color,M.LOUVER,q,'box',SHEET)
const fine=a=>Object.assign(a,{fine:true})

// --- the vent stack ---------------------------------------------------------------
export const VENT={high:84,low:1.7,top:1.15}
export function ventStack(x,z){
  const {high,low,top}=VENT,members=[],n=3,tall=high/n
  for(let i=0;i<n;i++){
    const parts=[]
    for(let j=0;j<2;j++){
      const y=(i+(j+.5)/2)*tall,v=y/high,r=low+(top-low)*v,painted=i===2||i===1&&j===1
      parts.push(part(0,y,0,2*r,tall/2,2*r,painted?(i*2+j)%2?red:white:0xb9b4a8,M.CONCRETE,ID,'barrel',painted?PAINTED:STACK))
    }
    const r=low+(top-low)*(i+1)/n,deck=(i+1)*tall-1.4
    parts.push(piece('pwDeck',steel,{at:vec(0,deck),k:[(2*r+2.6)/10,.8,(2*r+2.6)/10]}),piece('pwCage',steel,{at:out(.9,low+(top-low)*(i+.5)/n+.42,i*tall),q:rot(0,.9),k:[1,tall/10,1]}))
    for(let k=0;k<3;k++)parts.push(part(...out(k*TAU/3+.4,r+1.2,deck+.7).toArray(),.5,.7,.5,0xff3f19,M.GLOW,ID,'drum'))
    if(i===n-1)parts.push(part(0,high+.03,0,2*top*.8,.12,2*top*.8,0x161412,M.PLAIN,ID,'barrel'),piece('pwRods',steel,{at:vec(0,high),k:[top/4,1,top/4]}))
    members.push({id:'part'+i,parts,hulls:[hull(0,(i+.5)*tall,0,1.8*(low+(top-low)*(i+.5)/n),tall,1.8*(low+(top-low)*(i+.5)/n))],mass:[96,70,48][i],hp:[180,130,110][i],brittle:true,on:i?['part'+(i-1)]:[],burst:'dust'})
  }
  return {name:'Vent stack',key:'vent',category:'structure',role:'stack',x,z,yaw:0,members}
}

// --- the fuel store ---------------------------------------------------------------
// A hall of concrete posts and steel sheet over a pool. Its long sides are open
// at the foot, so that one can walk in and look down into the blue.
export const POOL={wide:9,long:15,deep:12}
export function fuelStore(name,x,z,sign){
  const W=17,D=23,H=13.5,members=[]
  const post=(px,pz)=>[part(px,H/2,pz,.9,H,.9,concrete,M.CONCRETE),fine(part(px,.5,pz,1,1,1,yellow,M.STRIPE))]
  for(const s of [-1,1]){
    const parts=[],hulls=[]
    for(let i=0;i<5;i++){
      const pz=(i-2)*(D-1)/4
      parts.push(...post(s*(W/2-.45),pz))
      hulls.push(hull(s*(W/2-.45),H/2,pz,.9,H,.9))
    }
    // Sheet above a strip of glass, open below.
    parts.push(sheet(s*(W/2+.02),H-3.4,0,.3,6.8,D+.3,cladding),part(s*(W/2+.02),5.55,0,.12,1.9,D-.2,0x26363c,M.GLASS),part(s*(W/2+.02),4.5,0,.34,.24,D+.3,steel,M.METAL))
    hulls.push(hull(s*(W/2+.02),H-3.4,0,.3,6.8,D),hull(s*(W/2+.02),5.5,0,.16,2,D))
    parts.push(part(s*(W/2-1.1),H-3.1,0,.5,.7,D-1,dark,M.METAL))
    members.push({id:s<0?'west':'east',parts,hulls,mass:130,hp:210,on:[],burst:'dust',joint:0})
  }
  for(const s of [-1,1]){
    const parts=[sheet(0,H-3.4,s*(D/2+.02),W-.6,6.8,.3,cladding),part(0,5.55,s*(D/2+.02),W-1.2,1.9,.12,0x26363c,M.GLASS)],hulls=[hull(0,H-3.4,s*(D/2),W-1,6.8,.3)]
    for(const px of [-3,3]){parts.push(...post(px,s*(D/2-.45)));hulls.push(hull(px,H/2,s*(D/2-.45),.9,H,.9))}
    if(sign)parts.push({...sign,p:vec(0,H-3.2,s*(D/2+.2)),q:rot(0,s<0?Math.PI:0)})
    members.push({id:s<0?'north':'south',parts,hulls,mass:62,hp:170,on:[],burst:'dust',joint:0})
  }
  const roof=[part(0,H+.2,0,W+.8,.45,D+.8,0x8f9896,M.METAL),part(0,H+.7,0,5,.9,D-3,pale,M.LOUVER)]
  for(let i=0;i<6;i++)roof.push(part(0,H-.35,(i-2.5)*D/6,W-.9,.7,.34,steel,M.METAL))
  for(const px of [-4.4,4.4])for(let i=0;i<3;i++)roof.push(part(px,H-.8,(i-1)*7,.7,.2,2.4,0xd6ecff,M.GLOW))
  members.push({id:'roof',parts:roof,hulls:[hull(0,H+.3,0,W+.6,.7,D+.6)],mass:58,hp:150,on:['west','east','north','south'],needs:3,burst:'dust',joint:0})
  // The machine that lifts fuel runs on rails over the pool.
  const lift=[part(0,H-3,2,W-2.6,.9,.6,yellow,M.METAL),part(0,H-3,4.2,W-2.6,.9,.6,yellow,M.METAL),part(1.4,H-2.3,3.1,2.4,1.2,2.8,red,M.METAL),part(1.4,H-6,3.1,.34,7.4,.34,pale,M.METAL,ID,'drum'),part(-2.4,H-4.1,3.1,1.7,2,1.9,white,M.METAL),part(-2.4,H-3.9,3.1,1.74,.9,1.94,0x26363c,M.GLASS)]
  members.push({id:'lift',parts:lift,hulls:[hull(0,H-2.9,3.1,W-3,1.6,3)],mass:26,hp:70,on:['west','east'],needs:2,brittle:false,joint:0})
  members.push(pool())
  return {name,key:'fuel',category:'structure',role:'fuel',x,z,yaw:0,members}
}
// The pool: its rim, a rail that keeps people out, and the water, which the shader fills
// with depth: see `pool` in render/materials/reactor.js. `water` runs out of a basin
// that breaks, see power-plant.js.
export const POOL_WATER=298
function pool(){
  const {wide,long}=POOL,y=.26,parts=[],hulls=[]
  const side=(x,z,w,d)=>{
    parts.push(part(x,y+.2,z,w,.5,d,0xd5d8d2,M.CONCRETE),fine(part(x,y+1,z,Math.max(.05,w-.65),.05,Math.max(.05,d-.65),yellow,M.METAL)))
    hulls.push(hull(x,.64,z,w,1.28,d))
  }
  for(const s of [-1,1]){
    side(s*(wide/2+.35),0,.7,long+1.4)
    side(0,s*(long/2+.35),wide+1.4,.7)
    for(let i=0;i<=6;i++)parts.push(fine(part(s*(wide/2+.35),y+.72,(i-3)*(long+.7)/6,.05,.56,.05,yellow,M.METAL)))
    for(let i=1;i<=3;i++)parts.push(fine(part((i-2)*(wide+.7)/4,y+.72,s*(long/2+.35),.05,.56,.05,yellow,M.METAL)))
  }
  parts.push(part(0,y+.03,0,wide,.05,long,0x3c4a50,M.CONCRETE),Object.assign(part(0,y+.12,0,wide,.05,long,0x2a7fd0,M.CONCRETE,ID,'box',POOL_WATER),{water:true}))
  return {id:'pool',parts,hulls,mass:190,hp:520,on:[],burst:'water',joint:0}
}

// --- cooling water ----------------------------------------------------------------
// One of the two pump sets at the quay: two motors as tall as a man's house on a
// block of concrete in front of the screens, and the pipe that goes ashore.
export function pumpSet(name,x,z){
  const base=[part(0,.75,0,8.6,1.5,9.6,concrete,M.CONCRETE),part(-4.4,.2,0,.5,2.6,9.2,steel,M.METAL)],motors=[]
  for(let i=0;i<9;i++)base.push(part(-4.7,-.6,-4+i,.12,4.2,.5,0x59666b,M.METAL))
  for(const s of [-1,1]){
    motors.push(machine('nuMotor',blue,{at:vec(-.8,1.5,s*2.4)}),link(vec(.2,1.9,s*2.4),vec(3.9,1.9,s*2.4),1.3,0x4f7484,M.METAL,'drum'),part(2.4,1.9,s*2.4,.3,1.8,1.8,steel,M.METAL,ID),part(2.4,3.1,s*2.4,.9,.1,.9,red,M.METAL,ID,'barrel'))
  }
  return {name,category:'machine',role:'pump',x,z,yaw:0,members:[
    {id:'base',parts:base,hulls:[hull(0,.75,0,8.6,1.5,9.6)],mass:240,hp:420,on:[],burst:'dust',joint:0},
    {id:'motors',parts:motors,hulls:[-1,1].map(s=>hull(-.8,3.7,s*2.4,2.4,4.6,2.4)),mass:34,hp:60,on:['base'],brittle:false,burst:'water'}]}
}
// A bunker with one engine in it, louvres on both sides, two silencers on the roof.
export function dieselSet(name,x,z,sign){
  const W=17,D=9.6,H=6.6,body=[part(0,.3,0,W+.8,.6,D+.8,concrete,M.CONCRETE),part(0,H/2+.3,0,W,H,D,0xaeb0a6,M.CONCRETE),part(0,H+.45,0,W+.6,.4,D+.6,concrete,M.CONCRETE)]
  for(const s of [-1,1]){
    body.push(part(-4.4,3.3,s*(D/2+.05),4.8,3.6,.2,0x7b8a8f,M.LOUVER),part(3.8,2.6,s*(D/2+.04),3.4,4.2,.16,0x4b5a60,M.LOUVER),part(3.8,4.9,s*(D/2+.12),4,.24,.5,yellow,M.STRIPE))
    if(sign)body.push({...sign,p:vec(-4.4,6,s*(D/2+.06)),q:rot(0,s<0?Math.PI:0)})
  }
  body.push(part(W/2+.05,2,0,.16,3,2.2,steel,M.METAL),part(-W/2-1.6,1.9,0,2.6,3,4.2,0x8b9ca3,M.LOUVER))
  const stacks=[]
  for(const s of [-1,1])stacks.push(part(1.5,H+1.7,s*2,1.7,6.4,1.7,0xa9b0ae,M.METAL,rot(0,0,TAU/4),'drum'),link(vec(4.7,H+1.7,s*2),vec(5.6,H+1.7,s*2),.8,steel,M.METAL,'drum'),link(vec(5.6,H+1.5,s*2),vec(5.6,H+6.8,s*2),.8,steel,M.METAL,'drum'),part(5.6,H+6.9,s*2,1,.3,1,dark,M.METAL,ID,'drum'),part(-1,H+.9,s*2,.4,.9,1.4,steel,M.METAL),part(3.6,H+.9,s*2,.4,.9,1.4,steel,M.METAL))
  stacks.push(part(-5.4,H+1,0,3.4,.8,5.6,0x8b9ca3,M.LOUVER))
  return {name,category:'machine',role:'diesel',x,z,yaw:0,members:[
    {id:'engine',parts:body,hulls:[hull(0,H/2+.3,0,W,H,D)],mass:290,hp:260,on:[],fuel:12,burst:'gas',brittle:true},
    {id:'stacks',parts:stacks,hulls:[-1,1].map(s=>hull(1.5,H+1.7,s*2,6.4,1.7,1.7)).concat([-1,1].map(s=>hull(5.6,H+4,s*2,.9,5.6,.9))),mass:14,hp:36,on:['engine'],brittle:false}]}
}
