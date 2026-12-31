import {ID,MAT as M,link,part,placed,rot,vec} from '../common.js'
import {BUNKER,shaped,steel,turned} from './fort-shapes.js'
import {DARK,DEEP,GALV,IVORY,OLIVE,SAND,STONE,erect} from './fort-steel.js'

// The works of Fort Calder that are cast in concrete: the magazines under
// their banks of earth, the fuel point, the gate and the old harbour battery.
const RED=0xb23322,LAMP=0xffefcb,TURF=0x70834a,WOOD=0x8a7048,BRASS=0xb08a3c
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
    for(const z of [-4.2,-1.6,1,3.6]){
      parts.push(part(s*2.1,.12,z,1.7,.16,2.2,WOOD,M.WOOD))
      for(let k=0;k<3;k++)parts.push(part(s*2.1,.48+k*.56,z,1.5-.1*k,.5,2-.12*k,k%2?DEEP:OLIVE,M.PLAIN))
    }
    for(let i=0;i<5;i++)parts.push(part(s*1.05,.62,-4.8+i*.42,.24,1.05,.24,OLIVE,M.PLAIN,ID,'drum'),part(s*1.05,1.24,-4.8+i*.42,.22,.42,.22,BRASS,M.METAL,ID,'cone'))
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
  const wall=member('front',38,200,[
    ...SIDES.map(s=>part(s*(half+door)/2,(high+.5)/2,face,half-door,high+.5,.5,STONE,M.CONCRETE)),part(0,high-.35,face,2*door,1.7,.5,STONE,M.CONCRETE),
    part(0,high+.62,face,2*half+.5,.26,.9,SAND,M.CONCRETE),...SIDES.map(s=>shaped('fortWing',s*half,0,face,STONE,M.CONCRETE,s<0?turned(2):ID)),
    cosmetic(part(0,high-.35,face+.262,2.6,1.05,.02,IVORY,M.METAL)),part(0,high-.99,face+.45,.7,.14,.5,DARK,M.METAL),part(0,high-1.06,face+.45,.5,.03,.3,LAMP,M.GLOW),
    kit.sign('MAGAZINE '+n,0,high-.3,face+.275,2.3,.42,0x2a2d28),
    cosmetic(part(-half+.75,1.75,face+.26,.62,.62,.02,0xd98a1e,M.METAL,rot(0,0,Math.PI/4))),cosmetic(part(-half+.75,1.75,face+.272,.13,.34,.02,0x1c1c1a))],[],
  {hulls:[...SIDES.map(s=>hull(s*(half+door)/2,(high+.7)/2,face,half-door,high+.7,.5)),hull(0,high-.25,face,2*door,1.9,.5),
    ...SIDES.map(s=>hull(s*(half+run*.27),high*.42,face,run*.54,high*.84,.4))]})
  const leaf=member('door',2.8,110,[...SIDES.map(s=>part(s*.74,1.38,face+.12,1.46,2.7,.16,OLIVE,M.METAL)),...SIDES.map(s=>part(s*.74,1.38,face+.22,1.2,.14,.06,DEEP,M.METAL)),
    part(0,1.38,face+.24,.1,2.4,.08,GALV,M.METAL)],['front'],{hulls:[hull(0,1.38,face+.12,2.94,2.7,.18)]})
  const roof=[0,1].map(k=>{
    const l=deep/2,at=back+l*(k+.5)
    return member('roof'+k,34,190,[shaped('fortTurf',0,high,at,TURF,M.GRASS,ID,1.1,1,l),part(0,high-.22,at,2*half-.1,.32,l-.02,STONE,M.CONCRETE),
      part(k?1.2:-1.1,high+.95,at,.34,.9,.34,GALV,M.METAL,ID,'drum'),part(k?1.2:-1.1,high+1.42,at,.7,.16,.7,GALV,M.METAL,ID,'cone')],['bank'],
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
    const u=s*2.6,tank=[part(u,2.15,-4.4,3,8.4,3,k?SAND:OLIVE,M.METAL,X90,'barrel'),
      ...SIDES.map(e=>part(u,2.15,-4.4+e*4.2,2.96,.9,2.96,k?SAND:OLIVE,M.METAL,X90,'orb')),part(u,3.72,-4.4,.9,.3,.9,GALV,M.METAL,ID,'drum'),
      part(u,3.9,-4.4,1.6,.06,5,DEEP,M.METAL),...[-6.9,-4.4,-1.9].map(w=>part(u,2.15,w,3.06,.14,3.06,DEEP,M.METAL,X90,'barrel'))]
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
  members.push(member('canopy',3.2,80,[part(0,4.35,6.4,9.6,.4,5.2,OLIVE,M.METAL),part(0,4.35,6.4,9.7,.14,5.3,IVORY,M.METAL),...SIDES.map(s=>part(s*2.4,4.12,6.4,1.6,.08,.5,LAMP,M.GLOW)),
    kit.sign('FUEL',0,4.36,9.06,1.5,.32,0x2a2d28)],posts,{needs:2,hulls:[hull(0,4.35,6.4,9.6,.4,5.2)]}))
  for(const s of SIDES)members.push(member('pump'+s,.35,40,[part(s*1.3,.95,6.4,.8,1.7,.6,IVORY,M.METAL,ID,'trim'),part(s*1.3,1.35,6.71,.5,.4,.02,DARK,M.GLASS),part(s*1.3,.12,6.4,1.3,.24,1.4,STONE,M.CONCRETE),
    link(vec(s*1.72,1.3,6.4),vec(s*1.8,.5,6.6),.06,DARK,M.TIRE)],[],{hulls:[hull(s*1.3,.95,6.4,.8,1.7,.6)]}))
  return erect(kit,{name:'Fuel point',category:'tankfarm',x,z,yaw,members})
}

// ---- the main gate ----
// Two pylons with a beam and the name of the fort over a road of ten metres,
// and the guard's house on the island in the middle. Traffic comes along z.
export function gatehouse(kit,x,z,yaw){
  const members=[],wide=7.6
  for(const s of SIDES){
    const u=s*wide
    members.push(member('pylon'+s,30,260,[part(u,3.3,0,2.2,6.6,2.6,STONE,M.CONCRETE),part(u,.35,0,2.6,.7,3,SAND,M.CONCRETE),part(u,6.72,0,2.7,.3,3.1,SAND,M.CONCRETE),
      ...SIDES.flatMap(e=>[part(u,4,e*1.32,1.5,2.6,.05,OLIVE,M.METAL),...badge(u,4,e*1.36,.62,e<0)]),part(u,7.05,0,.6,.4,.6,DARK,M.METAL),part(u,7.3,0,.44,.3,.44,LAMP,M.GLOW,ID,'drum')],[],
    {hulls:[hull(u,3.3,0,2.2,6.6,2.6)]}))
  }
  const beam=[part(0,5.75,0,2*wide-2.2,1.5,.7,OLIVE,M.METAL),part(0,6.55,0,2*wide-2.2,.14,.9,SAND,M.METAL),part(0,4.96,0,2*wide-2.2,.12,.9,SAND,M.METAL),
    ...[-3.6,3.6].map(u=>part(u,4.88,0,1.4,.06,.4,LAMP,M.GLOW))]
  for(const e of [0,2])beam.push(...placed([kit.sign('FORT CALDER',0,5.76,.37,8.6,1,IVORY)],vec(),turned(e)))
  members.push(member('beam',6,140,beam,['pylon-1','pylon1'],{needs:2,hulls:[hull(0,5.75,0,2*wide-2.2,1.7,.8)]}))
  const h=1.05,booth=[part(0,.2,0,2.5,.4,6.4,SAND,M.CONCRETE),part(0,h,0,2,1.3,3.6,STONE,M.CONCRETE),part(0,2.3,0,1.9,1.2,3.5,0x24343a,M.GLASS),part(0,3.05,0,2.7,.3,4.5,DEEP,M.METAL),
    part(0,2.88,0,1.2,.05,.3,LAMP,M.GLOW)]
  for(const u of SIDES)for(const w of [-1.74,0,1.74])booth.push(part(u*.96,2.3,w,.1,1.2,.1,IVORY,M.METAL))
  members.push(member('booth',13,130,booth,[],{hulls:[hull(0,1.6,0,2.7,3.2,4.5),hull(0,.2,0,2.5,.4,6.4)]}))
  return erect(kit,{name:'Main gate',x,z,yaw,members})
}
// The badge of the fort in steel: a beacon with two beams over a wave.
export function badge(x,y,z,r,back=false,color=IVORY){
  const add=(u,v,w,h,a=0,c=color)=>cosmetic(part(u*r,v*r,.02,w*r,h*r,.04,c,M.METAL,rot(0,0,a)))
  const parts=[add(0,-.14,.24,.8),add(0,.4,.32,.16,0,0xd9a83c),...SIDES.flatMap(s=>[add(s*.52,.5,.72,.12,s*.32),add(s*.52,.3,.66,.09,0)]),
    ...[-2,-1,0,1,2].map(i=>add(i*.32,-.66+(i%2?.05:-.05),.36,.12,i%2?.3:-.3))]
  return placed(parts,vec(x,y,z),back?turned(2):ID)
}

// ---- the old battery at the water ----
// A gun of the last century in a round pit behind a glacis. It never fires.
export function battery(kit,x,z,yaw){
  const ring=[],hulls=[]
  for(let k=0;k<9;k++){
    const a=(k-4)*.42,p=vec(Math.sin(a)*6.4,1.05,Math.cos(a)*6.4)
    ring.push(part(p.x,p.y,p.z,2.86,2.1,1.5,STONE,M.CONCRETE,rot(0,a)),part(p.x,2.16,p.z,2.9,.16,1.8,SAND,M.CONCRETE,rot(0,a)))
    hulls.push(hull(p.x,p.y,p.z,2.86,2.1,1.5,rot(0,a)))
  }
  const members=[0,1,2].map(k=>member('wall'+k,24,320,ring.slice(k*6,k*6+6),[],{hulls:hulls.slice(k*3,k*3+3)}))
  members.push(member('mount',14,240,[part(0,.3,0,5,.6,5,STONE,M.CONCRETE,ID,'barrel'),part(0,1,0,2.6,1,2.6,DEEP,M.METAL,ID,'barrel'),
    ...SIDES.map(s=>part(s*.85,2.1,0,.3,1.7,1.7,DEEP,M.METAL,ID,'trim'))],[],{hulls:[hull(0,.75,0,3.6,1.5,3.6)]}))
  const tilt=rot(Math.PI/2-.16),along=l=>vec(0,2.55,0).add(vec(0,l,0).applyQuaternion(tilt)),tube=(from,to,r,c)=>{const p=along((from+to)/2);return part(p.x,p.y,p.z,r,to-from,r,c,M.METAL,tilt,'barrel')}
  members.push(member('gun',21,170,[tube(-1.9,1.4,1.02,DEEP),tube(1.4,4.4,.74,DEEP),tube(4.4,9.2,.5,DEEP),tube(9.1,9.5,.62,DARK),tube(-2.2,-1.9,.8,GALV),
    part(0,2.9,.95,3.3,2.1,.12,OLIVE,M.METAL,rot(-.18)),part(0,2.55,0,2.2,.44,.44,GALV,M.METAL,Z90,'drum')],['mount'],
  {hulls:[{p:along(3.7),s:vec(.7,11.2,.7),q:tilt},hull(0,2.9,.95,3.3,2.1,.16,rot(-.18))]}))
  return erect(kit,{name:'Harbour battery',x,z,yaw,members})
}
