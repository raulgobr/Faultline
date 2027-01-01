import {vec,part,placed,rot,TAU,ID,MAT as M} from '../common.js'
import {DOME,HATCH,HIGH,LINER,SEGMENT,angleOf,outline,segmentId,shaped} from './reactor-shapes.js'
import {hull} from './power-yard.js'
import {inside,onWall} from './reactor-core.js'
import {domeLamp,valves} from './reactor-signs.js'

// A reactor building: segments that carry each other like the stones of a vault.
// They hold but do not hang together (`joint`), so one that has lost its hold
// falls alone. power-collapse.js looks after them, and says when all of it goes.
const {rings,steps,thick,radius}=DOME
const concrete=0xc9c5ba,liner=0x8fa19a,steel=0x5c666a,white=0xe4e2da,dark=0x30363a,yellow=0xd2a03a
const out=(angle,r,y=0)=>vec(Math.sin(angle)*r,y,Math.cos(angle)*r)

// Flat boxes behind the curve: how many across and how many up in every ring.
const BOXES=[[2,1],[2,1],[2,1],[2,2],[4,1]]
function hullsOf(ring,k,open){
  if(ring===5){
    const {r,y}=outline(steps[5])
    return [0,TAU/8].map(a=>hull(0,(y+HIGH)/2-.35,0,r*1.7,HIGH-y+.5,r*1.7,rot(0,a)))
  }
  const [across,up]=BOXES[ring],{n}=rings[ring],at=angleOf(ring,k),wide=TAU/n/across,list=[],tall=(steps[ring+1]-steps[ring])/up
  for(let i=0;i<across;i++)for(let j=0;j<up;j++){
    const angle=at+(i-(across-1)/2)*wide,{r,y,lean}=outline(steps[ring]+(j+.5)*tall),inside=thick/2
    const p=out(angle,r-Math.cos(lean)*inside,y-Math.sin(lean)*inside)
    list.push({p,s:vec(2*(r+.2)*Math.tan(wide/2)*.95,tall*.95,thick),q:rot(-lean,angle)})
  }
  return open?gateHulls(at):list
}
// Left, right and above the opening.
function gateHulls(at){
  const half=TAU/rings[0].n/2,open=Math.asin(HATCH.wide/2/radius),r=radius-thick/2,side=half-open,q=a=>rot(0,a),top=steps[1]
  return [-1,1].map(s=>({p:out(at+s*(open+side/2),r,top/2),s:vec(2*radius*Math.tan(side/2)*.96,top*.95,thick),q:q(at+s*(open+side/2))}))
    .concat({p:out(at,r,(HATCH.high+top)/2+.2),s:vec(HATCH.wide+.8,top-HATCH.high-.5,thick),q:q(at)})
}
// The two below a segment, the three below one of the upper dome, five below the lid.
function bearers(ring,k){
  if(!ring)return []
  if(ring===5)return rings[4].n===5?[0,1,2,3,4].map(i=>segmentId(4,i)):[]
  if(ring===4)return [2*k-1,2*k,2*k+1].map(i=>segmentId(3,i))
  return ring%2?[segmentId(ring-1,k),segmentId(ring-1,k+1)]:[segmentId(ring-1,k-1),segmentId(ring-1,k)]
}
const MASS=[330,330,320,260,240,170],STRENGTH=[460,430,400,330,300,260],NEEDS=[1,1,1,1,2,3]
function wall(ring,k,open,words){
  const at=angleOf(ring,k),q=rot(0,at),name=open?'Gate':String(ring)
  const parts=[shaped('nuWall'+name,concrete,M.CONCRETE,SEGMENT+k+16*ring,q),shaped('nuSteel'+name,liner,M.CONCRETE,LINER+ring,q),...placed(onWall(ring),vec(),q),...trim(ring,k,at,open,words)]
  return {id:segmentId(ring,k),parts,hulls:hullsOf(ring,k,open),mass:MASS[ring],hp:STRENGTH[ring],on:bearers(ring,k),needs:NEEDS[ring],burst:'dust',joint:0,brittle:false}
}

// What hangs on the outside of a segment: buttresses for the cables that hold the
// concrete together, the cornice below the dome, a ladder, lamps for aircraft.
const placedAt=(at,r,y,parts)=>placed(parts,out(at,r,y),rot(0,at))
function trim(ring,k,at,open,words){
  const parts=[],{n}=rings[ring],tall=steps[ring+1]-steps[ring],y=ring<3?(steps[ring]+steps[ring+1])/2:0
  // The same line up all three rings of the wall, though every second one is turned.
  const line=at-(ring%2?TAU/n/2:0)
  if(ring<3&&k%5===3)parts.push(...placedAt(line,radius+.2,y,[part(0,0,0,2.6,tall,1.1,0xb9b5aa,M.CONCRETE)]))
  if(ring===2)for(const s of [-1,1])parts.push(...placedAt(at+s*TAU/n/4,radius+.12,steps[3]-.75,[part(0,0,.1,2*(radius+.7)*Math.tan(TAU/n/4)+.06,1.5,1.3,0xb4b0a5,M.CONCRETE)]))
  // The valves hang above the steam lines, on the side of the turbine halls.
  if(ring===1&&k===7)parts.push(...valves())
  parts.push(...domeLamp(ring,k,at))
  if(ring===3&&k%5===0)parts.push(...placedAt(at,radius+.35,steps[3]+.35,[part(0,.35,0,.5,.7,.5,0xff3f19,M.GLOW,ID,'drum')]))
  if(ring<3&&k===1)parts.push(...placedAt(line,radius+.42,y,[part(0,0,0,.6,tall,.5,steel,M.LOUVER)]))
  if(open)parts.push(...placedAt(at,radius,0,gateFrame()))
  if(ring===1&&words&&(k===7||k===1))parts.push(...placedAt(at,radius+.16,y+3,[{...words}]))
  if(ring===5)parts.push(part(0,HIGH+.3,0,3.4,.9,3.4,0x9aa09f,M.METAL,ID,'barrel'),part(0,HIGH+1.6,0,.5,1.8,.5,steel,M.METAL,ID,'drum'),part(0,HIGH+2.7,0,.6,.6,.6,0xff3f19,M.GLOW,ID,'ball'))
  return parts
}
// The hatch for heavy parts stands open on its rails.
function gateFrame(){
  const {wide,high}=HATCH,list=[]
  for(const s of [-1,1])list.push(part(s*(wide/2+.3),high/2+.1,.15,.6,high+.5,2.4,steel,M.METAL),part(s*1.7,.3,3.4,.16,.14,7,dark,M.METAL))
  list.push(part(0,high+.45,.15,wide+1.2,.6,2.4,steel,M.METAL),part(0,high+.45,1.38,wide+1.2,.34,.05,yellow,M.STRIPE))
  list.push(part(wide/2+3.9,high/2+.35,1.1,wide+.6,high+.2,.5,white,M.METAL),part(wide/2+3.9,high/2+.35,1.42,.5,high-.6,.16,steel,M.METAL))
  return list
}

// Where the segments stand, for the fall of the whole building: see power-collapse.js.
const tiers=rings.map(({n},ring)=>Array.from({length:n},(_,k)=>({id:segmentId(ring,k),angle:angleOf(ring,k)})))
export const VAULT={legs:5,row:3,torn:6,slab:.5,thin:1.1,foot:radius,eaves:steps[3],look:{index:910,style:2,shade:0xbab5a9,rubbleColor:0xa8a297,residential:false},feet:tiers[0],tiers}

// `gate` is the segment of the lowest ring with the opening, `words` a sign.
export function reactorBuilding(name,key,x,z,gate,words=null){
  const members=[]
  rings.forEach(({n},ring)=>{for(let k=0;k<n;k++)members.push(wall(ring,k,!ring&&k===gate,words))})
  return {name,key,category:'structure',role:'dome',high:HIGH,x,z,yaw:0,members:members.concat(inside())}
}
