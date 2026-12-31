import {H,vec,quat} from './common.js'
import {personContact} from './person-contact.js'
import {posture,tenantsOf,alarmOf,present,floorless} from './tenants.js'
import {loosen} from './indoor-damage.js'

// The residents of open storeys have a pose but no place in the grid of the
// crowd. Shots and blasts look for them here. Whoever is hit becomes a person
// of the crowd at that place and in that pose, and falls like everybody else.

// Above a floor: the head of the tallest, and what lies between two floors.
const TALL=2.1,BELOW=.3
// Metres in which a shot is heard as if it were in the same room, and through
// how much height a blast frightens.
const HEARD=16,SHAKES=7
// Height of the chest of somebody who sits, and how near to it a probe ends, so
// that it does not meet their own chair.
const CHEST=.95,CLEAR=.5
// The back of a chair, a screen or a thin partition does not stop a shot: so
// many metres behind the first solid it still finds somebody.
const THROUGH=.5
const chest=vec(),way=vec(),start=vec(),inside=vec(),turned=quat()

// The nearest resident on a ray that meets the first solid after `limit` metres.
// The answer is only valid until the next call.
export function tenantRay(crowd,origin,dir,limit){
  const {storeys}=crowd.arena
  if(!storeys?.length)return null
  const found=crowd.tenantHit??={tenant:null,dist:0,bodyPart:null}
  limit+=THROUGH
  found.tenant=null
  found.dist=limit
  const end=origin.y+dir.y*limit,low=Math.min(origin.y,end),high=Math.max(origin.y,end)
  for(const s of storeys){
    const floor=s.b.base+s.f*H
    if(low>floor+TALL||high<floor-BELOW)continue
    for(const t of tenantsOf(crowd,s)){
      const x=t.seat.p.x-origin.x,z=t.seat.p.z-origin.z,along=x*dir.x+z*dir.z,d2=x*x+z*z
      // Not behind the muzzle, not beyond the first hit, not beside the line.
      if(along<-1.2||d2>(found.dist+1.2)**2||(x*dir.z-z*dir.x)**2>1.44*(dir.x*dir.x+dir.z*dir.z)||!present(s,t))continue
      posture(t,crowd.eye,crowd.time,alarmOf(crowd,s),0)
      const hit=personContact(t.pose,origin,dir,found.dist,0,null)
      if(!hit)continue
      found.tenant=t
      found.dist=hit.dist
      found.bodyPart=hit.bodyPart
    }
  }
  return found.tenant?found:null
}

// The chair rolls away from below somebody who is hit on it. Sofas stay.
function unseat(crowd,t){
  const {seat,storey:s,pose}=t
  if(!seat.on||pose.seated<.4||!crowd.arena.addRubble)return
  const chair=s.made.loose.find(a=>!a.on&&Math.hypot(a.p.x-seat.p.x,a.p.z-seat.p.z)<.3)
  if(chair)t.chair=loosen(crowd.arena,s,{thing:chair},vec(-pose.face.x*3.2,.3,-pose.face.z*3.2))
  else{
    const solid=s.made.solids.find(a=>around(a,seat))
    if(solid)t.sofa=s.goods?.find(piece=>piece.solid===solid)??{solid}
  }
}
// Does somebody on this seat sit inside the solid `a`, deeper than on its top?
const around=({p,s,q},seat)=>{
  inside.subVectors(seat.p,p)
  if(q)inside.applyQuaternion(turned.copy(q).conjugate())
  return Math.abs(inside.x)<s.x*.5&&Math.abs(inside.z)<s.z*.5&&p.y+s.y*.5>seat.p.y+seat.on+.1&&s.y<1.2
}
// From here on this resident is a person of the crowd.
export function embody(crowd,t){
  if(t.person)return t.person
  const {resident,storey:s}=t
  // A blast also finds those who have never been drawn, and so have no pose.
  const pose=posture(t,crowd.eye,crowd.time,alarmOf(crowd,s),0),a=t.person=crowd.add(pose.p.clone())
  if(resident.trip)resident.trip.cancelled=true
  resident.trip=null
  crowd.occupants.status(resident,'active')
  a.resident=resident
  a.style=pose.style
  a.phase=pose.phase
  a.face.copy(pose.face)
  // The fall begins on the chair, see recordPose(), and nobody who is hurt gets
  // up to walk about in the house, see severity().
  a.tenant=t
  a.indoor=s.b
  crowd.indoors++
  const i=s.tenants.indexOf(t)
  if(i>=0)s.tenants.splice(i,1)
  unseat(crowd,t)
  scare(crowd,s,a.p)
  return a
}

// Something of this storey has just broken. Who sat in a bay that is gone falls
// with its floor, or lies hurt under the open sky when the floor is still there.
export function spill(crowd,s,hurt){
  const list=s.tenants
  if(!crowd||!list)return
  for(let i=list.length-1;i>=0;i--){
    const t=list[i]
    if(t.lost||present(s,t)||t.resident.away)continue
    hurt(embody(crowd,t),floorless(s,t.bay))
  }
}

// Whoever is left in this storey screams and gets down.
function scare(crowd,s,p){
  if(s.alarm<=crowd.time)return
  s.alarm=crowd.time
  const n=tenantsOf(crowd,s).length
  if(n)crowd.arena.emit?.('panic',p.clone().setY(p.y+1.2),n)
}
// A bang of the kind that empties a street is heard in the rooms as well.
export function hearIndoors(crowd,kind,p,size){
  const {storeys}=crowd.arena
  if(!storeys?.length)return
  const blast=kind==='blast'||kind==='petrolBlast'||kind==='tankShot',far=blast?HEARD+size*2:HEARD
  for(const s of storeys){
    const up=p.y-s.b.base-s.f*H
    if(blast?Math.abs(up-1.5)>SHAKES:up<-BELOW||up>H)continue
    for(const t of tenantsOf(crowd,s)){
      const x=t.seat.p.x-p.x,z=t.seat.p.z-p.z
      if(x*x+z*z>far*far)continue
      scare(crowd,s,t.seat.p)
      break
    }
  }
}

// A blast in a storey, or through its wall. `strike(a,away,dist)` does to one
// of them what it does to everybody else within `reach` metres.
export function tenantBlast(crowd,p,reach,source,strike){
  const {storeys,physics}=crowd.arena
  if(!storeys?.length)return
  for(const s of storeys){
    const floor=s.b.base+s.f*H
    if(p.y>floor+H+.5||p.y<floor-1)continue
    const list=tenantsOf(crowd,s)
    // Whoever is hit leaves the list, so it is walked backwards.
    for(let i=list.length-1;i>=0;i--){
      const t=list[i]
      if(!present(s,t))continue
      chest.copy(t.pose.p).y+=CHEST*t.pose.style.size
      way.subVectors(chest,p)
      const dist=way.length()
      if(dist>=reach)continue
      way.multiplyScalar(1/(dist||1))
      const free=dist-CLEAR
      if(free>.06&&physics?.ray?.(start.copy(chest).addScaledVector(way,-CLEAR),chest.copy(way).negate(),free-.04,source,true))continue
      strike(t,way,dist)
    }
  }
}
