import {ID,MAT as M,clamp,rot,vec} from './common.js'
import {cabShapes} from './automotive-cab.js'
import {merge,round,sheet,steps,sweep,vertex} from './automotive-mesh.js'

// The truck that brings a squad: a flat cab over the front axle, a bed with two
// benches and a canvas on five hoops. y=0 is the road and -z is the front, as
// in fleet.js. The paint carries no insignia.
const OLIVE=0x626a4a,DEEP=0x474d38,CANVAS=0x77734f,LINING=0x3d3b2a,WOOD=0x6d5a3e
const IRON=0x3f4340,DARK=0x24282a,STEEL=0x8d9391,RUBBER=0x15181c,BLACK=0x101419
const LAMP=0xffefcb,STOP=0xe4271b,AMBER=0xffa426
const X=vec(1,0,0),ACROSS=rot(0,0,Math.PI*.5),ALONG=rot(Math.PI*.5)
const SIDES=[-1,1]

export const TRUCK_SIZE=[2.6,3,8]
export const SEATS=8
// The bed, the hinge of its tailgate and how far the gate swings down.
const FLOOR=1.22,FRONT=-1.36,REAR=3.9,LENGTH=REAR-FRONT
const HINGE=FLOOR+.02,DROP=2.78,SWING=2.6
const BAYS=4,BAY=LENGTH/BAYS
const HALF=1.21,EAVES=2.56,RISE=.44,HEM=1.74

// The cloth from the ridge (0) down over the shoulder to the hem (1). It hangs
// through between two hoops, and the hem is pulled up at the ropes.
const POWER=.72
function arch(t,slack=0,out=0){
  const curve=.58,wide=HALF+out-slack*.05
  if(t<curve){
    // The slope at the ridge is measured a little beyond it, on the far side.
    const angle=t/curve*Math.PI*.5,s=Math.sin(angle)
    return [wide*Math.sign(s)*Math.abs(s)**POWER,EAVES+(RISE+out-slack*.075)*Math.cos(angle)**POWER]
  }
  const down=(t-curve)/(1-curve)
  return [wide+.03*down,EAVES-down*(EAVES-HEM-slack*.045)]
}
const rows=[0,.05,.12,.2,.28,.35,.41,.46,.5,.54,.58,.66,.76,.88,1]
function canvasBay(){
  const cloth=out=>sheet(steps(0,1,6),rows,(u,t)=>{
    const sag=Math.sin(Math.PI*u),fold=.011*Math.sin(u*19+t*7)*sag*(t>.5?1:.35)
    const [x,y]=arch(t,sag,out)
    return [x+(t>.5?fold:0),y+(t<.5?fold:0),(u-.5)*BAY]
  },{flip:true})
  return merge(cloth(.012),cloth(-.004).reversed()).both()
}
// The front of the tent is closed. It reaches from the ridge to the board.
function canvasEnd(){
  const wall=sheet(rows,[0,.5,1],(t,d)=>{
    const [x,y]=arch(t)
    return [x,y+(HEM-y)*d,.035*Math.sin(d*Math.PI)*Math.cos(x*2)]
  })
  return merge(wall,wall.reversed().moved(0,0,.01)).both()
}
function hoop(){
  const path=[...rows].reverse().map(t=>{
    const [x,y]=arch(t,0,-.03)
    return vertex([x,t===1?FLOOR+.5:y,0],[0,0,1])
  })
  return sweep(path,round(.023,6)).both()
}
let shapes=null
export function truckShapes(){
  if(shapes)return shapes
  shapes={}
  for(const [name,mesh] of Object.entries({truckCanvas:canvasBay(),truckEnd:canvasEnd(),truckHoop:hoop()})){
    const box=mesh.bounds()
    shapes[name]=mesh.pack(box)
    boxes[name]=box
  }
  return shapes
}
const boxes={}
export {boxes as canvasBoxes}

function cab({u,box,line}){
  const cabs=cabShapes()
  const piece=(name,color,mat)=>{
    const {p,s}=cabs['army'+name].box
    return box(...p,...s,color,mat,ID,'army'+name)
  }
  piece('Cab',OLIVE,M.METAL)
  piece('Glass',0x18262b,M.GLASS)
  piece('Trim',0x14171b,M.PLAIN)
  piece('Bright',IRON,M.METAL)
  // Two flat panes meet at a post. A visor keeps the sun off them.
  line([0,1.83,-3.885],[0,2.58,-3.77],.06,OLIVE,M.METAL,'box')
  box(0,2.655,-3.83,1.98,.03,.22,DEEP,M.METAL,rot(-.16))
  box(0,.79,-3.93,2.5,.3,.16,DEEP,M.METAL,ID,'trim')
  box(0,2.885,-2.75,.78,.07,.78,DEEP,M.METAL,ID,'drum')
  for(const s of SIDES){
    const {p,s:size,yaw}=cabs.armyCab.lamp
    box(s*p[0],p[1],p[2],...size,LAMP,M.GLOW,rot(0,s*yaw),'trim')
    box(s*1.02,.94,-3.985,.17,.1,.05,AMBER,M.GLOW)
    // Tow hooks, and two steps up to the door.
    line([s*.62,.74,-3.99],[s*.62,.62,-4.02],.06,IRON)
    box(s*1.12,.62,-3.42,.24,.05,.42,DARK,M.METAL)
    box(s*1.12,.93,-3.46,.2,.05,.36,DARK,M.METAL)
    line([s*1.235,1.36,-2.44],[s*1.235,2.32,-2.44],.03,IRON)
  }
}

// Frame, tanks and tools between the axles, and the wheels.
function chassis(m){
  const {box,line,wheel}=m
  for(const s of SIDES){
    box(s*.43,.88,.02,.13,.24,7.62,IRON,M.METAL)
    wheel(m,s,1.05,-2.78,.56,.33,DEEP)
    for(const z of [1.5,2.79])wheel(m,s,1.05,z,.56,.33,DEEP)
    box(s*1.05,.66,3.62,.36,.62,.03,RUBBER)
    box(s*1.05,.86,-1.98,.36,.5,.03,RUBBER)
    for(const z of [1.5,2.79])line([0,.56,z],[s*.88,.56,z],.13,IRON)
    line([s*.43,.66,1.28],[s*.43,.66,3.02],.09,IRON,M.METAL,'box')
  }
  box(0,.56,1.5,.36,.36,.42,IRON,M.METAL,ID,'ball')
  box(0,.56,2.79,.36,.36,.42,IRON,M.METAL,ID,'ball')
  line([0,.56,-2.78],[0,.68,1.4],.08,IRON)
  // Fuel on the left, tool boxes on the right. The spare wheel leans against
  // the back of the cab, where nobody takes it for a fourth axle.
  box(-.98,.76,-.42,.52,1.34,.52,DEEP,M.METAL,ALONG,'drum')
  for(const z of [-.86,.02])box(-.98,.76,z,.545,.05,.545,IRON,M.METAL,ALONG,'drum')
  box(-.32,1.66,-1.64,1.1,.3,1.1,RUBBER,M.TIRE,rot(-Math.PI*.5),'tyre')
  box(-.32,1.66,-1.64,.7,.3,.7,DARK,M.METAL,rot(-Math.PI*.5),'rim')
  box(-.32,1.66,-1.64,.3,.68,.68,DEEP,M.METAL,rot(0,-Math.PI*.5),'steelR')
  box(-.32,1.05,-1.64,1.3,.09,.34,IRON,M.METAL)
  box(1,.77,-.52,.42,.44,1.24,OLIVE,M.METAL,ID,'trim')
  box(1.215,.79,-.52,.03,.3,1.02,DEEP,M.METAL)
  for(const z of [.28,.48])box(1.02,.8,z,.3,.46,.16,OLIVE,M.METAL,ID,'trim')
  line([1.06,.9,-1.7],[1.06,2.98,-1.7],.1,IRON)
  line([1.06,1.5,-1.7],[1.06,2.4,-1.7],.16,DARK,M.METAL,'drum')
  box(0,.74,-3.2,.7,.5,1.1,DARK,M.METAL)
}

function bed({u,box,line,joint}){
  box(0,FLOOR-.05,(FRONT+REAR)*.5,2.46,.1,LENGTH,WOOD)
  for(let i=0;i<5;i++)box(0,FLOOR-.16,FRONT+.35+i*1.22,2.3,.12,.1,IRON,M.METAL)
  box(0,FLOOR+.36,FRONT+.03,2.44,.72,.06,OLIVE,M.METAL)
  for(const s of SIDES){
    box(s*1.215,FLOOR+.29,(FRONT+REAR)*.5,.055,.58,LENGTH,OLIVE,M.METAL)
    box(s*1.245,FLOOR+.585,(FRONT+REAR)*.5,.075,.05,LENGTH,DEEP,M.METAL)
    box(s*1.245,FLOOR+.015,(FRONT+REAR)*.5,.075,.06,LENGTH,DEEP,M.METAL)
    for(let i=0;i<=BAYS*2;i++)box(s*1.25,FLOOR+.29,FRONT+.05+i*(LENGTH-.1)/(BAYS*2),.06,.56,.07,DEEP,M.METAL)
    // Slatted benches along both boards.
    for(const x of [.76,.9,1.04])box(s*x,FLOOR+.43,(FRONT+REAR)*.5,.11,.035,LENGTH-.3,WOOD).near=true
    for(let i=0;i<4;i++)for(const x of [.74,1.06])box(s*x,FLOOR+.2,FRONT+.5+i*1.5,.045,.42,.045,IRON,M.METAL).near=true
    box(s*.96,.98,REAR+.02,.26,.15,.06,BLACK)
    box(s*1.02,.98,REAR+.055,.12,.1,.03,STOP,M.GLOW)
    box(s*.89,.98,REAR+.055,.1,.1,.03,AMBER,M.GLOW)
  }
  box(0,.94,REAR-.04,1.5,.16,.1,IRON,M.METAL)
  box(0,.84,REAR+.03,.18,.18,.14,IRON,M.METAL)
  u.gate=joint(0,HINGE,REAR+.02,()=>{
    box(0,HINGE+.28,REAR+.02,2.4,.54,.055,OLIVE,M.METAL)
    box(0,HINGE+.54,REAR+.03,2.4,.045,.08,DEEP,M.METAL)
    for(const x of [-1.05,-.35,.35,1.05])box(x,HINGE+.28,REAR+.06,.07,.52,.05,DEEP,M.METAL)
    // Seen from behind while it hangs open, the inside has two foot rungs.
    for(const x of [-.6,.6])line([x-.16,HINGE+.32,REAR-.03],[x+.16,HINGE+.32,REAR-.03],.035,STEEL).near=true
  })
  u.gate.swing=u.gate.wanted=0
}

// Hoops stay when the cloth over them has burnt.
function tent({u,box,line}){
  truckShapes()
  const add=(name,z,color,mat)=>{
    const {p,s}=boxes[name]
    return box(p[0],p[1],p[2]+z,...s,color,mat,ID,name)
  }
  for(let i=0;i<=BAYS;i++)add('truckHoop',FRONT+.04+i*(LENGTH-.08)/BAYS,IRON,M.METAL).near=true
  // The flap over the tailgate is rolled up and tied to the last hoop. Every
  // entry is what burns in one go, from there on towards the cab.
  const rolled=(x,r,length,color)=>box(x,EAVES+RISE*.62,REAR+.02,r,length,r,color,M.PLAIN,ACROSS,'drum')
  u.canvas=[[rolled(0,.17,1.72,CANVAS),rolled(-.6,.19,.05,LINING),rolled(.6,.19,.05,LINING)]]
  for(let i=BAYS-1;i>=0;i--)u.canvas.push([add('truckCanvas',FRONT+(i+.5)*BAY,CANVAS,M.PLAIN)])
  u.canvas.push([add('truckEnd',FRONT+.05,LINING,M.PLAIN)])
  u.burnt=0
}

// Eight people sit in the shade of the canvas. They are part of the truck
// until they stand up, and cost nothing but a few boxes.
function passengers({u,box,line}){
  u.seated=[]
  for(let i=0;i<SEATS;i++){
    const s=i%2?1:-1,z=REAR-.62-Math.floor(i/2)*1.12+(i%2)*.1
    const lean=.05*Math.sin(i*2.4)
    const seat=[
      box(s*.9,2.03,z,.27,.56,.4,0x5b5a41,M.PLAIN,rot(0,0,s*.1),'trim'),
      box(s*.83,2.44,z+lean,.19,.24,.18,0x8a6a55,M.PLAIN,ID,'ball'),
      box(s*.835,2.51,z+lean,.29,.2,.27,0x5c6043,M.PLAIN,ID,'ball'),
      box(s*.62,1.73,z,.46,.15,.34,0x62603f,M.PLAIN,rot(0,0,s*.06),'trim'),
      box(s*.42,1.46,z,.14,.44,.32,0x5a583b,M.PLAIN,ID,'trim'),
      line([s*.5,1.3,z+.05],[s*.62,2.28,z-.03],.045,0x202126)
    ]
    for(const a of seat)a.near=true
    u.seated.push(seat)
  }
}

export function armyTruck(m){
  const {hull}=m
  hull(0,.92,0,2.2,.5,7.9,34)
  hull(0,1.86,-2.9,2.42,1.8,1.92,16)
  hull(0,1.52,1.1,2.5,.72,LENGTH,22)
  hull(0,2.42,1.1,2.44,1.1,LENGTH,5)
  hull(0,.42,-2.78,2.42,.82,1.12,9)
  hull(0,.42,2.14,2.42,.82,2.41,14)
  chassis(m)
  bed(m)
  cab(m)
  tent(m)
  passengers(m)
  m.muzzle(0,2.4,-4)
}

const drop=(u,gone)=>{
  const kept=a=>!gone.includes(a)
  const far=u.parts===u.distant
  u.full=u.full.filter(kept)
  u.distant=u.distant.filter(kept)
  u.parts=far?u.distant:u.full
}
// Whoever sits closest to the tailgate leaves the bench, or everybody at once.
export function standUp(u,everyone=false){
  if(!u.seated?.length)return
  drop(u,everyone?u.seated.flat():u.seated[0])
  u.seated.splice(0,everyone?SEATS:1)
}

export function poseTruck(u,dt){
  const {gate}=u
  gate.swing+=clamp(gate.wanted-gate.swing,-dt*SWING*.6,dt*SWING)
  gate.rotation.setFromAxisAngle(X,gate.swing)
}
export const openGate=u=>{u.gate.wanted=DROP}
export const gateOpen=u=>u.gate.swing>DROP*.8

// The cloth catches fire at the tailgate and burns towards the cab, a bay at a
// time. Returns false once only the hoops are left.
const CATCHES=1.6,EACH=1.15,CHARRED=0x14110e
export function burnCanvas(u,age){
  if(!u.canvas?.length)return false
  if(age<CATCHES+u.burnt*EACH)return true
  u.burnt++
  drop(u,u.canvas.shift())
  if(u.canvas.length)for(const a of u.canvas[0])a.color=CHARRED
  return u.canvas.length>0
}

// Where somebody stands who is about to jump, in the frame of the truck and
// measured from the road.
export const LEDGE={x:.5,y:FLOOR,z:REAR+.3}
