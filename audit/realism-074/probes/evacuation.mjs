// Run from the project root under the shared audit lock and resource limits.
// No rendering. Timings below are simulated seconds, distances are metres.
import {Arena} from '../../../src/game/arena.js'
import {Physics,stepSize as dt} from '../../../src/game/physics.js'
import {Player} from '../../../src/game/player.js'
import {Crowd,crewHeight} from '../../../src/game/crowd.js'
import {Response} from '../../../src/game/response.js'
import {Effects} from '../../../src/game/effects.js'
import {Score} from '../../../src/game/score.js'
import {makeTower} from '../../../src/game/district.js'
import {breakTile} from '../../../src/game/structure.js'
import {planExit} from '../../../src/game/evacuation.js'
import {vec,seeded,H} from '../../../src/game/common.js'
import {exposedRooms} from '../../../src/game/interior.js'

const round=v=>Math.round(v*1000)/1000
const xyz=v=>[v.x,v.y,v.z].map(round)
const residents=levels=>levels.flatMap(level=>level.flatMap(bay=>bay.people))
const scores=score=>({evacuated:score.evacuated,civilianDeaths:score.fatalities.civilian})
// Follow the project's two-shot replay. Inspect the same sight lines as
// Crowd.impact directly after the shell breaks without applying a second hit.
async function replay(){
  await Physics.ready()
  const original=Math.random
  Math.random=seeded(10987)
  const player=new Player()
  player.eye.set(3,66,96)
  player.pitch=-.35
  player.yaw=-.335
  player.orient()
  const fx=new Effects()
  const arena=new Arena('free',(kind,pos,size,dir,obj)=>{
    fx.emit(kind,pos,size,player.eye,dir,obj)
    arena.crowd?.event(kind,pos,size,dir,obj)
    arena.response?.event(kind,pos,size)
  })
  try{
    arena.fx=fx
    arena.detail=2
    const c=arena.crowd=new Crowd(arena)
    arena.response=new Response(arena,player)
    const result={start:{towers:arena.city.towers.length,walkers:c.people.length,residents:c.occupants.count},
      steps:240,shots:[],detachments:[]}
    const blast=arena.blast,uncover=c.uncover,tracked=[],lost=[]
    let candidates
    // Measure the full eligible set before the production five-person cap.
    // A window pose is a proxy for position, not a closed-room collider.
    c.uncover=function(b,broken){
      if(candidates){
        const block=this.occupants.walls.get(b)
        for(const t of exposedRooms(b,broken)){
          const f=Math.floor((t.p.y-b.base)/H)
          if(!block.levels[f]||this.time-block.alarm>f*.14+5.25)continue
          for(const bay of block.levels[f])if(bay.tile===t)for(const a of bay.people){
            if(a.away||a.trip?.hole)continue
            const pose=this.occupants.locate(a,bay,this.time,block.alarm,f)
            if(pose.visibility<.56)continue
            const body=pose.p.clone()
            body.y+=crewHeight(a)
            candidates.set(a,body)
          }
        }
      }
      uncover.call(this,b,broken)
    }
    arena.blast=function(p,r,dir,hit,source,shot){
      const firstID=c.id
      candidates=shot?.kind==='impulse'?new Map():null
      blast.call(this,p,r,dir,hit,source,shot)
      if(shot?.kind!=='impulse')return
      const eligible={total:candidates.size,inRange:0,clearInRangeAfterFracture:0,
        transferredInRange:0,nearest:null}
      for(const [a,body] of candidates){
        const ray=p.clone().sub(body)
        const dist=ray.length()
        if(eligible.nearest===null||dist<eligible.nearest)eligible.nearest=round(dist)
        if(dist>=.83*r)continue
        eligible.inRange++
        if(a.away)eligible.transferredInRange++
        if(dist<=.06||!this.physics.ray(body,ray.normalize(),dist-.04,source,true))eligible.clearInRangeAfterFracture++
      }
      candidates=null
      const newResidents=c.people.filter(a=>a.id>=firstID&&a.indoor)
      const subjects=[]
      for(const a of newResidents){
        const body=a.p.clone()
        body.y+=crewHeight(a)
        const ray=p.clone().sub(body)
        const dist=ray.length()
        const inRange=dist<.83*r
        const clear=dist<=.06||!this.physics.ray(body,ray.normalize(),dist-.04,source,true)
        const entry={id:a.id,distance:round(dist),inRange,clearAfterFracture:clear,aliveOnReturn:!a.dead}
        subjects.push(entry)
        tracked.push({a,entry})
      }
      result.shots.push({time:round(this.time),tower:hit?.obj?.index,at:xyz(p),crowdRadius:round(r*.83),eligible,subjects})
    }
    const collapse=arena.collapse
    arena.collapse=function(b){
      const block=c.occupants.walls.get(b)
      const before=b.rows.length
      collapse.call(this,b)
      const after=b.rows.length
      const removed=residents(block.levels.slice(after,before))
      lost.push(...removed)
      result.detachments.push({time:round(this.time),tower:b.index,before,after,registered:removed.length,
        markedAway:removed.filter(a=>a.away).length,queued:removed.filter(a=>a.trip).length,
        noTripAndNotAway:removed.filter(a=>!a.trip&&!a.away).length})
    }
    for(let i=1;i<=result.steps;i++){
      arena.step(dt,{origin:player.eye,dir:player.dir,weapon:0,fire:i<=36})
      c.step(dt,player.eye,player)
      fx.step(dt,arena)
      arena.score.tick(dt)
      for(const {a,entry} of tracked)if(a.dead&&entry.deathTime===undefined)entry.deathTime=round(arena.time)
    }
    result.end={time:round(arena.time),...scores(arena.score),lostFloors:arena.score.counts.floors,
      registeredOnLostFloors:lost.length,noTripAndNotAway:lost.filter(a=>!a.away&&!a.trip).length,
      stillRegisteredInOriginalAddresses:c.occupants.count,
      activeIndoorSurvivors:c.people.filter(a=>a.indoor&&!a.dead).length}
    return result
  }finally{arena.dispose();Math.random=original}
}

// Single seeded tower following test/crowd-realism.test.js. Remove street
// walkers to isolate one departure or one group. No other hazards.
function fixture(){
  const b=makeTower(28,28,5,5,14,0,seeded(916),6)
  const arena={city:{towers:[b],props:[]},cars:[],ruins:[],score:new Score(),
    physics:{ray:()=>null},response:{units:[],hidden:true},fx:{fires:[]}}
  const c=arena.crowd=new Crowd(arena)
  while(c.people.length)c.remove(c.people.length-1)
  c.refreshBins()
  return {c,b,arena,score:arena.score,block:c.occupants.walls.get(b)}
}
function doors(blockedCount){
  const {c,b,arena,score}=fixture()
  const eye=vec(28,5,47)
  const job=c.schedule(b,eye,.28,{place:'x',side:1})
  const normal=planExit(c,job)
  let blocked=0
  arena.physics.ray=(p,d,dist,ignore)=>{
    if(ignore!==b||blocked>=blockedCount)return null
    blocked++
    return {obj:{kind:'rubble'}}
  }
  let release
  while(c.time<job.at){
    c.step(dt,eye)
    if(!c.queue.length){
      const actor=c.people[0]
      release={time:round(c.time),actor:!!actor,sameStyle:actor?.style===job.style,
        spawnedAt:actor?xyz(actor.p):null,away:job.resident.away,hasTrip:!!job.resident.trip}
    }
  }
  arena.physics.ray=()=>null
  const clearAgain=!!planExit(c,job)
  for(let i=0;i<600;i++)c.step(dt,eye)
  return {temporaryBlocks:blocked,scheduled:round(job.at),leftWindow:round(job.leftAt),
    plannedDoor:xyz(normal.p),release,clearAgain,
    tenSecondsLater:{queue:c.queue.length,active:c.people.length,away:job.resident.away,
      hasTrip:!!job.resident.trip,...scores(score)}}
}
function fall(far){
  const {c,b,score,block}=fixture()
  const f=7
  const room=block.levels[f].find(bay=>bay.side===0&&bay.tile.i===2&&bay.people.length)
  breakTile(b.rows[f],room.tile)
  c.uncover(b,[room.tile])
  const people=c.people.slice()
  const first=people.reduce((a,b)=>a.transient<b.transient?a:b)
  const near=vec(28,28,47)
  while(c.time<first.transient-.4)c.step(dt,near)
  // As in the production regression fixture, remove all remaining storeys
  // at once to isolate the transfer to free fall without a physical impact.
  b.rows.length=0
  b.top=b.base
  b.crown=[]
  const eye=far?vec(28,28,127):near
  const result={removedAt:round(c.time),camera:xyz(eye),active:people.length,
    first:{id:first.id,initial:xyz(first.p),expires:round(first.transient)}}
  for(let i=0;i<210;i++){
    c.step(dt,eye)
    if(!result.first.resolved&&(!c.people.includes(first)||first.dead)){
      result.first.resolved={time:round(c.time),active:c.people.includes(first),dead:first.dead,
        airborne:first.airborne,height:round(first.p.y),verticalVelocity:round(first.v.y)}
    }
  }
  result.end={time:round(c.time),removed:c.people.length<people.length?people.length-c.people.length:0,
    unresolvedAirborne:people.filter(a=>!c.people.includes(a)&&a.airborne&&!a.dead).length,...scores(score)}
  return result
}
const data={version:'0.7.4',replay:await replay(),singleTower:{
  doors:{clear:doors(0),oneBlocked:doors(1),allBlockedForOneTick:doors(4)},
  supportLoss:{near:fall(false),far:fall(true)}}}
console.log(JSON.stringify(data,null,2))
