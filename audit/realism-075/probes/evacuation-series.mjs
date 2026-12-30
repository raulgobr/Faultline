// Fixed 60 Hz integrated series. The opening two Impulse shots use the
// audit camera. Subsequent cutter sweeps are scripted, not a player capture.
import {Arena} from '../../../src/game/arena.js'
import {Physics,stepSize} from '../../../src/game/physics.js'
import {Player} from '../../../src/game/player.js'
import {Crowd} from '../../../src/game/crowd.js'
import {Response} from '../../../src/game/response.js'
import {Effects} from '../../../src/game/effects.js'
import {FORWARD,H,seeded} from '../../../src/game/common.js'

await Physics.ready()
const original=Math.random
Math.random=seeded(10987)
const p=new Player()
p.eye.set(3,66,96)
p.pitch=-.35
p.yaw=-.335
p.orient()
const fx=new Effects()
const a=new Arena('free',(kind,pos,size,dir,obj)=>{
  fx.emit(kind,pos,size,p.eye,dir,obj)
  a.crowd?.event(kind,pos,size,dir,obj)
  a.response?.event(kind,pos,size)
})
try{
  a.fx=fx
  a.detail=2
  const c=a.crowd=new Crowd(a)
  a.response=new Response(a,p)
  const timeline=[],checks={invalidDoors:0,duplicatedActors:0,duplicateDeaths:0,duplicateEvacuations:0,
    unresolvedFallsRemoved:0,unsupportedFeet:0,untracked:0,orphanedTrips:0,badScore:0,wrongIndoorCount:0}
  const reported=new Set(),died=new Set(),evacuated=new Set(),slot=new Set(),evacuatedLaterDied=new Set()
  const metrics={wounds:0,openings:0,shears:0,doorExits:0,windowExits:0,retries:0,
    activatedUnderCover:0,falls:0,safeLandings:0,fatalLandings:0,peakActive:0,peakWaiting:0}
  const wound=a.wound,collapse=a.collapse,add=c.takeCover,escape=c.escape,kill=c.kill,remove=c.remove,move=c.move
  a.wound=function(b,broken,...rest){
    metrics.wounds++
    metrics.openings+=broken.filter(t=>t.wall).length
    return wound.call(this,b,broken,...rest)
  }
  a.collapse=function(...args){metrics.shears++;return collapse.apply(this,args)}
  c.takeCover=function(b,f,bay,resident,alarm){
    const made=add.call(this,b,f,bay,resident,alarm)
    if(made){
      metrics.activatedUnderCover++
      if(slot.has(resident))checks.duplicatedActors++
      slot.add(resident)
    }
    return made
  }
  c.escape=function(job){
    const before=job.retries??0
    const actor=escape.call(this,job)
    if((job.retries??0)>before)metrics.retries++
    if(!actor)return
    if(slot.has(actor.resident))checks.duplicatedActors++
    slot.add(actor.resident)
    const b=job.tower
    if(!b.rows.length||job.cancelled||!actor.resident)checks.invalidDoors++
    else if(job.hole){
      metrics.windowExits++
      if(job.hole.alive||job.row!==b.rows[job.floor])checks.invalidDoors++
    }else{
      metrics.doorExits++
      const i=Math.floor((actor.p.x-b.x+b.w*.5)/b.dx)
      const j=Math.floor((actor.p.z-b.z+b.d*.5)/b.dz)
      const x=Math.min(b.nx-1,Math.max(0,i)),z=Math.min(b.nz-1,Math.max(0,j))
      if(!b.rows[0].tiles[x*b.nz+z].alive||!job.inLobby&&job.row!==b.rows[job.floor])checks.invalidDoors++
    }
    return actor
  }
  a.score.onEvacuated=actor=>{
    if(!actor.resident)return
    if(evacuated.has(actor.resident))checks.duplicateEvacuations++
    evacuated.add(actor.resident)
  }
  c.kill=function(actor,...rest){
    const success=kill.call(this,actor,...rest)
    if(success&&actor.resident){
      if(died.has(actor.resident))checks.duplicateDeaths++
      if(evacuated.has(actor.resident))evacuatedLaterDied.add(actor.resident)
      died.add(actor.resident)
    }
    return success
  }
  c.remove=function(i){
    const person=this.people[i]
    if(person?.resident&&person.airborne&&!person.dead)checks.unresolvedFallsRemoved++
    return remove.call(this,i)
  }
  c.move=function(actor,...rest){
    const falling=actor.airborne
    const value=move.call(this,actor,...rest)
    if(!actor.resident)return value
    if(!falling&&actor.airborne)metrics.falls++
    if(falling&&actor.dead)metrics.fatalLandings++
    if(falling&&!actor.dead&&!actor.airborne)metrics.safeLandings++
    if(!actor.dead&&!actor.airborne&&actor.indoor){
      const b=actor.indoor
      const x=Math.floor((actor.p.x-b.x+b.w*.5)/b.dx),z=Math.floor((actor.p.z-b.z+b.d*.5)/b.dz)
      const floor=Math.round((actor.p.y-b.base)/H)
      // Only count two consecutive unsupported ticks. A step off the lip
      // is detected by support() on the next fixed step.
      if(floor>0&&!b.rows[floor-1]?.tiles[x*b.nz+z]?.alive){
        if(reported.has(actor))checks.unsupportedFeet++
        reported.add(actor)
      }else reported.delete(actor)
    }else reported.delete(actor)
    return value
  }
  const capture=step=>{
    const totals={},lost={},partial={}
    const actors=new Set(c.people.map(person=>person.resident).filter(Boolean))
    const trips=new Set(c.queue.filter(job=>!job.cancelled))
    let count=0
    for(const entry of c.occupants.addresses){
      for(const [f,bays] of entry.levels.entries())for(const bay of bays)for(const person of bay.people){
        count++
        const state=person.status
        totals[state]=(totals[state]??0)+1
        if(state==='active'&&!actors.has(person))checks.untracked++
        if((state==='transit'||state==='waiting')&&!trips.has(person.trip))checks.orphanedTrips++
        const b=entry.b,full=f>=b.rows.length
        if(full||f>0&&!b.rows[f-1].tiles[bay.tile.i*b.nz+bay.tile.j].alive){
          const group=full?lost:partial
          group[state]=(group[state]??0)+1
          if(!person.away||state==='room')checks.untracked++
        }
      }
    }
    if(count!==c.occupants.count||a.score.displaced!==(lost.displaced??0)+(partial.displaced??0)||
      died.size!==(totals.dead??0)||evacuated.size-evacuatedLaterDied.size!==(totals.evacuated??0))checks.badScore++
    timeline.push({step,count,floorsLost:a.score.counts.floors,totals,lost,partial,
      displaced:a.score.displaced,evacuated:a.score.evacuated,civilianDeaths:a.score.fatalities.civilian})
  }
  capture(0)
  const b=a.city.towers.find(t=>t.x===28&&t.z===28)
  const sweeps=[[108,5],[272,2],[436,0]]
  const steps=720
  for(let i=1;i<=steps;i++){
    let weapon=0,fire=i<=36
    for(const [at,floor] of sweeps){
      if(i<at||i>=at+4*b.nx*b.nz)continue
      const row=Math.floor((i-at)/(4*b.nz))
      p.eye.set(b.x+(row+.5)*b.dx-b.w*.5,b.base+(floor+.5)*H,b.z+b.d*.5+6)
      p.dir.copy(FORWARD)
      weapon=1
      fire=true
    }
    a.step(stepSize,{origin:p.eye,dir:p.dir,weapon,fire})
    c.step(stepSize,p.eye,p)
    fx.step(stepSize,a)
    a.score.tick(stepSize)
    metrics.peakActive=Math.max(metrics.peakActive,c.people.length)
    metrics.peakWaiting=Math.max(metrics.peakWaiting,c.queue.length)
    if(c.people.filter(actor=>actor.indoor).length!==c.indoors)checks.wrongIndoorCount++
    if(i%120===0||i===steps)capture(i)
  }
  console.log(JSON.stringify({version:'0.7.5',steps,sweeps,checks,metrics,activeResidents:slot.size,
    residentDeaths:died.size,residentEvacuations:evacuated.size,evacuatedLaterDied:evacuatedLaterDied.size,timeline},null,2))
  if(Object.values(checks).some(n=>n>0))process.exitCode=1
}finally{
  a.dispose()
  Math.random=original
}
