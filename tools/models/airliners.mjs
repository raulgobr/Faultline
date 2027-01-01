import {F,TYPES,hingeBox,planeBox} from './airliners-kit.mjs'
import {hullPiece} from './airliners-hull.mjs'
import {movingPart,tailPiece,wingMovers,wingPiece} from './airliners-wing.mjs'
import {blur,fan,nacelle,propeller,propellerDisc,propellerHub,pylon,sleeve,turbofan} from './airliners-engine.mjs'
import {bogie,gearWheel,legDoor,mainLeg,noseDoor,noseLeg} from './airliners-gear.mjs'
import {farPlane,wholeLegs,wholePlane} from './airliners-plain.mjs'
import {bay,bench,cabin,root,torn} from './airliners-wreck.mjs'

// The airliners of Breakwater Field: node tools/models/bake.mjs airliners
// Shapes are named after their type. What is fixed lies in the box of the whole plane,
// what moves in a cube around its hinge, see airliners-kit.mjs. A name with + is the
// close-up; what is only drawn close by or on the move has no other version.
const PIECES=['nose','front','middle','rear','tail'],big=s=>s[0].toUpperCase()+s.slice(1)
const shade={reach:.7,strength:.8},small={reach:.3,strength:.65}
function hull(type,piece,fine){
  const m=hullPiece(type,piece,{fine})
  if(piece==='tail')tailPiece(type,fine,m)
  if(type==='bizjet'&&piece==='rear'){const p=pylon(type,0,m.constructor?new m.constructor():m,fine);m.add(p,p.mirrored())}
  return m
}
function wing(type,fine){
  const m=wingPiece(type,fine),t=TYPES[type]
  if(t.propellers)m.add(nacelle(type,fine))
  else if(type!=='bizjet')t.engines.forEach((e,i)=>pylon(type,i,m,fine))
  return m
}
function* shapesOf(type){
  const box=planeBox(type)
  for(const fine of [true,false]){
    const plus=fine?'+':''
    for(const piece of PIECES)yield {name:type+big(piece)+plus,box,make:()=>hull(type,piece,fine),shade}
    for(const side of ['R','L'])yield {name:type+'Wing'+side+plus,box,make:()=>{const m=wing(type,fine);return side==='R'?m:m.mirrored()},shade}
  }
  const list=wingMovers(type)
  for(const part of list){
    const right=part.side<0?list.find(a=>a.id===part.id.replace(/L$/,'R')):part
    yield {name:part.shape,box:hingeBox,make:()=>{const m=movingPart(type,right);return part.side<0?m.mirrored():m},shade:small}
  }
  yield {name:type+'Whole',box,make:()=>wholePlane(type),shade}
  yield {name:type+'Legs',box,make:()=>wholeLegs(type),shade:false}
  yield {name:type+'Far',box,make:()=>farPlane(type),shade:false}
}
function* common(){
  const both={airEngine:turbofan,airSleeve:sleeve,airFan:fan,airProp:propeller,airNoseLeg:noseLeg,airMainLeg:mainLeg,airLegDoor:legDoor,airBogie:bogie,airWheel:gearWheel,airNoseDoor:noseDoor}
  for(const [name,make] of Object.entries(both))for(const fine of [true,false])yield {name:name+(fine?'+':''),box:hingeBox,make:()=>make(fine),shade:small}
  // Three seats on both sides, or three blocks of three; for wreckage.
  const row=list=>fine=>cabin(list.map(x=>x*1.02),list.length>6?.35:.5,list.length>6?1:1,fine)
  const inside={airTorn:torn,airCabin:row([-.76,-.51,-.26,.26,.51,.76]),airCabinWide:row([-.8,-.62,-.44,-.18,0,.18,.44,.62,.8]),airBay:bay,airRoot:root,airBench:bench}
  for(const [name,make] of Object.entries(inside))for(const fine of [true,false])yield {name:name+(fine?'+':''),box:hingeBox,make:()=>make(fine),shade:small}
  yield {name:'airFanDisc',box:hingeBox,make:blur,shade:false}
  yield {name:'airPropHub',box:hingeBox,make:propellerHub,shade:false}
  yield {name:'airPropDisc',box:hingeBox,make:propellerDisc,shade:false}
}
export default function*(){
  const only=process.env.ONLY?.split(','),types=process.env.TYPES?.split(',')??Object.keys(TYPES).filter(id=>id!=='freighter')
  for(const list of [common(),...types.map(shapesOf)])for(const {make,...shape} of list)
    if(!only||only.some(n=>shape.name.includes(n)))yield {...shape,parts:make().list}
}
