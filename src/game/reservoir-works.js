import {ID,TAU,MAT as M,link,part,placed,rot,vec} from './common.js'
import {inscriptions} from './labels.js'
import {beam,join,ladder,railing} from './steelwork-parts.js'
import {model,PYLON} from './areas/power-shapes.js'
import {fireWall,galvanised,insulator,transformer} from './areas/power-yard.js'
import {groundAt} from './world.js'
import {AXIS,CREST,LEVEL,RADIUS,STEP,innerRadius,round} from './reservoir-plan.js'
import {shaped} from './reservoir-models.js'

// Everything around the wall of Stillwater Dam: the power house at its foot with
// three turbines, the transformers, the line over the ridge to Goldfield, and the
// tower in the lake where the water is taken in.
const pale=0xc2bba9,plaster=0xd6cfbb,trim=0x8b8577,steel=0x4b5a60,roofing=0x5b6163,green=0x3f6b5a,floor=0x9a9488
const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
const sign=(text,x,y,z,w,h,color,q=ID)=>Object.assign(part(x,y,z,w,h,.018,color,M.SIGN,q,'box',inscriptions.indexOf(text)),{cosmetic:true})

// The terrace on the eastern bank, with its walls against the brook. Its upper face
// is the floor of everything that stands there.
export const YARD={y:3,hall:{x:529,z:-1321},bays:[[517.6,541,-1347,-1300],[522.5,541,-1300,-1285]]}
export function terrace(){
  const parts=[],solid=a=>Object.assign(a,{solid:true})
  for(const [x0,x1,z0,z1] of YARD.bays){
    parts.push(solid(part((x0+x1)/2,YARD.y/2-3,(z0+z1)/2,x1-x0,YARD.y+6,z1-z0,floor,M.CONCRETE)))
    parts.push(part(x0-.1,YARD.y-.2,(z0+z1)/2,.5,.55,z1-z0+.2,trim,M.CONCRETE))
  }
  // Three mouths in the wall below the hall, where the water comes out again.
  for(const z of [-1330,-1321,-1312])parts.push(part(517.45,-.4,z,.4,4.4,4.4,0x14181a,M.WALL,rot(0,0,TAU/4),'barrel'),
    part(517.3,2.1,z,.7,.5,5.4,pale,M.CONCRETE),part(517.3,-.6,z-2.6,.7,5,.5,pale,M.CONCRETE),part(517.3,-.6,z+2.6,.7,5,.5,pale,M.CONCRETE))
  // The door to the galleries, where the terrace meets the wall.
  const angle=3.2*STEP,door=round(angle,innerRadius(YARD.y+1.2)+.15,YARD.y)
  parts.push(solid(shaped('damPortal',0x4f6d74,{at:door.setX(door.x+AXIS.x).setZ(door.z+AXIS.z),q:rot(0,-angle),mat:M.CONCRETE})))
  // Down to the ground, where the road from the farms ends.
  const a=vec(533,YARD.y,-1285.2),b=vec(532,groundAt(532,-1272)+.05,-1272),long=a.distanceTo(b)
  parts.push(solid(part((a.x+b.x)/2,(a.y+b.y)/2-.35,(a.z+b.z)/2,5.4,.7,long+.4,floor,M.CONCRETE,rot(Math.atan2(a.y-b.y,b.z-a.z),0))))
  return parts
}

// --- the power house --------------------------------------------------------------
// x is towards the hill, z along the hall. Five bays of six metres.
const WIDE=11.6,BAY=6,BAYS=5,HIGH=10.4
// A bay with a tall window, seen from outside with +Z to the viewer.
function windowBay(){
  const parts=[part(-2.35,HIGH/2,0,1.3,HIGH,.6,plaster,M.WALL),part(2.35,HIGH/2,0,1.3,HIGH,.6,plaster,M.WALL),
    part(0,.8,0,3.4,1.6,.6,plaster,M.WALL),part(0,HIGH-1.1,0,3.4,2.2,.6,plaster,M.WALL),
    part(-2.98,HIGH/2,.2,.5,HIGH,.9,pale,M.CONCRETE),part(0,HIGH-.2,.3,BAY,.5,1,pale,M.CONCRETE),part(0,.35,.12,BAY,.7,.8,trim,M.CONCRETE),
    part(0,1.68,.28,3.7,.2,.5,pale,M.CONCRETE),part(0,8.32,.24,3.8,.35,.4,pale,M.CONCRETE)]
  const pane=part(0,4.9,-.08,3.4,6.6,.05,0x9fb6b4,M.GLASS)
  parts.push(pane)
  for(const x of [-1.68,-.56,.56,1.68])parts.push(part(x,4.9,0,.09,6.6,.12,steel,M.METAL))
  for(let y=1.65;y<8.3;y+=1.1)parts.push(Object.assign(part(0,y,0,3.4,.07,.1,steel,M.METAL),{fine:true}))
  return parts
}
function hall(){
  const members=[],x=WIDE/2,at=i=>(i-(BAYS-1)/2)*BAY
  members.push({id:'floor',parts:[part(0,.06,0,WIDE,.12,BAY*BAYS,0x6f7a78,M.CONCRETE),part(-x+1.4,.13,0,1.4,.03,BAY*BAYS-2,0xc9a63a,M.PLAIN)],
    hulls:[hull(0,.05,0,WIDE,.12,BAY*BAYS)],mass:90,hp:900})
  for(let i=0;i<BAYS;i++)for(const [side,name] of [[-1,'west'],[1,'east']]){
    members.push({id:name+i,parts:placed(windowBay(),vec(side*x,0,at(i)),rot(0,side*TAU/4)),
      hulls:[hull(side*x,HIGH/2,at(i),.7,HIGH,BAY)],mass:44,hp:170,on:['floor'],brittle:true,joint:0})
  }
  for(let i=0;i<BAYS;i++)members.push({id:'roof'+i,parts:[part(0,HIGH+.18,at(i),WIDE+1.6,.36,BAY,roofing,M.ROOF),part(0,HIGH+.75,at(i),3.2,.9,BAY-1.2,0x9fb6b4,M.GLASS),
    part(0,HIGH+1.24,at(i),3.6,.12,BAY-.8,steel,M.METAL),part(-x-.7,HIGH+.55,at(i),.22,.6,BAY,pale,M.CONCRETE),part(x+.7,HIGH+.55,at(i),.22,.6,BAY,pale,M.CONCRETE),
    link(vec(-x+.4,HIGH-.3,at(i)-2),vec(x-.4,HIGH-.3,at(i)-2),.4,steel,M.METAL,'box')],
    hulls:[hull(0,HIGH+.2,at(i),WIDE+1.6,.5,BAY)],mass:38,hp:120,on:['west'+i,'east'+i],needs:2,brittle:true,joint:0})
  const end=at(BAYS-1)+BAY/2
  members.push({id:'north',parts:[part(0,HIGH/2,-end,WIDE,HIGH,.6,plaster,M.WALL),part(0,HIGH-.2,-end-.2,WIDE+1,.5,.9,pale,M.CONCRETE)],
    hulls:[hull(0,HIGH/2,-end,WIDE,HIGH,.7)],mass:60,hp:200,on:['floor'],brittle:true,joint:0})
  // The gate in the south stands open: one can look at the turbines, and walk in.
  const gate=4.6,wing=(WIDE-gate)/2,south=[part(-(gate+wing)/2,HIGH/2,end,wing,HIGH,.6,plaster,M.WALL),part((gate+wing)/2,HIGH/2,end,wing,HIGH,.6,plaster,M.WALL),
    part(0,HIGH-2.35,end,gate,4.7,.6,plaster,M.WALL),part(0,5.75,end+.2,gate+.8,.4,.6,pale,M.CONCRETE),part(0,HIGH-.2,end+.2,WIDE+1,.5,.9,pale,M.CONCRETE),
    part(-gate/2-.95,2.8,end+.45,1.7,5.4,.14,green,M.METAL),part(gate/2+.95,2.8,end+.45,1.7,5.4,.14,green,M.METAL),
    sign('STILLWATER',0,8.1,end+.33,6.6,1.05,0x2d3a3c),sign('POWER HOUSE',0,7.0,end+.33,4.4,.7,0x2d3a3c)]
  members.push({id:'south',parts:south,hulls:[hull(-(gate+wing)/2,HIGH/2,end,wing,HIGH,.7),hull((gate+wing)/2,HIGH/2,end,wing,HIGH,.7),hull(0,HIGH-2.35,end,gate,4.7,.7)],
    mass:48,hp:190,on:['floor'],brittle:true,joint:0})
  // A crane that lifts a rotor out, on rails along both walls.
  members.push({id:'crane',parts:[part(0,8.6,9,WIDE-1,.9,.5,0xd39a2c,M.METAL),part(0,8.6,10.6,WIDE-1,.9,.5,0xd39a2c,M.METAL),part(1.6,9.2,9.8,1.8,.7,2,0x6b6f70,M.METAL),
    link(vec(1.6,8.6,9.8),vec(1.6,5.6,9.8),.07,0x2f3335,M.METAL),part(1.6,5.4,9.8,.4,.6,.3,0xd39a2c,M.METAL),
    part(-x+.5,8.05,0,.3,.3,BAY*BAYS-1,steel,M.METAL),part(x-.5,8.05,0,.3,.3,BAY*BAYS-1,steel,M.METAL)],
    hulls:[hull(0,8.6,9.8,WIDE-1,.9,2.1)],mass:16,hp:90,on:['west4','east4'],needs:2,joint:1})
  for(let i=0;i<3;i++)members.push(turbine(i,vec(.4,.12,-9.5+i*7.6)))
  members.push({id:'desk',parts:[shaped('damDesk',0x54685f,{at:vec(x-1.1,.12,9.6),q:rot(0,-TAU/4)})],hulls:[hull(x-1.1,1.4,9.6,1,2.6,3.4)],mass:2,hp:40,on:['floor'],joint:0})
  return {name:'Stillwater power house',category:'structure',role:'powerhouse',area:'reservoir',x:YARD.hall.x,y:YARD.y,z:YARD.hall.z,yaw:0,members}
}
// A generator on its shaft: what one sees of a turbine above the floor.
const turbine=(i,p)=>({id:'turbine'+i,parts:[shaped('damTurbine',green,{at:p,q:rot(0,TAU/2)})],
  hulls:[hull(p.x,p.y+1.7,p.z,4.3,3.4,4.3)],mass:95,hp:240,on:['floor'],burst:'steam',joint:0,brittle:false})

// --- the tower in the lake ----------------------------------------------------------
const TOWER={k:-3.4,r:RADIUS+11}
function intake(){
  const foot=round(TOWER.k*STEP,TOWER.r),x=AXIS.x+foot.x,z=AXIS.z+foot.z,low=groundAt(x,z)-2,members=[],n=4,top=CREST+1.2,h=(top-low)/n
  for(let i=0;i<n;i++){
    const y=low+h*i,parts=[part(0,y+h/2,0,6.4,h,6.4,0xaaa598,M.CONCRETE,ID,'barrel')]
    // Slots with racks in front of them let the water in.
    if(i)for(let k=0;k<4;k++){
      const a=k*TAU/4+.4,q=rot(0,-a)
      parts.push(part(Math.cos(a)*3.12,y+h/2,Math.sin(a)*3.12,.3,h*.62,1.5,0x181c1d,M.WALL,q))
      for(const u of [-.5,-.17,.17,.5])parts.push(Object.assign(part(Math.cos(a)*3.32-Math.sin(a)*u,y+h/2,Math.sin(a)*3.32+Math.cos(a)*u,.07,h*.64,.07,0x596063,M.METAL,q),{fine:true}))
    }
    members.push({id:'shaft'+i,parts,hulls:[hull(0,y+h/2,0,5.4,h,5.4),hull(0,y+h/2,0,5.4,h,5.4,rot(0,TAU/8))],mass:260,hp:420,on:i?['shaft'+(i-1)]:[],brittle:true})
  }
  const roof=[part(0,top+.2,0,8.4,.4,8.4,pale,M.CONCRETE,ID,'barrel'),part(0,top+1.9,0,5.6,3,5.6,plaster,M.WALL,ID,'barrel'),
    part(0,top+4.2,0,7.2,1.7,7.2,0x4f6a62,M.METAL,ID,'cone'),part(0,top+5.4,0,.16,1.2,.16,steel,M.METAL,ID,'rod')]
  for(let k=0;k<6;k++){
    const a=k*TAU/6+.52
    roof.push(part(Math.cos(a)*2.76,top+2,Math.sin(a)*2.76,.16,1.4,.95,0x24383c,M.GLASS,rot(0,-a)))
  }
  const rail=Array.from({length:13},(_,k)=>vec(Math.cos(k/12*TAU)*4,top+.4,Math.sin(k/12*TAU)*4))
  members.push({id:'head',...join({parts:roof,hulls:[hull(0,top+.2,0,7.6,.4,7.6),hull(0,top+2.4,0,4.6,4,4.6)],mass:70},railing(rail,{color:steel})),hp:200,on:['shaft'+(n-1)],brittle:true})
  // The bridge to the crest: two girders and a deck, towards the axis of the arch.
  const way=vec(-foot.x,0,-foot.z).normalize(),a=way.clone().multiplyScalar(3.6).setY(top+.3),b=way.clone().multiplyScalar(TOWER.r-RADIUS+.2).setY(CREST+.5)
  const side=vec(way.z,0,-way.x),yaw=rot(0,Math.atan2(way.x,way.z)),long=a.distanceTo(b),mid=a.clone().lerp(b,.5)
  const deck=[part(mid.x,mid.y,mid.z,1.9,.12,long,0x555b5d,M.METAL,yaw)]
  for(const s of [-1,1])deck.push(link(a.clone().addScaledVector(side,s*.95).setY(a.y-.3),b.clone().addScaledVector(side,s*.95).setY(b.y-.3),.34,steel,M.METAL,'box'))
  members.push({id:'bridge',...join({parts:deck,hulls:[{p:mid.clone().setY(mid.y-.05),s:vec(1.9,.24,long),q:yaw}],mass:6},
    ...[-1,1].map(s=>railing([a.clone().addScaledVector(side,s*.92),b.clone().addScaledVector(side,s*.92)],{color:steel}))),hp:70,on:['head']})
  return {name:'Stillwater intake tower',category:'structure',role:'intake',area:'reservoir',x,y:0,z,yaw:0,members}
}

// --- the line to the farms -----------------------------------------------------------
const SIZE=.58
export const LINE=[[541,-1262],[551,-1212],[575,-1168],[604,-1141]]
const YAWS=LINE.map(([x,z],i)=>{
  const [ax,az]=LINE[Math.max(0,i-1)],[bx,bz]=LINE[Math.min(LINE.length-1,i+1)]
  return Math.atan2(bx-ax,bz-az)
})
const arms=PYLON.arms.flatMap(([y,long])=>[-1,1].map(s=>vec(s*long,y-PYLON.string,0)))
const tips=i=>[...arms,vec(0,PYLON.peak,0)].map(p=>p.clone().multiplyScalar(SIZE).applyQuaternion(rot(0,YAWS[i])).add(vec(LINE[i][0],groundAt(...LINE[i]),LINE[i][1])))
function wires(from,to,thick=.06){
  const parts=[]
  from.forEach((a,k)=>{
    const b=to[k],n=7,sag=a.distanceTo(b)**2/1400
    const at=t=>a.clone().lerp(b,t).setY(a.y+(b.y-a.y)*t-4*sag*t*(1-t))
    for(let i=0;i<n;i++)parts.push(link(at(i/n),at((i+1)/n),thick,0x33393c,M.METAL,'rod'))
  })
  return parts
}
function line(){
  const [ox,oz]=LINE[0],members=[],origin=vec(ox,0,oz),shift=vec(-ox,0,-oz)
  LINE.forEach(([x,z],i)=>{
    const p=vec(x-ox,groundAt(x,z)-.3,z-oz),q=rot(0,YAWS[i]),set=parts=>placed(parts.map(a=>({...a,p:a.p.clone().multiplyScalar(SIZE),s:a.s.clone().multiplyScalar(SIZE)})),p,q)
    const foot=PYLON.foot,blocks=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>part(a*foot,.2,b*foot,1.6,1.4,1.6,0xa9a498,M.CONCRETE)),strings=[]
    for(const [y,long] of PYLON.arms)for(const s of [-1,1])strings.push(insulator(s*long,y+.1-PYLON.string,0,PYLON.string,0x9fb0ab,ID,1.6))
    const box=(y0,y1,w)=>({p:p.clone().setY(p.y+(y0+y1)/2*SIZE),s:vec(w,(y1-y0)*SIZE,w),q})
    members.push({id:'foot'+i,parts:set([model('pylonFoot',galvanised),...blocks]),hulls:[box(0,16,3)],mass:4,hp:40},
      {id:'waist'+i,parts:set([model('pylonWaist',galvanised)]),hulls:[box(16,30,1.7)],mass:2.4,hp:32,on:['foot'+i]},
      {id:'head'+i,parts:set([model('pylonHead',galvanised),...strings]),hulls:[box(30,45,1.2),{p:p.clone().setY(p.y+36*SIZE),s:vec(8,1,.6),q}],mass:2.4,hp:30,on:['waist'+i]})
    if(!i)return
    const from=tips(i-1),to=tips(i)
    members.push(span('span'+i,wires(from,to),from[2],to[2],['head'+(i-1),'head'+i],origin,shift))
  })
  // From the transformers up to the first pylon.
  const top=tips(0),low=[526.5,532,537.5].flatMap(x=>[vec(x-.8,YARD.y+4,-1294.2),vec(x+.8,YARD.y+4,-1294.2)])
  members.push(span('drop',wires(top.slice(0,6),low,.05),top[2],low[2],['head0'],origin,shift))
  return {name:'Stillwater line',category:'mast',role:'pylon',area:'reservoir',x:ox,y:0,z:oz,yaw:0,members}
}
function span(id,parts,a,b,on,origin,shift){
  const box=beam(a.clone().sub(origin),b.clone().sub(origin),.2).hulls
  return {id,parts:placed(parts,shift),hulls:box,mass:.5,hp:14,on,needs:on.length,joint:0,brittle:false}
}

// --- all of it ------------------------------------------------------------------------
// Oil transformers in the size of a small station.
function trafo(i){
  const k=.6,def=transformer('Stillwater transformer '+(i+1),526.5+i*5.5,-1294.4,TAU/2)
  for(const m of def.members){
    m.parts=m.parts.map(a=>({...a,p:a.p.clone().multiplyScalar(k),s:a.s.clone().multiplyScalar(k)}))
    m.hulls=m.hulls.map(h=>({...h,p:h.p.clone().multiplyScalar(k),s:h.s.clone().multiplyScalar(k)}))
    m.mass*=.3
    if(m.fuel)m.fuel=7
  }
  return {...def,area:'reservoir',y:YARD.y}
}
// Horns on a mast that warn the valley.
export const SIRENS=[[523,-1256],[486,-1090]]
const siren=([x,z],i)=>({name:'Stillwater siren '+(i+1),category:'mast',role:'siren',area:'reservoir',x,y:groundAt(x,z)-.2,z,yaw:0,members:[
  {id:'mast',...join({parts:[part(0,4.6,0,.24,9.2,.24,0x8f979a,M.METAL,ID,'drum'),part(0,.2,0,1,.6,1,floor,M.CONCRETE),part(.34,1.6,0,.5,.8,.4,0x5d6769,M.METAL),
    shaped('damHorn',0xd6d1c2,{at:vec(0,9.5,0)})],
    hulls:[hull(0,4.6,0,.3,9.2,.3)],mass:.9},ladder(vec(0,.4,.2),7.6)),hp:30}]})

// A chain of floats across the lake that keeps driftwood from the gates: where each
// one swims. reservoir-wave.js draws them, because they rise and go with the water.
export function boom(){
  const a=round(-7.3*STEP,RADIUS+19),b=round(7.3*STEP,RADIUS+19),n=34,places=[]
  const at=t=>vec(AXIS.x+a.x+(b.x-a.x)*t,0,AXIS.z+a.z+(b.z-a.z)*t-13*4*t*(1-t))
  for(let i=0;i<n;i++){
    const {x,z}=at((i+.5)/n),d=at((i+1)/n).sub(at(i/n))
    if(groundAt(x,z)<LEVEL-.2)places.push({x,z,yaw:Math.atan2(-d.z,d.x),pale:i%4===0})
  }
  return places
}
export function works(){
  const walls=[529.3,534.8].map((x,i)=>{
    const w=fireWall(x,-1294.4)
    for(const m of w.members){m.parts=m.parts.map(a=>({...a,p:a.p.clone().multiplyScalar(.62),s:a.s.clone().multiplyScalar(.62)}));m.mass=14}
    return {...w,name:'Stillwater fire wall '+(i+1),area:'reservoir',y:YARD.y}
  })
  return [hall(),intake(),line(),...[0,1,2].map(trafo),...walls,...SIRENS.map(siren)]
}
