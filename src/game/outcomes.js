import {clamp} from './common.js'
import {wound} from './blood.js'
import {severity,collapse,drip} from './wounded.js'
import {embody} from './tenant-hit.js'
export {rescue} from './wounded.js'

// Contact geometry comes from the registered pose. These are game responses
// on the simulation clock, shared by close and distant actors. Effects, LOD
// and the articulated fall pool never decide whether someone survives.
export function resolveContact(crowd,hit,direction,power,weapon,variant){
  if(hit.tenant)hit.person=embody(crowd,hit.tenant)
  const {person:a,p,bodyPart}=hit
  if(!a||a.dead)return false
  // A shell can leave a hit in the body that is survived (`spared`), one that
  // a vest has caught (`stopped`), and legs that will not carry (`swept`).
  const limb=bodyPart==='arm'||bodyPart==='leg'||hit.spared
  const previous=a.injury
  if(!hit.stopped)bleed(crowd,a,hit,direction,power,weapon)
  // Whoever cannot walk any more does not survive another one, light as it is.
  if(!limb||weapon==='impulse'||previous?.down||previous?.severity===3){
    return crowd.kill(a,direction,power,{weapon,variant,bodyPart,point:p.clone()})
  }
  // A light graze interrupts a stride. A hard hit, or another hit before
  // balance returns, forces a longer stop, followed by a guarded walk.
  const down=!!previous||power>=3||bodyPart==='leg'&&power>=2
  const pause=down?2.45+power*.4:.34+power*.08
  const duration=pause+(down?2.4:.6)
  if(!previous)crowd.arena.score?.hurt?.(a)
  const side=Math.sign((p.x-a.p.x)*a.face.z-(p.z-a.p.z)*a.face.x)||(a.id%2?1:-1)
  crowd.captureReaction?.(a)
  const grade=severity(crowd,a,down,hit.swept)
  a.injury={down,bodyPart:bodyPart==='leg'?bodyPart:'arm',side,duration,remaining:duration,pause,
    severity:grade,bleeding:[0,.35,.65,1][grade],dies:Infinity,treated:false}
  a.due=0
  a.recover=Math.max(a.recover,pause)
  a.aiming=false
  a.jet=null
  a.cooldown=Math.max(a.cooldown||0,pause)
  a.v.x=a.v.x*.24+direction.x*Math.min(1.45,power*.43)
  a.v.z=a.v.z*.24+direction.z*Math.min(1.45,power*.43)
  if(a.role==='civilian')crowd.alarm(a,p)
  if(grade===3)collapse(crowd,a,direction,power,hit,weapon)
  return true
}
// The beam burns shut what it cuts, and a push leaves no wound.
function bleed(crowd,a,{p,bodyPart},direction,power,weapon){
  if(!crowd.blood||weapon==='impulse')return
  wound(crowd,a,p,bodyPart,weapon==='cutter'?.035:clamp(.045+power*.006,.045,.09))
  if(weapon!=='cutter')crowd.blood.hit(a,p,direction,power,weapon)
}

export function recoverContact(crowd,a,dt){
  const injury=a.injury
  drip(crowd,a,dt)
  injury.pause-=dt
  injury.remaining-=dt
  if(injury.remaining<=0){
    // The shock is over. A bad leg hurts for a good while longer.
    if(injury.down||injury.bodyPart==='leg')crowd.limp?.(a,injury.down?.8:.5,injury.down?75:40)
    a.injury=null
    crowd.arena.score?.recovered?.(a)
  }else if(injury.pause>0)a.recover=Math.max(a.recover,injury.pause)
}
