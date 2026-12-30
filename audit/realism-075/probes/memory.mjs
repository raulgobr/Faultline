// Run with node --expose-gc. A single simulation without a renderer checks
// which objects remain reachable while a cleanup hook owns a disposed arena.
// Compare the retained samples, since RSS includes reserved runtime memory
// and weak reference collection can vary across JavaScript engines.
import {Arena} from '../../../src/game/arena.js'
import {Player} from '../../../src/game/player.js'
import {Physics,stepSize} from '../../../src/game/physics.js'
import {Effects} from '../../../src/game/effects.js'
import {Crowd} from '../../../src/game/crowd.js'
import {Response} from '../../../src/game/response.js'
import {streetAccess} from '../../../src/game/dispatch.js'
import {vec,FORWARD,seeded} from '../../../src/game/common.js'
import {setImmediate as tick} from 'node:timers/promises'

if(!globalThis.gc)throw Error('Use node --expose-gc for the disposal probe.')
await Physics.ready()
Math.random=seeded(10)
const mib=bytes=>Math.round(bytes*10/1048576)/10
const report={steps:101,preDispose:{},samples:[]}

function cycle(){
  const player=new Player(),fx=new Effects(),a=new Arena('free',(kind,p,size,dir,obj)=>{
    fx.emit(kind,p,size,player.eye,dir,obj)
    a.crowd?.event(kind,p,size)
    a.response?.event(kind,p,size)
  })
  try{
    a.fx=fx
    const c=a.crowd=new Crowd(a),r=a.response=new Response(a,player)
    const cars=a.cars.filter(v=>v.occupied&&v.kind==='car'&&Math.abs(v.p.x)<170&&Math.abs(v.p.z)<170).slice(0,6)
    for(const car of cars){
      a.activate(car)
      car.body.setLinvel(vec(),true)
      car.body.setAngvel(vec(),true)
    }
    r.level=2
    r.deploy('patrol',player.eye)
    fx.ignite(c.people[0].p.clone(),2.4)
    for(let i=0;i<report.steps;i++){
      a.step(stepSize,{origin:player.eye,dir:FORWARD})
      c.step(stepSize,player.eye,player)
      fx.step(stepSize,a)
    }
    streetAccess(a,player.eye)
    const escaped=cars.find(x=>x.driver?.state==='escaped')
    const refs={}
    const tracked={arena:a,city:a.city,tower:a.city.towers[0],bridge:a.city.bridges[0],
      carA:a.cars[7],carB:a.cars[500],driver:escaped?.driver,fx,fire:fx.fires[0],crowd:c,
      walker:c.people[0],response:r,unit:r.units[0],physics:a.physics,score:a.score}
    for(const [key,obj] of Object.entries(tracked))if(obj)refs[key]=new WeakRef(obj)
    report.preDispose={heapMiB:mib(process.memoryUsage().heapUsed),
      escaped:cars.filter(v=>v.driver?.state==='escaped').length,units:r.units.length,
      heatSight:c.people.filter(w=>w.heatSight).length}
    return {refs,a,score:a.score}
  }finally{a.dispose()}
}

const run=cycle()
report.tracked=Object.keys(run.refs)
for(const retained of ['disposed arena and score','score only','none']){
  if(retained==='score only')run.a=null
  if(retained==='none')run.score=null
  // WeakRef targets stay live through the turn in which they are read.
  for(let i=0;i<4;i++){await tick();globalThis.gc()}
  const alive=report.tracked.filter(key=>!!run.refs[key].deref())
  report.samples.push({retained,heapMiB:mib(process.memoryUsage().heapUsed),rssMiB:mib(process.memoryUsage.rss()),alive})
}
console.log(JSON.stringify(report,null,2))
