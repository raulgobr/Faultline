import {ID,MAT as M,part,placed,rot,vec} from '../common.js'
import {ROOM,finish} from '../room-kinds.js'
import {roomBox} from '../furniture-shapes.js'
import {FLOOR,GALV,NAVY,SIDES,SILVER,quarter,trim} from './airport-parts.js'
import {rich} from './airport-rich.js'
import {stand} from './concourse-shapes.js'
import {DECK} from './concourse-plan.js'

// What stands loose in the terminal. A car, a blast or a falling roof moves it.
export const DOWN=FLOOR,UP=FLOOR+DECK
export function loose(kit,kind,x,z,size,parts,yaw,mass,floor=DOWN){
  const o=kit.prop(kind,x,z,vec(...size),parts,rot(0,yaw),null,floor)
  o.mass=mass
  return o
}
const one=(kind,name,size,mass,more=()=>[])=>(kit,x,z,yaw,color,floor,...rest)=>
  loose(kit,kind,x,z,size,[stand(name,0,0,0,color),...more(kit,...rest)],yaw,mass,floor)
const label=(kit,text,x,y,z,w,h,color=0xf4f1ea,q=ID)=>trim(kit.sign(text,x,y,z,w,h,color,q))
export const back=rot(0,Math.PI)

export const island=one('desk','cncIsland',[4.2,3.3,11.2],2.4,(kit,letter)=>letter?SIDES.map(s=>label(kit,letter,0,2.35,s*5.65,1.1,.9,0xffffff,s>0?ID:back)):[])
export const lane=one('desk','cncLane',[3.6,1.7,8.2],1.6)
export const carousel=one('desk','cncCarousel',[15.6,1.3,5.2],4,(kit,n)=>SIDES.flatMap(s=>SIDES.map(e=>label(kit,n,s*4.4-e*.72,2.57,e*.135,.5,.7,0xffd24a,e>0?ID:back))))
export const gateDesk=one('desk','cncGateDesk',[4.8,3.1,2.6],.9,(kit,name)=>name?[label(kit,name[0],-.36,2.72,-1.88,.5,.56),label(kit,name[1],.36,2.72,-1.88,.5,.56)]:[])
export const kiosk=one('desk','cncKiosk',[.62,1.8,.5],.09)
export const info=one('desk','cncInfo',[4.7,3.9,4.7],1.6,kit=>SIDES.map(s=>label(kit,'INFORMATION',0,3.6,s*2.56,3,.42,0xffffff,s>0?ID:back)))
const palm=(name,x,y,z,k)=>{
  const {p,s}=roomBox('potted')
  return trim(part(x+p.x*k,y+p.y*k,z+p.z*k,s.x*k,s.y*k,s.z*k,0x6c5a48,M.ROOM,ID,name,finish(ROOM.MODEL,3)))
}
// A big planter with a bench around it and palms of three metres.
// Only the close view knows the two kinds.
export function planter(kit,x,z,yaw,color,floor,n=0){
  const pot=stand('cncPlanter',0,0,0,color),high=.75,green=(a,b)=>[pot,palm(a,0,.3,0,2),palm(b,.42,.42,.3,1.2),palm(a,-.4,.42,-.34,1.1)]
  const o=loose(kit,'desk',x,z,[2.4,high,2.4],green('potted','potted'),yaw,1.8,floor)
  o.parts.closeUp={model:'plantFig+',parts:placed(n%2?green('plantFig','plantPalm'):green('plantPalm','plantFig'),vec(0,-high*.5,0))}
  return o
}
export const washroom=one('desk','cncWc',[9.2,3.1,4.4],5)
export const counter=one('desk','cncCounter',[6.4,3,2],1.5,(kit,text)=>[label(kit,text,0,2.85,-.72,text.length*.36,.38,0xffffff,back)])

// Two rows of four seats, back to back, from the old terminal.
export function seats(kit,x,z,yaw,color=NAVY,floor=UP){
  return loose(kit,'bench',x,z,[3.2,.9,1.3],rich('hallSeats',[part(0,.36,0,3.2,.08,.14,SILVER,M.METAL),...SIDES.map(s=>part(s*1.3,.18,0,.1,.36,1,SILVER,M.METAL)),
    ...SIDES.flatMap(s=>[part(0,.45,s*.33,3.1,.1,.5,color,M.PLAIN),part(0,.74,s*.09,3.1,.5,.07,color,M.PLAIN,rot(s*.14))])],{color}),yaw,.12,floor)
}
export function trolleys(kit,x,z,yaw,floor=DOWN){
  return loose(kit,'cart',x,z,[.7,1.1,2.6],rich('hallTrolleys',[part(0,.3,0,.62,.05,2.4,SILVER,M.METAL),part(0,.7,.1,.58,.7,2.1,GALV,M.LOUVER),part(0,1.03,.2,.62,.05,2.2,0x0f6f78,M.PLAIN)],{color:0x0f6f78}),yaw,.09,floor)
}
export {label,quarter}
