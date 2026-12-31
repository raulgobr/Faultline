import {ID,MAT as M,clamp,rot,vec} from './common.js'
import {merge,sheet,steps} from './automotive-mesh.js'
import {ARMY} from './fleet-apc.js'

// The truck that brings a squad: a flat cab over the front axle, a bed with two
// benches and a canvas on five hoops. y=0 is the road and -z is the front, as
// in fleet.js. Its bodies are baked models (tools/models/apc.mjs), each with a
// close-up. Only what moves, burns, shines or gets off is a part of its own.
const PAINT=0x626a4a,CANVAS=0x77734f,LINING=0x4a4733,UNIFORM=0x5f5f45
const HUB=0x474d38,DARK=0x24282a,RUBBER=0x15181c
const LAMP=0xffefcb,STOP=0xe4271b,AMBER=0xffa426
const X=vec(1,0,0),FORWARD=rot(Math.PI*.5),TURNED=rot(0,Math.PI)
const SIDES=[-1,1]
// What each model covers without its fittings, which is also its scale.
export const TRUCK={
  cab:{p:[0,1.88,-2.9],s:[2.42,1.8,1.92]},
  frame:{p:[0,.78,0],s:[2.5,.6,7.9]},
  bed:{p:[0,1.55,1.27],s:[2.5,.66,5.26]},
  gate:{p:[0,1.515,3.92],s:[2.4,.55,.06]},
  roll:{p:[0,2.833,3.92],s:[1.72,.17,.17]},
  squad:{p:[.7,1.9,0],s:[.8,1.3,.5]}
}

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
// The same numbers for the models that lie on the canvas or carry it.
export const TENT={arch,rows,HEM,BAY,FLOOR}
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
let shapes=null
export function truckShapes(){
  if(shapes)return shapes
  shapes={}
  for(const [name,mesh] of Object.entries({truckCanvas:canvasBay(),truckEnd:canvasEnd()})){
    const box=mesh.bounds()
    shapes[name]=mesh.pack(box)
    boxes[name]=box
  }
  return shapes
}
const boxes={}
export {boxes as canvasBoxes}

const model=(box,name,{p,s},color,paint,q=ID)=>Object.assign(box(...p,...s,color,M.METAL,q,name),{param:paint})
function body(m){
  const {u,box,joint,wheel}=m
  model(box,'squadCab',TRUCK.cab,PAINT,ARMY.TRUCK)
  model(box,'truckFrame',TRUCK.frame,HUB,ARMY.PLAIN)
  model(box,'truckBed',TRUCK.bed,PAINT,ARMY.TRUCK)
  for(const s of SIDES){
    for(const z of [-2.78,1.5,2.79])wheel(m,s,1.05,z,.56,.33,HUB)
    // What shines sits in the bowls and cages of the models.
    box(s*.845,1.22,-3.915,.128,.03,.128,LAMP,M.GLOW,FORWARD,'drum')
    box(s*1.03,1.43,-3.872,.078,.026,.078,AMBER,M.GLOW,FORWARD,'drum')
    box(s*1.02,.98,REAR+.03,.12,.1,.03,STOP,M.GLOW)
    box(s*.89,.98,REAR+.03,.1,.1,.03,AMBER,M.GLOW)
  }
  // The spare wheel leans against the back of the cab, where nobody takes it
  // for a fourth axle.
  const up=rot(-Math.PI*.5)
  box(-.32,1.66,-1.64,1.1,.3,1.1,RUBBER,M.TIRE,up,'tyreLug')
  box(-.32,1.66,-1.64,.7,.3,.7,DARK,M.METAL,up,'rim')
  box(-.32,1.66,-1.64,.3,.68,.68,HUB,M.METAL,rot(0,-Math.PI*.5),'armyR')
  u.gate=joint(0,HINGE,REAR+.02,()=>model(box,'truckGate',TRUCK.gate,PAINT,ARMY.TRUCK))
  u.gate.swing=u.gate.wanted=0
}

// Every entry of the canvas is what burns in one go, from the rolled flap over
// the tailgate on towards the cab. The hoops belong to the bed and stay.
function tent({u,box}){
  truckShapes()
  const add=(name,z,color)=>{
    const {p,s}=boxes[name]
    return model(box,name,{p:[p[0],p[1],p[2]+z],s},color,ARMY.CLOTH)
  }
  u.canvas=[[model(box,'truckRoll',TRUCK.roll,CANVAS,ARMY.CLOTH)]]
  for(let i=BAYS-1;i>=0;i--)u.canvas.push([add('truckCanvas',FRONT+(i+.5)*BAY,CANVAS)])
  u.canvas.push([add('truckEnd',FRONT+.05,LINING)])
  u.burnt=0
}

// Eight people sit in the shade of the canvas. They are part of the truck
// until they stand up. The second part of each is the face: the night glasses
// find people by it.
function passengers({u,box}){
  u.seated=[]
  const {p:[x,y],s:size}=TRUCK.squad
  for(let i=0;i<SEATS;i++){
    const s=i%2?1:-1,z=REAR-.62-Math.floor(i/2)*1.12+(i%2)*.1
    const seat=[
      model(box,'truckSquad',{p:[s*x,y,z],s:size},UNIFORM,ARMY.CLOTH,s>0?ID:TURNED),
      box(s*.83,2.44,z,.19,.24,.18,0x8a6a55,M.PLAIN,ID,'ball')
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
  body(m)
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
