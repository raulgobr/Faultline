// Supplement the original two-Impulse replay with 0.7.5 resident accounting.
// Run under the audit lock and watchdog. Output contains totals only.
import {Arena} from '../../../src/game/arena.js'
import {Physics,stepSize} from '../../../src/game/physics.js'
import {Player} from '../../../src/game/player.js'
import {Crowd} from '../../../src/game/crowd.js'
import {Response} from '../../../src/game/response.js'
import {Effects} from '../../../src/game/effects.js'
import {seeded} from '../../../src/game/common.js'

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
  const timeline=[]
  const capture=step=>{
    const totals={},lost={},partial={}
    const actors=new Set(c.people.map(person=>person.resident).filter(Boolean))
    let count=0,orphaned=0
    for(const entry of c.occupants.addresses){
      for(const [f,bays] of entry.levels.entries())for(const bay of bays)for(const person of bay.people){
        count++
        const state=person.status
        totals[state]=(totals[state]??0)+1
        const b=entry.b,full=f>=b.rows.length
        if(full||f>0&&!b.rows[f-1].tiles[bay.tile.i*b.nz+bay.tile.j].alive){
          const group=full?lost:partial
          group[state]=(group[state]??0)+1
          if(!person.away||state==='room'||state==='active'&&!actors.has(person)||
            (state==='transit'||state==='waiting')&&!person.trip)orphaned++
        }
      }
    }
    const displaced=a.score.displaced??0
    if(count!==c.occupants.count||orphaned||displaced!==(lost.displaced??0)+(partial.displaced??0))
      throw new Error('Resident accounting mismatch')
    timeline.push({step,count,floorsLost:a.score.counts.floors,totals,lost,partial,
      orphaned,displaced,evacuated:a.score.evacuated,civilianDeaths:a.score.fatalities.civilian})
  }
  capture(0)
  for(let i=1;i<=240;i++){
    a.step(stepSize,{origin:p.eye,dir:p.dir,weapon:0,fire:i<=36})
    c.step(stepSize,p.eye,p)
    fx.step(stepSize,a)
    a.score.tick(stepSize)
    if(i===30||i===90||i===240)capture(i)
  }
  console.log(JSON.stringify({version:'0.7.5',timeline},null,2))
}finally{
  a.dispose()
  Math.random=original
}
