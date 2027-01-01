import {vec,part,link,rot,TAU,MAT as M} from '../common.js'
import {SHELL,shellRadius,model} from './power-shapes.js'
import {piece} from './power-models.js'

// The towers of Dynamo Flats: thin concrete shells on slanted legs.
const concrete=0xb8b2a4,legs=0xa8a294,steel=0x77807f
// Numbers of the materials in render/materials/plant.js. A plate adds its place
// in the ring, so the streaks run on from plate to plate.
export const PLATE=300,STACK=290,PAINTED=291

const {columns,rings}=SHELL,step=TAU/columns
const out=(angle,r,y=0)=>vec(Math.sin(angle)*r,y,Math.cos(angle)*r)
const wrap=k=>(k+columns)%columns
export const legId=k=>'leg'+wrap(k)
export const plateId=(ring,k)=>'plate'+ring+'-'+wrap(k)
// The middle of a plate. Every second ring lies half a plate further round.
export const plateAngle=(ring,k)=>(k+(ring%2)/2)*step

function leg(k){
  const at=k*step,foot=shellRadius(rings[0])+2.1,parts=[]
  const stand=part(0,.5,0,2.3,1.4,1.7,legs,M.CONCRETE,rot(0,at),'pwShoe')
  stand.p.copy(out(at,foot,.5))
  parts.push(stand)
  for(const s of [-1,1])parts.push(link(out(at+s*.012,foot,.9),out(at+s*step*.37,shellRadius(rings[0])-.12,rings[0]-.12),1.02,legs,M.CONCRETE,'pwLeg'))
  return {id:legId(k),parts,hulls:parts.map(({p,s,q})=>({p,s,q})),mass:26,hp:90,on:[],joint:0}
}
// Plates hold each other up but do not hang together (`joint`): one that has
// lost its hold falls alone, and power-collapse.js looks after all of them.
// What a plate stands on: three legs, or the two plates below its corners.
// The arch above a gap holds until the last of them is gone.
function bearers(ring,k){
  if(!ring)return [legId(k-1),legId(k),legId(k+1)]
  return ring%2?[plateId(ring-1,k),plateId(ring-1,k+1)]:[plateId(ring-1,k-1),plateId(ring-1,k)]
}
function plate(ring,k){
  const at=plateAngle(ring,k),lo=rings[ring],hi=rings[ring+1],middle=(lo+hi)/2,q=rot(0,at)
  const slope=(shellRadius(hi)-shellRadius(lo))/(hi-lo),r=(shellRadius(hi)+shellRadius(lo))/2-SHELL.thick/2
  const parts=[{...model('shell'+ring,concrete,M.CONCRETE,PLATE+k+16*ring),q}]
  // A caged ladder runs up over one plate of every ring.
  if(k===3){
    const a=(3.25)*step,from=out(a,shellRadius(lo)+.5,lo),to=out(a,shellRadius(hi)+.5,hi)
    const {p,s,q:lean}=link(from,to,.7,steel)
    parts.push({...piece('pwCage',steel),p,s:s.setZ(.62),q:lean.multiply(rot(0,a))})
  }
  if(ring===rings.length-2&&k%4===1)parts.push(part(...out(at,shellRadius(hi)+.2,hi+.5).toArray(),.55,.8,.55,0xff3f19,M.GLOW,q,'drum'))
  // Two flat slabs that follow the curve, a little smaller than the plate, so
  // that neighbours do not push each other away when they come loose.
  const hulls=[-1,1].map(s=>({p:out(at+s*step/4,r,middle),
    s:vec(2*r*Math.tan(step/4)*.95,(hi-lo)*Math.hypot(1,slope)*.95,.7),q:rot(Math.atan(slope),at+s*step/4)}))
  return {id:plateId(ring,k),parts,hulls,mass:Math.round(r*step*(hi-lo)*.42),hp:70,on:bearers(ring,k),burst:'dust',joint:0,brittle:false}
}
export function coolingTower(name,x,z){
  const members=[]
  for(let k=0;k<columns;k++)members.push(leg(k))
  for(let ring=0;ring<rings.length-1;ring++)for(let k=0;k<columns;k++)members.push(plate(ring,k))
  return {name,category:'structure',role:'cooling',x,z,yaw:0,members}
}
// The basin that catches the water, part of the ground. Its water is drawn in
// power-plant.js, as long as the tower over it stands.
const BASIN=shellRadius(rings[0])+5.4
export const coolingWater=()=>[part(0,.3,0,2*BASIN,.12,2*BASIN,0x4d6b68,M.GLASS,undefined,'barrel')]
export function basin(x,z){
  const r=BASIN,n=30,parts=[
    part(x,.28,z,2*r,.05,2*r,0x6f6a5c,M.CONCRETE,undefined,'barrel'),
    part(x,.2,z,2*r+3,.09,2*r+3,0x9a968c,M.CONCRETE,undefined,'barrel')]
  for(let i=0;i<n;i++){
    const a=i/n*TAU,wall=part(0,.5,0,2*r*Math.tan(Math.PI/n)+.1,.9,.42,0xa39d90,M.CONCRETE,rot(0,a))
    wall.p.add(out(a,r)).add(vec(x,0,z))
    parts.push(wall)
  }
  return parts
}
