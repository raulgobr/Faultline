import {vec,part,placed,link,rot,ID,TAU,MAT as M} from '../common.js'
import {DOME,segmentId} from './reactor-shapes.js'
import {hull} from './power-yard.js'
import {machine} from './reactor-models.js'

// What stands inside of a reactor building: the vessel in its shield of concrete,
// two steam generators, the pipes between them, stairs, and the crane that runs
// round on the wall under the dome. All of it are members of the building.
const steel=0x5c666a,pale=0xb9c0bd,dark=0x30363a,yellow=0xd2a03a,concrete=0xa9a498,orange=0xffa246,red=0xa8392c
const fine=a=>Object.assign(a,{fine:true})
const out=(angle,r,y=0)=>vec(Math.sin(angle)*r,y,Math.cos(angle)*r)
export const CRANE={y:30.6,reach:DOME.radius-DOME.thick-.6}

// A lamp in its cage, always on: the glow is what one sees through a hole.
const lamp=(x,y,z,w=.5)=>part(x,y,z,w,.34,w,orange,M.GLOW,ID,'drum')
function rail(points,high=1.05){
  const list=[]
  points.forEach((b,i)=>{
    if(!i)return
    const a=points[i-1]
    for(const y of [high,high*.5])list.push(fine(link(a.clone().add(vec(0,y)),b.clone().add(vec(0,y)),.05,yellow,M.METAL)))
    list.push(fine(part(b.x,b.y+high/2,b.z,.05,high,.05,yellow,M.METAL,ID,'rod')))
  })
  return list
}
function flight(a,b,wide=1.1){
  const list=[],n=Math.max(3,Math.round((b.y-a.y)/.24)),run=vec(b.x-a.x,0,b.z-a.z),yaw=rot(0,Math.atan2(run.x,run.z)),side=vec(run.z,0,-run.x).normalize().multiplyScalar(wide/2)
  for(let i=0;i<n;i++){const p=a.clone().lerp(b,(i+.5)/n);list.push(fine(part(p.x,p.y,p.z,wide,.05,run.length()/n+.04,0x55595b,M.METAL,yaw)))}
  for(const s of [-1,1]){
    const p=a.clone().addScaledVector(side,s),q=b.clone().addScaledVector(side,s)
    list.push(link(p,q,.12,steel,M.METAL,'box'),...rail([p,q]))
  }
  return list
}

// What carries a walker up a flight: a slope through the front edges of its treads.
function slope(a,b,wide=1.1){
  const q=rot(-Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z)),Math.atan2(b.x-a.x,b.z-a.z))
  return {p:a.clone().lerp(b,.5).add(vec(0,-.06,0).applyQuaternion(q)),s:vec(wide,.16,a.distanceTo(b)+.3),q}
}

// A round slab made of four boxes: an octagon whose corners lie on the circle.
const slab=(r,y,high)=>[0,1,2,3].map(i=>hull(0,y,0,1.848*r,high,.766*r,rot(0,i*TAU/8)))

const DECK=8.4,SHIELD=6.4
// The stairs arrive in the middle of the piece of the rail that is left out.
const LANDING=-TAU/12,FOOT=out(LANDING-.38,16.6,.3),HEAD=out(LANDING,SHIELD+1.6,DECK)
function vessel(){
  const parts=[],n=12
  // The shield: a ring of concrete blocks, with the deck of the operators on it.
  for(let i=0;i<n;i++){
    const a=i/n*TAU,wide=2*SHIELD*Math.tan(Math.PI/n)
    parts.push(part(...out(a,SHIELD-.9,DECK/2).toArray(),wide-.2,DECK,1.8,concrete,M.CONCRETE,rot(0,a)))
    parts.push(fine(part(...out(a,SHIELD+.5,DECK-.1).toArray(),wide+.9,.14,2.6,0x55595b,M.METAL,rot(0,a))))
    if(i%2)parts.push(lamp(...out(a,SHIELD+.25,DECK*.62).toArray()))
  }
  parts.push(...rail(Array.from({length:n},(_,i)=>out(LANDING+(i+.5)/n*TAU,SHIELD+1.75,DECK))))
  parts.push(...flight(FOOT,HEAD))
  // The head with its ring of studs, and the drives of the control rods on top.
  parts.push(part(0,DECK-1,0,5.6,2.2,5.6,0x7f898b,M.METAL,ID,'barrel'),machine('nuHead',0xc3c8c4,{at:vec(0,DECK+.5)}))
  return {id:'vessel',parts,hulls:[...slab(SHIELD+.3,DECK/2,DECK-.1),...slab(SHIELD+1.95,DECK-.1,.16),hull(0,DECK+3,0,3.6,6,3.6),slope(FOOT,HEAD)],
    mass:420,hp:520,on:[],burst:'steam',brittle:false,joint:0}
}
// A steam generator: slim below, wide above, on a skirt, with the pipe to the vessel.
function generator(i,angle){
  const p=out(angle,12.2),{x,z}=p,parts=[machine('nuSteam',0x8fa3a0,{at:p.clone(),q:rot(0,angle)}),
    // The pump that sends the water round, beside it.
    machine('nuMotor',0x4f7484,{at:out(angle+(angle>TAU/4?.36:-.36),13.4,.3),q:rot(0,angle)})]
  // Steam leaves at the top and goes down to the wall towards the turbine hall.
  const from=vec(x,24.6,z),knee=vec(x-1.2,26.4,z*.84),turn=vec(-15.6,26.4,z*.52),down=vec(-16.4,10.6,z*.4),to=vec(-19.8,10.4,z*.3)
  for(const [a,b] of [[from,knee],[knee,turn],[turn,down],[down,to]])parts.push(link(a,b,1.15,0xa9b0ae,M.METAL,'drum'))
  for(const a of [knee,turn,down])parts.push(part(a.x,a.y,a.z,1.2,1.2,1.2,0xa9b0ae,M.METAL,ID,'ball'))
  parts.push(link(vec(x,3.4,z),out(angle,SHIELD-.6,3.4),1.4,pale,M.METAL,'drum'),link(out(angle+.24,12,2.6),out(angle+.42,SHIELD-.6,2.6),1.1,0x4f7484,M.METAL,'drum'))
  // A gallery around the shoulder and a stair up to it.
  const ring=Array.from({length:9},(_,k)=>out(k/8*TAU,3.5,15.4).add(vec(x,0,z)))
  for(let k=0;k<8;k++)parts.push(fine(part(...out((k+.5)/8*TAU,2.9,15.3).add(vec(x,0,z)).toArray(),2.7,.1,1.3,0x55595b,M.METAL,rot(0,(k+.5)/8*TAU))))
  parts.push(...rail(ring),lamp(x+2.6,14.6,z),lamp(x-2.6,14.6,z),lamp(x,8,z+2.4),lamp(x,8,z-2.4))
  const s=Math.sign(z)||1
  parts.push(...flight(vec(x+3.6,.3,z-s*5.4),vec(x+3.6,8,z+s*.4)),...flight(vec(x+4.8,8,z+s*.4),vec(x+3.1,15.4,z-s*3.2)),fine(part(x+4.2,7.95,z+s*1,2.6,.1,1.5,0x55595b,M.METAL)))
  return {id:'steam'+i,parts,hulls:[hull(x,8.5,z,3.4,16,3.4),hull(x,20,z,4.4,8,4.4),hull(x+3.6,4,z-s*2.4,1.1,9.6,.16,rot(s*.93))],mass:310,hp:240,on:[],burst:'steam',brittle:false,joint:0}
}
// The crane: two girders right across, on wheels on the rail of the wall.
function crane(){
  const {y,reach}=CRANE,yaw=.5,parts=[]
  for(const s of [-1,1])for(const side of [-1,1])parts.push(machine('nuGirder',yellow,{at:vec(side*8.925,y,s*2.1),q:rot(0,s<0?Math.PI:0)}))
  for(const s of [-1,1])parts.push(part(s*(reach-.7),y-.2,0,1.2,1.7,5.6,dark,M.METAL))
  parts.push(machine('nuTrolley',red,{at:vec(3.4,y+1.3)}),part(3.05,y-5.2,-.4,.07,12,.07,dark,M.METAL,ID,'rod'),part(3.05,y-5.2,.4,.07,12,.07,dark,M.METAL,ID,'rod'),part(3.05,y-11.6,0,1.2,1.4,.9,yellow,M.METAL),
    part(-reach+4.4,y-2.4,3.6,2.2,2.2,2,pale,M.METAL),part(-reach+4.4,y-2.1,3.6,2.24,1,2.04,0x26363c,M.GLASS))
  const q=rot(0,yaw)
  // Its rail lies on the wall: it goes with either of the two segments below its ends.
  const ends=[TAU/4+yaw,-TAU/4+yaw].map(a=>segmentId(2,Math.round(a/(TAU/10))))
  return {id:'crane',parts:placed(parts,vec(),q),hulls:[hull(0,y,0,2*reach-1,2.2,5,q),hull(...vec(3.4,y+2,0).applyQuaternion(q).toArray(),4.6,2,5,q)],mass:130,hp:150,on:ends,needs:2,brittle:false,joint:0}
}
// What hangs on the inside of a segment, in the frame that has the wall at +z: the
// rail of the crane, lamps, and a cable tray that runs round.
export function onWall(ring){
  const r=DOME.radius-DOME.thick-.1,list=[],half=Math.PI/20
  const at=(a,...parts)=>list.push(...placed(parts,out(a,r),rot(0,a)))
  if(ring===2)for(const s of [-1,1])at(s*half,part(0,CRANE.y-1.75,-.5,2*r*Math.tan(half)+.05,.8,1.1,dark,M.METAL),part(0,CRANE.y-1.25,-.55,2*r*Math.tan(half)+.02,.2,.16,0x8d9698,M.METAL))
  if(ring<3)at(0,part(0,[7.2,18.6,26.4][ring],-.3,.95,.4,.45,orange,M.GLOW),fine(part(0,[7.2,18.6,26.4][ring]+.3,-.25,1.15,.2,.6,dark,M.METAL)))
  if(ring<2)for(const s of [-1,1])at(s*half,fine(part(0,[9.6,20.4][ring],-.3,2*r*Math.tan(half)+.02,.14,.5,0x7f8b90,M.METAL)))
  return list
}
export const inside=()=>[vessel(),generator(0,TAU/4-.9),generator(1,TAU/4+.9),crane()]
