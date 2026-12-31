import {ID,MAT as M,part,placed,rot,vec} from '../common.js'
import {BUNKER,shaped,turned} from './fort-shapes.js'
import {DEEP,GALV,IVORY,OLIVE,SAND,STONE,erect} from './fort-steel.js'
import {west} from './west-models.js'

// The works of Fort Calder that are cast in concrete: the magazines under
// their banks of earth, the fuel point, the gate and the old harbour battery.
const LAMP=0xffefcb,TURF=0x70834a
const X90=rot(Math.PI/2),Z90=rot(0,0,Math.PI/2),SIDES=[-1,1]
const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
const member=(id,mass,hp,parts,on=[],extra={})=>({id,mass,hp,parts,on,...extra})
const cosmetic=a=>Object.assign(a,{cosmetic:true})
// Earth does not break. It only stands there, and holds the pressure in.
const EARTH=1e6
// How far a store that goes up reaches. At the next one, 20 metres on, the blast
// must still be worth more than SHELL_CASE, or the row does not follow. Two
// bolts through the door or the roof are enough for the first.
export const STORE_BLAST=34
const SHELL_CASE=96

// ---- ammunition ----
// Shells in racks and crates in two rows, with a gangway between them.
function stock(){
  const parts=[]
  for(const s of SIDES){
    for(const z of [-4.2,-1.6,1,3.6])parts.push(west('fortStock',s*2.1,.04,z,OLIVE,M.WOOD))
    for(let i=0;i<5;i++)parts.push(west('fortShell',s*1.05,.04,-4.8+i*.42,OLIVE))
  }
  return parts
}
export function bunker(kit,x,z,yaw,n){
  const {half,high,run,front,back}=BUNKER,deep=front-back,mid=(front+back)/2,inner=half-.45
  const slope=(s)=>hull(s*(half+run*.46),high*.46,mid,Math.hypot(run,high),.5,deep+1,rot(0,0,-s*Math.atan2(high,run)))
  const bank=member('bank',60,EARTH,[shaped('fortBank',0,0,0,TURF,M.GRASS),
    ...SIDES.map(s=>part(s*(half-.22),high/2-.06,mid,.45,high-.12,deep,STONE,M.CONCRETE)),part(0,high/2-.06,back+.22,2*half,high-.12,.45,STONE,M.CONCRETE)],[],
  {hulls:[...SIDES.map(slope),hull(0,high*.46,back-run*.46,2*half+3,.5,Math.hypot(run,high),rot(-Math.atan2(high,run))),
    ...SIDES.map(s=>hull(s*(half-.22),high/2,mid,.45,high,deep)),hull(0,high/2,back+.22,2*half,high,.45)]})
  const face=front+.2,door=1.5
  const wall=member('front',38,200,[west('fortBunkerFront',0,0,face,STONE,M.CONCRETE),part(0,high-1.06,face+.45,.5,.03,.3,LAMP,M.GLOW),
    kit.sign('MAGAZINE '+n,0,high-.35,face+.285,2.2,.5,0x2a2d28)],[],
  {hulls:[...SIDES.map(s=>hull(s*(half+door)/2,(high+.7)/2,face,half-door,high+.7,.5)),hull(0,high-.25,face,2*door,1.9,.5),
    ...SIDES.map(s=>hull(s*(half+run*.27),high*.42,face,run*.54,high*.84,.4))]})
  const leaf=member('door',2.8,110,[west('fortBunkerDoor',0,.03,face+.12,OLIVE)],['front'],{hulls:[hull(0,1.38,face+.12,2.94,2.7,.18)]})
  const roof=[0,1].map(k=>{
    const l=deep/2,at=back+l*(k+.5)
    return member('roof'+k,34,190,[shaped('fortTurf',0,high,at,TURF,M.GRASS,ID,1.1,1,l),part(0,high-.22,at,2*half-.1,.32,l-.02,STONE,M.CONCRETE),
      west('fortVent',k?1.2:-1.1,high+.45,at,GALV)],['bank'],
    {hulls:[hull(0,high+.02,at,2*half,.7,l-.02)]})
  })
  const load=member('stock',22,SHELL_CASE,stock(),[],{fuel:STORE_BLAST,hulls:SIDES.map(s=>hull(s*1.95,.95,-.4,2,1.9,10.2))})
  return erect(kit,{name:'Magazine '+n,x,z,yaw,members:[bank,wall,leaf,...roof,load]})
}

// ---- fuel ----
// Two lying tanks in a basin, and the canopy where the vehicles fill up.
export function fuelPoint(kit,x,z,yaw){
  const members=[]
  SIDES.forEach((s,k)=>{
    // The plain barrel inside is what a cut through the tank shows, see steelwork-model.js.
    const u=s*2.6,color=k?SAND:OLIVE,tank=[part(u,2.15,-4.4,2.96,8.3,2.96,color,M.METAL,X90,'barrel'),west('fortFuelTank',u,2.15,-4.4,color)]
    for(const e of SIDES)tank.push(...placed([kit.sign('FUEL',0,2.3,1.54,1.9,.6,IVORY)],vec(u,0,-4.4),turned(e)))
    members.push(member('saddle'+k,5,160,[-6.6,-2.2].map(w=>part(u,.5,w,2.6,1,.6,STONE,M.CONCRETE)),[],{hulls:[-6.6,-2.2].map(w=>hull(u,.5,w,2.6,1,.6))}),
      member('tank'+k,24,70,tank,['saddle'+k],{fuel:13,hulls:[hull(u,2.15,-4.4,2.2,3,8.8),hull(u,2.15,-4.4,3,2.2,8.8)]}))
  })
  // The basin that holds what leaks.
  members.push(member('basin',16,200,[...SIDES.map(s=>part(s*5.4,.45,-4.4,.35,.9,11.2,STONE,M.CONCRETE)),...SIDES.map(s=>part(0,.45,-4.4+s*5.43,10.45,.9,.35,STONE,M.CONCRETE))],[],
    {hulls:[...SIDES.map(s=>hull(s*5.4,.45,-4.4,.35,.9,11.2)),...SIDES.map(s=>hull(0,.45,-4.4+s*5.43,10.45,.9,.35))]}))
  const posts=[]
  for(const s of SIDES){
    const id='post'+s
    posts.push(id)
    members.push(member(id,.8,80,[part(s*3.4,2.1,6.4,.3,4.2,.3,DEEP,M.METAL),part(s*3.4,.3,6.4,.9,.6,2,STONE,M.CONCRETE)],[],{hulls:[hull(s*3.4,2.1,6.4,.3,4.2,.3)]}))
  }
  members.push(member('canopy',3.2,80,[west('fortCanopy',0,4.35,6.4,OLIVE),...SIDES.map(s=>part(s*2.4,4.125,6.4,1.6,.05,.5,LAMP,M.GLOW)),
    kit.sign('FUEL',0,4.36,9.06,1.5,.32,0x2a2d28)],posts,{needs:2,hulls:[hull(0,4.35,6.4,9.6,.4,5.2)]}))
  for(const s of SIDES)members.push(member('pump'+s,.35,40,[west('fortPump',s*1.3,0,6.4,IVORY)],[],{hulls:[hull(s*1.3,.95,6.4,.8,1.7,.6)]}))
  return erect(kit,{name:'Fuel point',category:'tankfarm',x,z,yaw,members})
}

// ---- the main gate ----
// Two pylons with a beam and the name of the fort over a road of ten metres,
// and the guard's house on the island in the middle. Traffic comes along z.
export function gatehouse(kit,x,z,yaw){
  const members=[],wide=7.6
  for(const s of SIDES){
    const u=s*wide
    members.push(member('pylon'+s,30,260,[west('fortPylon',u,0,0,STONE,M.CONCRETE),...SIDES.map(e=>badge(u,4.15,e*1.345,.62,e<0)),part(u,7.27,0,.4,.38,.4,LAMP,M.GLOW,ID,'drum')],[],
    {hulls:[hull(u,3.3,0,2.2,6.6,2.6)]}))
  }
  const beam=[west('fortGateBeam',0,5.75,0,OLIVE),...[-3.6,3.6].map(u=>part(u,4.87,0,1.4,.04,.4,LAMP,M.GLOW))]
  for(const e of [0,2])beam.push(...placed([kit.sign('FORT CALDER',0,5.76,.32,8.6,1,IVORY)],vec(),turned(e)))
  members.push(member('beam',6,140,beam,['pylon-1','pylon1'],{needs:2,hulls:[hull(0,5.75,0,2*wide-2.2,1.7,.8)]}))
  const booth=[west('fortBooth',0,0,0,STONE,M.CONCRETE),part(0,2.89,0,1.2,.03,.3,LAMP,M.GLOW)]
  members.push(member('booth',13,130,booth,[],{hulls:[hull(0,1.6,0,2.7,3.2,4.5),hull(0,.2,0,2.5,.4,6.4)]}))
  return erect(kit,{name:'Main gate',x,z,yaw,members})
}
// The badge of the fort in steel: a beacon with two beams over a wave.
export const badge=(x,y,z,r,back=false,color=IVORY)=>cosmetic(west('fortCrest',x,y,z,color,M.METAL,back?turned(2):ID,0,r))

// ---- the old battery at the water ----
// A gun of the last century in a round pit behind a glacis. It never fires.
export function battery(kit,x,z,yaw){
  const ring=[],hulls=[]
  for(let k=0;k<9;k++){
    const a=(k-4)*.42,p=vec(Math.sin(a)*6.4,1.05,Math.cos(a)*6.4)
    ring.push(west('fortRampart',p.x,p.y,p.z,STONE,M.CONCRETE,rot(0,a)))
    hulls.push(hull(p.x,p.y,p.z,2.86,2.1,1.5,rot(0,a)))
  }
  const members=[0,1,2].map(k=>member('wall'+k,24,320,ring.slice(k*3,k*3+3),[],{hulls:hulls.slice(k*3,k*3+3)}))
  members.push(member('mount',14,240,[west('fortMount',0,0,0,DEEP)],[],{hulls:[hull(0,.75,0,3.6,1.5,3.6)]}))
  const tilt=rot(Math.PI/2-.16),along=l=>vec(0,2.55,0).add(vec(0,l,0).applyQuaternion(tilt))
  members.push(member('gun',21,170,[west('fortBarrel',0,2.55,0,DEEP,M.METAL,tilt),
    part(0,2.9,.95,3.3,2.1,.12,OLIVE,M.METAL,rot(-.18)),part(0,2.55,0,2.2,.44,.44,GALV,M.METAL,Z90,'drum')],['mount'],
  {hulls:[{p:along(3.7),s:vec(.7,11.2,.7),q:tilt},hull(0,2.9,.95,3.3,2.1,.16,rot(-.18))]}))
  return erect(kit,{name:'Harbour battery',x,z,yaw,members})
}
