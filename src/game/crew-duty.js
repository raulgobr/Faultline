import {vec} from './common.js'
import {MOOD,begin,interrupt,letGo} from './crowd-mood.js'

// What dismounted crews do when there is nothing to hose down or to shoot at.
// Firefighters treat the injured first and then search the ruins. Officers
// hold the cordon. Each looks for the next task about twice a second.
const {TREATING,SEARCHING,GUARDING,FALLEN,LIMPING}=MOOD
const THINK=.55,PATIENTS=26,RUINS=48,SEEN_FROM=95
const REACH_IN=14,GIVE_UP=40
const sq=(x,z)=>x*x+z*z
const hurt=a=>a.role==='civilian'&&(a.mood===LIMPING&&a.limp>.4||a.mood===FALLEN&&a.down>1)

// ---- First aid, for firefighters and paramedics

// Visitor for the live grid: the closest person who needs a hand. They take
// over from a passer-by, and leave everybody else to those who are there.
const ward={p:null,best:0,patient:null,now:0,fits:hurt}
function triage(b){
  if(b.partner&&b.partner.role!=='civilian'||b.panic>0&&b.down<=0||b.unreached>ward.now)return
  const d2=sq(b.p.x-ward.p.x,b.p.z-ward.p.z)
  if(d2<ward.best&&ward.fits(b)){ward.best=d2;ward.patient=b}
}
export function nearestPatient(crowd,p,range=PATIENTS,fits=hurt){
  ward.p=p
  ward.now=crowd.time
  ward.best=range**2
  ward.fits=fits
  crowd.nearby(p,range,triage)
  const b=ward.patient
  ward.p=ward.patient=null
  ward.fits=hurt
  return b
}
export function lookAfter(a,b){
  letGo(b)
  a.partner=b
  b.partner=a
  a.patience=REACH_IN
  // The patient waits for the kit to be opened.
  if(!b.down)begin(b,FALLEN,11,a.p)
}
// The helper walks up, kneels down and works for some seconds. The answer is
// 0 until they are through with it, one way or the other.
export const TREATED=1,LOST=2
export function treat(crowd,a,dt,wish,seconds=6.5,pace=3){
  const b=a.partner
  if(b.dead||b.partner!==a||!b.down&&!b.act&&!b.injury){release(a);return LOST}
  wish.set(b.p.x-a.p.x,0,b.p.z-a.p.z)
  if(wish.lengthSq()>1.4){
    wish.setLength(pace)
    if(b.act)b.wait=Math.max(b.wait,6)
    // Rubble may cut them off. Neither of the two waits for ever.
    if((a.patience-=dt)>0)return 0
    b.unreached=crowd.time+GIVE_UP
    release(a)
    return LOST
  }
  wish.set(0,0,0)
  if(a.act!==TREATING)begin(a,TREATING,seconds,b.p)
  if(b.act)b.wait=1
  return a.wait>0?0:TREATED
}
// A bandage does not mend a leg, but they can stand on it.
export function relieve(b){
  b.limp*=.35
  b.down=Math.min(b.down,.1)
}
export function release(a){
  const b=a.partner
  a.partner=null
  interrupt(a)
  if(b?.partner===a){b.partner=null;interrupt(b)}
}

// Work along the edge of the nearest heap, a few metres at a time.
function nextHeap(crowd,a){
  let best=RUINS**2,heap=null
  for(const r of crowd.arena.ruins||[]){
    if(r.elevated||r.s.y<.4)continue
    const d2=sq(r.p.x-a.p.x,r.p.z-a.p.z)
    if(d2<best){best=d2;heap=r}
  }
  if(!heap)return false
  const turn=(a.trait+a.searched*.29)*Math.PI*2,spot=a.spotLook??=vec()
  a.searched++
  spot.set(heap.p.x+Math.cos(turn)*(heap.s.x*.5+1.15),a.p.y,heap.p.z+Math.sin(turn)*(heap.s.z*.5+1.15))
  if(crowd.occupied(spot,.3,null))return false
  a.look.set(heap.p.x,.3,heap.p.z)
  a.spot=spot
  a.patience=9
  return true
}
function search(a,dt,wish){
  if(a.act===SEARCHING){
    wish.set(0,0,0)
    if(a.wait<=0)interrupt(a)
    return
  }
  wish.set(a.spot.x-a.p.x,0,a.spot.z-a.p.z)
  a.patience-=dt
  if(wish.lengthSq()<.7){
    const look=a.look
    a.spot=null
    begin(a,SEARCHING,4.5+a.trait*4,look)
    wish.set(0,0,0)
  }else if(a.patience<=0)interrupt(a)
  else wish.setLength(2.6)
}

// Returns true while this firefighter has work beside the hoses.
export function assistCrew(crowd,a,dt,wish){
  if(a.partner){
    const b=a.partner
    if(treat(crowd,a,dt,wish)===TREATED){relieve(b);release(a)}
  }else if(a.act||a.spot)search(a,dt,wish)
  else if((a.think-=dt)<=0){
    a.think=THINK
    const b=nearestPatient(crowd,a.p)
    if(b)lookAfter(a,b)
    return !!b||nextHeap(crowd,a)
  }else return false
  return true
}

// An officer without a target holds the street against the closed area.
export function holdCordon(crowd,a,ready){
  const zone=crowd.danger.cordonAt(a.unit,SEEN_FROM)
  if(!zone||!ready){
    if(a.act===GUARDING)interrupt(a)
    return
  }
  // Face outwards, to the people who are being kept back.
  a.look.set(2*a.p.x-zone.p.x,a.p.y+1.5,2*a.p.z-zone.p.z)
  a.act=GUARDING
  a.wait=1
}
export const standDown=a=>{if(a.act||a.spot||a.partner)release(a)}
