import {H,vec,clamp,TAU} from './common.js'
import {memory} from './crowd-bones.js'

// The people in a storey that stands open to the player. The residents of
// occupants.js belong to its painted windows. Once the rooms are real they
// take the chairs, sofas and counters that the furnishing has for them. They
// look up when somebody comes near and get down when the house is hit.
const MOST=12, REACH=27, NOTICE=5.5
const smooth=x=>x*x*(3-2*x)
const wrap=a=>a-TAU*Math.round(a/TAU)
const none=[]

// Who sits down has put his bag away.
const unpacked=style=>style.bag?{...style,bag:0,outfit:undefined}:style
const spread=(seats,n)=>seats.length<=n?seats:seats.filter((_,i)=>Math.floor(i*n/seats.length)!==Math.floor((i-1)*n/seats.length))
// Who of this storey sits where, for as long as it stays open.
export function settle(occupants,s){
  const {b,f,made}=s,bays=occupants?.walls.get(b)?.levels[f]
  if(!bays||!made?.seats.length||occupants.vacant)return none
  const people=bays.flatMap(bay=>bay.people).filter(a=>!a.away&&!a.trip&&!a.detached)
  return spread(made.seats,Math.min(MOST,people.length)).map((seat,i)=>({resident:people[i],seat,storey:s,person:null,chair:null,sofa:null,
    bay:clamp(Math.floor((seat.p.x-b.x+b.w/2)/b.dx),0,b.nx-1)*b.nz+clamp(Math.floor((seat.p.z-b.z+b.d/2)/b.dz),0,b.nz-1),
    lost:false,shown:1,turn:0,lod:0,
    pose:{p:seat.p.clone(),face:vec(Math.sin(seat.yaw),0,Math.cos(seat.yaw)),role:'civilian',airborne:false,recover:0,speed:0,panic:0,
      style:seat.on?unpacked(people[i].style):people[i].style,lap:seat.on&&!seat.busy?1:0,phone:!seat.on&&!seat.busy&&people[i].seed>4,coverage:1,figure:memory()}}))
}
// Their pose now. Those who sat get down behind their chair.
export function posture(tenant,eye,time,alarm,dt){
  const {resident:a,seat,pose}=tenant,age=time-alarm-.15-a.seed*.09
  const down=age>0?smooth(clamp(age/.6,0,1)):0,back=seat.on?.62*down:0
  pose.p.set(seat.p.x-pose.face.x*back,seat.p.y,seat.p.z-pose.face.z*back)
  pose.seated=seat.on?1-down:0
  pose.figure.brace=down
  pose.phase=(time+a.seed)*.12
  const x=eye.x-pose.p.x,z=eye.z-pose.p.z,aside=wrap(Math.atan2(x,z)-seat.yaw)
  const met=!down&&x*x+z*z<NOTICE*NOTICE&&Math.abs(aside)<2.2&&Math.abs(eye.y-seat.p.y-1.6)<1.5
  const rest=seat.busy?.06*Math.sin(time*.8+a.seed):.4*Math.sin(time*.31+a.seed)**3
  tenant.turn+=((met?clamp(aside,-1.5,1.5):rest)-tenant.turn)*Math.min(1,dt*4.5)
  pose.gaze=tenant.turn*.7
  pose.bodyYaw=tenant.turn*.3
  pose.nod=met?0:seat.busy&&seat.on?.13:.03
  return pose
}
export const floorless=({b,f},bay)=>f>0&&!b.rows[f-1]?.tiles[bay]?.alive
const gone=(s,bay)=>!s.row.tiles[bay]?.alive||floorless(s,bay)
// Is the sofa still there on which this one sat? A piece of the storey, see
// indoor-pieces.js, or in a storey without collision only its box.
export const onSofa=({sofa,storey:s,bay})=>!!sofa&&!sofa.gone&&s.b.rows[s.f]===s.row&&!gone(s,sofa.bay??bay)
// Nobody sits there before the storey is furnished, and before the residents of
// the house are known.
function moveIn({occupants},s){
  occupants.house(s.b)
  return settle(occupants,s)
}
export const tenantsOf=(crowd,s)=>s.made?s.tenants??=moveIn(crowd,s):none
// Is this one still in the room?
export function present(s,t){
  if(t.counted!==s.version)t.lost=gone(s,t.bay)
  t.counted=s.version
  return !t.lost&&!t.resident.away
}
// Since when the house or this storey is in alarm.
export const alarmOf=(crowd,s)=>Math.min(s.alarm??Infinity,crowd.occupants.walls.get(s.b)?.alarm??Infinity)

// Those in view, posed for this picture. `lod` is their level of detail. The
// list serves again for the next picture.
export function tenantsInView(crowd,view,dt,forward){
  const {storeys,inside}=crowd.arena,{eye}=view
  const seen=crowd.visibleTenants??=[]
  seen.length=0
  if(!storeys?.length)return seen
  for(const s of storeys){
    // Nobody is seen through a floor, or behind glass from far away.
    if(inside?inside.tower!==s.b||inside.floor!==s.f:Math.abs(eye.y-s.b.base-s.f*H-1.6)>7)continue
    const alarm=alarmOf(crowd,s)
    for(const t of tenantsOf(crowd,s)){
      present(s,t)
      if(t.lost)continue
      // Who has left for the street fades from the room.
      t.shown=clamp(t.shown+(t.resident.away?-dt*1.6:dt*1.6),0,1)
      if(t.shown<.03)continue
      const x=t.seat.p.x-eye.x,z=t.seat.p.z-eye.z,d=x*x+z*z
      if(d>REACH*REACH||x*forward.x+z*forward.z< -1.5)continue
      t.lod=d<16?0:d<100?1:2
      posture(t,eye,crowd.time,alarm,dt).coverage=t.shown
      seen.push(t)
    }
  }
  return seen
}
