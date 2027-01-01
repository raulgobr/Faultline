import {MAT as M,part,rot,vec} from '../common.js'
import {TYPES} from '../airliner-types.js'
import {section} from '../airliner-shape.js'
import {airliner} from './airport-planes.js'
import {layers} from './airport-ground.js'
import {CHALK,SIDES,YELLOW,lamp,trim} from './airport-parts.js'
import {freight} from './cargo-models.js'
import {group} from './cargo-group.js'
import {loose,parked} from './cargo-parts.js'
import {gear} from './docks-models.js'

// The freight apron. Between and beside the stands F1 to F4 wait containers and pallets
// under nets, rows of roller beds line its south edge, and two freighters that are not in
// the plan of the day stand here for good with their side doors open. One of them has the
// stand F3: the traffic finds it there and keeps away, see fill() in airtraffic.js. Lane F,
// the other stands and the ways of the vehicles that work there (ramp-plan.js) stay free.
const TINTS=[0xaeb5b8,0x9fb4bd,0xc3c0b2,0xa8b0a2,0xc9ccca],NETS=[0x9fb4bd,0xa9784a,0xb9b29c,0x6f8796]
const RED=0xa8362a,PAINT=.27
// Gaps between the stands: their middle and half their width.
const GAPS=[{x:-463,half:9},{x:-543,half:9},{x:-711,half:9}],NARROW={x:-618,half:3}
// Rows of containers by their z. What stands in one pair of brackets is one group.
const LINES=[[720,726.5],[733],[753,759.5]],FROM=716,TO=778
export const FREIGHTERS=[{type:'freighter',stand:'F3',x:-580,z:746,number:2},{type:'narrow',x:-852,z:771,number:6}]

const unit=(n,u,w=0,turn=0)=>({u,w,turn,kind:'crate',size:[2,1.62,1.53],mass:.9,parts:[freight('frtUnit',TINTS[n%TINTS.length])]})
const net=(n,u,w=0,turn=0)=>({u,w,turn,kind:'crate',size:[3.18,2.4,2.44],mass:1.8,parts:[freight('frtPallet',NETS[n%NETS.length])]})
const bed=(n,u,w=0)=>({u,w,kind:'desk',size:[6,.56,3.3],mass:1.1,parts:[freight('frtRoller',0x8f989b)]})

export function apron(kit){
  const {paint}=layers(kit)
  for(const [g,{x,half}] of GAPS.entries()){
    border(paint,x-half,x+half,FROM,TO)
    for(const lines of LINES)group(kit,x,lines[0],0,lines.flatMap(z=>row(z-lines[0],Math.round(z)+g*3)))
    for(const z of [739.6,746.4])paint(x-half,x+half,z-.07,z+.07,YELLOW,PAINT)
    train(kit,x-6.5,784.5)
  }
  border(paint,NARROW.x-NARROW.half,NARROW.x+NARROW.half,FROM+4,TO-10)
  for(const [i,z] of [731,756].entries())group(kit,NARROW.x,z,Math.PI/2,[0,1,2,3,4,5].map(k=>unit(i+k*3,-5.9+k*2.3,(k%2)*.08-.04)))
  // Not behind a stand: a plane is pushed back until its wheels are at z=847.
  for(const x of [-624,-478,-398])group(kit,x,847,0,[-9.9,-3.3,3.3,9.9].map((u,k)=>bed(k,u,(k%2)*.12)))
  loose(kit,'tug',GAPS[0].x+3,743,[1.27,2.32,3.36],[gear('portForklift',0,0,0,YELLOW)],1.9,3.4)
  for(const [i,a] of FREIGHTERS.entries())freighter(kit,a,i)
}
// Two kinds in every row, now this one on the left, now the other.
function row(w,n){
  const side=n%2?1:-1,list=[0,1,2,3].map(k=>unit(n+k*7%5,side*(-7.6+k*2.25),w+(k*5+n)%3*.07,(k+n)%2*Math.PI))
  return [...list,...[0,1].map(k=>net(n+k,side*(3.1+k*3.6),w+.1*k,((k+n)%3-1)*.05))]
}
// Red and white: nobody may leave anything outside of this line.
function border(paint,x0,x1,z0,z1){
  for(const [d,w,color] of [[0,.16,RED],[.3,.1,CHALK]]){
    for(const z of [z0+d,z1-d])paint(x0+d,x1-d,z-w/2,z+w/2,color,PAINT)
    for(const x of [x0+d,x1-d])paint(x-w/2,x+w/2,z0+d,z1-d,color,PAINT)
  }
}
// A tug with three empty dollies, ready for the next plane.
const train=(kit,x,z)=>parked(kit,['towtug',x,z,-Math.PI/2],['dolly',x+4.4,z,-Math.PI/2],['dolly',x+8.6,z,-Math.PI/2],['dolly',x+12.8,z,-Math.PI/2])

// The left side of a freighter opens in front of the wing: where, how long and how high. A
// loader and the next containers stand before it.
const BAYS={narrow:[-9.4,3.5,2.1],freighter:TYPES.freighter.bay},SLATS=6
function freighter(kit,{type,x,z,number},i){
  const {structure}=kit
  airliner({structure:def=>structure({...def,name:'Parked freighter '+(i+1),members:def.members.map(m=>m.id==='front'?{...m,parts:[...m.parts,...opening(type)]}:m)})},
    {type,livery:'ironside',number,x,z,craft:'airliner'})
  const door=z+BAYS[type][0]
  parked(kit,['highloader',x-TYPES[type].r-5.4,door,-Math.PI/2])
  group(kit,x-16.4,door+.2,Math.PI/2,[unit(i,-2.5),unit(i+2,0),unit(i+3,2.5)])
  group(kit,x+(i?10.5:9),z-15.4,0,[net(i,0),net(i+2,3.7)])
}
// The dark of the hold with the next container in it, a yellow sill, and the door that is
// swung up, in slats along the curve of the hull.
function opening(type){
  const [mid,long,high]=BAYS[type],{r,sill}=TYPES[type],{w,yc,up,down}=section(type,mid),out=[]
  // Angles up from the widest place of the hull, for the floor and for the lintel.
  const angle=y=>Math.asin((y-yc)/(y>yc?up:down)),from=angle(sill),to=angle(sill+high),step=(to-from)/SLATS
  const at=(a,k=1)=>[-w*k*Math.cos(a),yc+(a>0?up:down)*k*Math.sin(a)],[hx,hy]=at(to,1.02),swing=-2
  for(let i=0;i<SLATS;i++){
    const a=from+(i+.5)*step,tall=step*w*1.06,[dx,dy]=at(a,1.012),[px,py]=at(a,1.02),q=rot(0,0,Math.PI-a)
    out.push(trim(part(dx,dy,mid,.03,tall,long,0x0d0e0f,M.PLAIN,q)))
    const u=px-hx,v=py-hy,c=Math.cos(swing),s=Math.sin(swing)
    out.push(part(hx+u*c-v*s,hy+u*s+v*c,mid,.09,tall,long,0xc9ccca,M.CAB,rot(0,0,Math.PI-a+swing)))
  }
  const [sx,sy]=at(from,1.03)
  out.push(part(sx,sy,mid,.1,.1,long+.2,YELLOW,M.METAL),lamp(hx+.25,hy-.12,mid,.3,.06,long*.6,0xfff2d8))
  for(const s of SIDES)out.push(part(hx-.66,hy+.05,mid+s*(long/2-.1),.05,1.45,.05,0x59646a,M.METAL,rot(0,0,.17)))
  out.push(trim(freight('frtUnit',TINTS[1],{at:vec(.83-r,sill+.04,mid-long*.24)})))
  return out
}
