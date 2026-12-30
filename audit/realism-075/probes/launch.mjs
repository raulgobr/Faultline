// Fixed full-city replay. Track energy changes in the solver, never override a contact.
import {Arena} from '../../../src/game/arena.js'
import {Physics,stepSize as dt} from '../../../src/game/physics.js'
import {Crowd} from '../../../src/game/crowd.js'
import {Response} from '../../../src/game/response.js'
import {Effects} from '../../../src/game/effects.js'
import {Player} from '../../../src/game/player.js'
import {vec,seeded} from '../../../src/game/common.js'
await Physics.ready()
Math.random=seeded(10987)
const player=new Player(),fx=new Effects(),round=v=>+v.toFixed(3)
let n=0
const quiet=process.argv.includes('--quiet'),times=[],carPath=[]
const changes=[],transitions=[],blasts=[],track=new Map()
const a=new Arena('free',(kind,p,size,dir,obj)=>{
  if(kind==='blast')blasts.push({n,xyz:p.toArray().map(round),size})
  fx.emit(kind,p,size,player.eye,dir,obj)
  a.crowd?.event(kind,p,size,dir,obj)
  a.response?.event(kind,p,size)
})
a.fx=fx
a.crowd=new Crowd(a)
a.response=new Response(a,player)
a.detail=2
const b=a.bridges.find(o=>o.k===0)
const fleet=a.cars.slice(), originIds=new Map(fleet.map((o,i)=>[o,i]))
const physics=a.physics,sim=physics.step.bind(physics)
const classify=o=>o?.role||o?.kind||'unlabeled'
const speed=v=>Math.hypot(v.x,v.y,v.z)
const data=v=>[v.x,v.y,v.z].map(round)
physics.step=function(){
  const moving=[...b.drops,...a.active].filter(o=>(o.vehicle||o.kind==='bridge')&&o.body&&!o.body.isSleeping())
  const before=moving.map(o=>o.body.linvel())
  for(const [i,o] of moving.entries())if(o.vehicle&&!track.has(o)&&o.bridge&&o.p.z<-234){
    const panels=b.deck.filter(u=>Math.abs(u.p.z-o.p.z)<5.5).map(u=>[u.index,!!u.failure,u.standing,round(u.sag),round(u.rate)])
    transitions.push({id:originIds.get(o),n,position:data(o.p),speed:data(before[i]),panels})
  }
  const contacts=sim()
  for(const [i,o] of moving.entries()){
    if(!track.has(o))track.set(o,{type:classify(o),id:o.kind==='bridge'?b.units.indexOf(o):originIds.get(o),mass:round(o.mass),first:n,firstPos:data(o.p),samples:[]})
    const t=track.get(o),v=o.body.linvel(),v0=before[i],p=o.body.translation()
    const delta=vec().copy(v).sub(v0)
    const impact=contacts.filter(c=>c[0]===o||c[1]===o).map(c=>classify(c[c[0]===o?1:0]))
    if(o.vehicle&&delta.y>1.8&&o.p.z<-234&&changes.length<50){
      changes.push({id:t.id,n,before:data(v0),after:data(v),impact,panels:b.deck.filter(u=>Math.abs(u.p.z-o.p.z)<5.5).map(u=>[u.index,!!u.failure,u.standing,round(u.sag),round(u.rate),u.body?data(u.body.linvel()):null])})
    }
    t.samples.push({n,p:data(p),before:data(v0),after:data(v),speed:round(speed(v)),change:round(speed(delta)),impact})
  }
  return contacts
}
try{
 for(n=-15;n<=480;n++){
   if(n===1){
     player.eye.set(100,21,-344)
     player.dir.copy(vec(64,12,-292).sub(player.eye).normalize())
   }
   const start=performance.now()
   a.step(dt,{origin:player.eye,dir:player.dir,weapon:0,fire:!quiet&&n>=1&&n<=74})
   a.crowd.step(dt,player.eye,player)
   fx.step(dt,a)
   a.score.tick(dt)
   if(n>0)times.push(performance.now()-start)
   if(n>0&&(n%15===0||n>=197&&n<=202||n===372)){
     const car=fleet[805]
     carPath.push([n,...data(car.p),car.active?1:0])
   }
 }
 const max=(rows,f)=>rows.reduce((best,row)=>f(row)>f(best)?row:best)
 const results=Array.from(track.values(),({samples,...meta})=>{
   const launch=max(samples,s=>s.change),peak=max(samples,s=>s.p[1]),fastest=max(samples,s=>s.speed)
   const prior=samples.filter(s=>s.n<=peak.n)
   const low=max(prior,s=>-s.p[1])
   return {...meta,rise:round(peak.p[1]-low.p[1]),low:low.n,peak,fastest,launch}
 }).sort((a,b)=>b.rise-a.rise)
 times.sort((a,b)=>a-b)
 const cost={frames:times.length,p50:round(times[239]),p95:round(times[455]),p99:round(times[475]),worst:round(times[479]),overBudget:times.filter(t=>t>1000/60).length,peakRssKiB:process.resourceUsage().maxRSS}
 const score=a.score
 console.log(JSON.stringify({quiet,cost,carPath,bridge:score.counts.bridge,traffic:score.counts.traffic,points:score.total,civilians:score.fatalities.civilian,
  blasts,transitions,changes,target:results.find(r=>r.id===805),tracked:results.length,topRises:results.slice(0,7),strongestSpeedChange:results.length?max(results,r=>r.launch.change):null},null,2))
}finally{a.dispose()}
