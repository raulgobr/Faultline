import {vec,part,placed,link,rot,ID,TAU,MAT as M} from '../common.js'
import {PYLON,model} from './power-shapes.js'

// High voltage: transformers, the switchyard with its gantries, and pylons.
export const galvanised=0x98a1a3
const grey=0x6d7a76,dark=0x39434a,porcelain=0x6b3d2a,glaze=0x9fb0ab,concrete=0xa9a498,alloy=0xc3c7c6
const Z90=rot(0,0,TAU/4)
export const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})

// A stack of porcelain sheds from (x,y,z) upwards, or along `q`.
export function insulator(x,y,z,high,color=porcelain,q=ID,fat=1){
  const a=model('insulator',color,M.PLAIN)
  a.p.set(0,a.p.y*high,0).applyQuaternion(q).add(vec(x,y,z))
  a.s.set(a.s.x*fat,a.s.y*high,a.s.z*fat)
  return {...a,q}
}

// --- transformers ------------------------------------------------------------

// Oil behind steel, 5 m long. When the tank breaks, it burns and blows up.
export function transformer(name,x,z,yaw=0){
  const tank=[
    part(0,.3,0,7.4,.6,4.6,concrete,M.CONCRETE),
    part(0,2.2,0,4.6,3.2,2.3,grey,M.METAL,ID,'trim'),part(0,3.86,0,4.8,.16,2.5,dark,M.METAL),
    part(-.5,5.1,-.75,3.3,.95,.95,grey,M.METAL,Z90,'drum'),
    part(-1.6,4.35,-.75,.14,.9,.14,dark,M.METAL),part(.7,4.35,-.75,.14,.9,.14,dark,M.METAL),
    part(2.62,1.7,1.4,.8,1.7,.55,0xc9b04a,M.METAL)
  ]
  tank[3].s.set(.95,3.3,.95)
  for(const s of [-1,1]){
    tank.push(part(s*2.95,2.05,0,.95,2.6,2.7,0x7d8985,M.LOUVER),part(s*2.95,3.45,0,1.05,.12,2.8,dark,M.METAL))
    for(const d of [-.8,.8])tank.push(part(s*3.47,2.05,d,.95,.1,.95,0x3a4246,M.VENT,Z90,'drum'))
  }
  for(let i=-2;i<=2;i++)for(const s of [-1,1])tank.push(part(i*.92,2.2,s*1.19,.1,2.9,.12,dark,M.METAL))
  const tops=[]
  for(let i=-1;i<=1;i++){
    const lean=rot(.2,0,-i*.2),foot=vec(i*1.35,3.9,.55),tip=vec(0,2.5,0).applyQuaternion(lean).add(foot)
    tops.push(part(foot.x,4.05,foot.z,.5,.36,.5,dark,M.METAL,lean,'drum'),insulator(foot.x,foot.y+.1,foot.z,2.3,porcelain,lean,1.5),
      part(tip.x,tip.y,tip.z,.3,.24,.3,alloy,M.METAL,lean,'drum'))
    tops.push(insulator(i*.8,3.9,-.05-.3,.9,porcelain,ID,1.1))
  }
  return {name,category:'machine',role:'transformer',x,z,yaw,members:[
    {id:'tank',parts:tank,hulls:[hull(0,2.1,0,6.9,3.9,2.7),hull(-.5,5.1,-.75,3.3,.95,.95)],mass:72,hp:46,on:[],fuel:9.5,burst:'gas'},
    {id:'bushings',parts:tops,hulls:[hull(0,5.2,.5,4.2,2.6,.9)],mass:2.4,hp:12,on:['tank']}
  ]}
}
// The wall that keeps the fire of one from the next.
export const fireWall=(x,z,yaw=0)=>({name:'Fire wall',category:'structure',x,z,yaw,members:[
  {id:'wall',parts:[part(0,3.1,0,.55,6.2,7.4,0xb0aa9d,M.CONCRETE),part(0,.2,0,1.3,.5,7.8,concrete,M.CONCRETE)],mass:58,hp:80,on:[],burst:'dust'}]})

// --- the switchyard ----------------------------------------------------------

// One row of the yard: gantries with a girder over every bay, and the breakers
// and isolators of the bays beside them, on porcelain. x runs along the row.
export function yardRow(name,x,z,{bays,bay=17,kind='breaker',yaw=0,switches=true}){
  const members=[],width=bays*bay,at=i=>i*bay-width/2
  for(let i=0;i<=bays;i++){
    const parts=[model('yardColumn',galvanised),part(0,.25,0,1.9,.7,1.9,concrete,M.CONCRETE)]
    members.push({id:'column'+i,parts:placed(parts,vec(at(i),0,0)),hulls:[hull(at(i),5.5,0,1.1,11,1.1)],mass:3.4,hp:26,on:[]})
  }
  for(let i=0;i<bays;i++){
    const x0=at(i)+bay/2,beam=[{...model('yardBeam',galvanised)}]
    beam[0].p.y+=11.1
    for(const a of [-1,0,1])for(const s of [-1,1])beam.push(insulator(a*4.6,10.7,s*.5,1.7,glaze,rot(TAU/2-s*.5),1.1))
    // The wires down to the switches hang on the girder as well.
    if(switches)for(const a of [-1,0,1])for(const [y,dz] of kind==='breaker'?[[4.8,3.56],[4.8,7.24]]:[[4.9,4.3]])
      beam.push(link(vec(a*4.6,9.1,.75),vec(a*4.6,y,dz),.05,0x33393c,M.METAL))
    members.push({id:'beam'+i,parts:placed(beam,vec(x0,0,0)),hulls:[hull(x0,11.1,0,bay-.7,1,1)],mass:3.1,hp:22,on:['column'+i,'column'+(i+1)],needs:2})
    if(!switches)continue
    const row=[]
    for(const a of [-1,0,1])row.push(...(kind==='breaker'?breaker:isolator)(a*4.6))
    members.push({id:'switch'+i,parts:placed(row,vec(x0,0,5.4)),hulls:[-1,0,1].map(a=>hull(x0+a*4.6,2.6,5.4,1.1,5.2,1.3)),mass:4.2,hp:16,on:[],burst:'gas'})
  }
  return {name,category:'machine',role:'yard',x,z,yaw,members}
}
// One phase each. A dead tank breaker with two horns, and a knife switch.
const breaker=x=>[
  part(x,.9,0,.5,1.8,1.3,galvanised,M.METAL),part(x,2.1,0,.95,2.6,.95,grey,M.METAL,rot(TAU/4),'drum'),
  insulator(x,2.3,-.8,2.5,porcelain,rot(-.42),1.5),insulator(x,2.3,.8,2.5,porcelain,rot(.42),1.5),
  part(x,4.75,-1.84,.2,.2,.5,alloy,M.METAL),part(x,4.75,1.84,.2,.2,.5,alloy,M.METAL),part(x+.52,1.5,.2,.5,.9,.6,0xb9bcb4,M.METAL)
]
const isolator=x=>[
  part(x-.0,1.35,-1.1,.26,2.7,.26,galvanised,M.METAL),part(x,1.35,1.1,.26,2.7,.26,galvanised,M.METAL),part(x,2.75,0,.34,.2,2.9,galvanised,M.METAL),
  insulator(x,2.85,-1.1,1.9,porcelain,ID,1.4),insulator(x,2.85,1.1,1.9,porcelain,ID,1.4),
  part(x,4.85,0,.11,.11,2.6,alloy,M.METAL),part(x,4.85,-1.1,.34,.16,.34,alloy,M.METAL),part(x,4.85,1.1,.34,.16,.34,alloy,M.METAL)
]

// --- pylons ------------------------------------------------------------------

const {foot,arms,string}=PYLON
// Where a wire hangs: half of them left, half of them right, and the one on
// top that catches the lightning. In the frame of the pylon.
export const hooks=[...arms.flatMap(([y,long])=>[vec(-long,y-string+.1,0),vec(long,y-string+.1,0)]),vec(0,PYLON.peak,0)]
// `sunk` metres of water under it need a caisson.
export function pylon(name,x,z,yaw,sunk=0){
  const members=[],ground=[],legs=[]
  const turn=rot(0,yaw)
  if(sunk){
    const base=[part(0,-sunk/2+.3,0,10.4,sunk+.6,10.4,concrete,M.CONCRETE),part(0,.72,0,10.9,.3,10.9,0xbcb6a8,M.CONCRETE)]
    for(const [sx,sz] of [[-1,-1],[1,1],[1,-1],[-1,1]])base.push(part(sx*5.3,-sunk/2,sz*5.3,.7,sunk+1.6,.7,0x3a2f27,M.BARK,ID,'drum'))
    members.push({id:'caisson',parts:base,hulls:[hull(0,-sunk/2+.35,0,10.6,sunk+.7,10.6)],mass:900,hp:900,on:[],burst:'dust'})
  }
  const lift=sunk?.85:0,up=v=>vec(0,v+lift,0)
  for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    ground.push(part(sx*foot,.3,sz*foot,1.3,.9,1.3,concrete,M.CONCRETE))
    legs.push(vec(sx,0,sz))
  }
  const shaft=(low,high,y0,y1,wide)=>legs.map(v=>{
    const a=link(v.clone().multiplyScalar(low).setY(y0+lift),v.clone().multiplyScalar(high).setY(y1+lift),wide,0)
    return {p:a.p,s:a.s,q:a.q}
  })
  const strings=[]
  for(const [y,long] of arms)for(const s of [-1,1])strings.push(insulator(s*long,y+.1-string,0,string,glaze,ID,1.15))
  members.push(
    {id:'foot',parts:placed([model('pylonFoot',galvanised),...ground],up(0)),hulls:shaft(foot,1.95,0,16,.5),mass:9,hp:42,on:sunk?['caisson']:[]},
    {id:'waist',parts:placed([model('pylonWaist',galvanised)],up(0)),hulls:shaft(1.95,1.05,16,30,.42),mass:5,hp:32,on:['foot']},
    {id:'head',parts:placed([model('pylonHead',galvanised),...strings],up(0)),
      hulls:[hull(0,37+lift,0,1.9,14,1.9),...arms.map(([y,long])=>hull(0,y+.7+lift,0,2*long,1.1,.7))],mass:5.5,hp:30,on:['waist']})
  return {name,category:'mast',role:'pylon',x,z,yaw,members,turn,lift}
}
