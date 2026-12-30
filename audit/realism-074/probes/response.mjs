// Dispatch-only fixtures use the production response, crowd, crew and scoring
// paths. Empty streets, clear sight rays, no ambient traffic or Rapier world.
// Bridge hits use actual deck damage and lane closure, skipping debris.
import {Arena} from '../../../src/game/arena.js'
import {Crowd} from '../../../src/game/crowd.js'
import {Response} from '../../../src/game/response.js'
import {Score} from '../../../src/game/score.js'
import {UP,vec,seeded,TOOLS} from '../../../src/game/common.js'
import {createBridge} from '../../../src/game/bridge-model.js'
import {bridgeShot} from '../../../src/game/bridge-damage.js'
import {approach} from '../../../src/game/dispatch.js'
import {buildUnit} from '../../../src/game/fleet.js'
const dt=1/60,round=x=>Number(x.toFixed(3)),pos=p=>p.toArray().map(round)
function fixture(eye=vec(0,1.67,0)){
  const player={eye,yaw:0,velocity:vec(),arrival:0,vanished:false}
  const events=[],retired=[]
  const a=Object.assign(Object.create(Arena.prototype),{
    physics:{ray(){return null},attach(u){u.body={setNextKinematicTranslation(){},setNextKinematicRotation(){}}},
      mountBridge(){},remove(){}},
    city:{towers:[],props:[]},objects:[],cars:[],projectiles:[],wells:[],cooldowns:TOOLS.map(()=>0),
    score:new Score(),time:0,fx:{fires:[]},random:seeded(10),addRubble(){},cutDelay:0,
    emit(kind,p,size){if(['reacquire','alert','enemyShot'].includes(kind))events.push([kind,round(a.time)])
      a.response.event(kind,p,size)},
    remove(u){retired.push({order:u.order,t:round(a.time),age:round(u.age),position:pos(u.p),
      playerDistance:round(u.p.distanceTo(eye)),stopped:u.stopped})
      a.objects.splice(a.objects.indexOf(u),1);u.body=null}
  })
  const r=a.response=new Response(a,player),c=a.crowd=new Crowd(a)
  while(c.people.length)c.remove(c.people.length-1)
  c.refreshBins()
  function run(steps,watch=()=>{}){
    for(let i=0;i<steps;i++){
      a.time+=dt
      a.cutDelay=Math.max(0,a.cutDelay-dt)
      for(let j=0;j<a.cooldowns.length;j++)a.cooldowns[j]=Math.max(0,a.cooldowns[j]-dt)
      r.step(dt)
      c.step(dt,eye)
      a.fx.fires=a.fx.fires.filter(f=>(f.life-=dt)>0)
      watch()
    }
  }
  return {a,r,c,player,events,retired,run}
}
function patrol(crewLost){
  const {a,r,c,player,events,run}=fixture()
  function cutter(person){
    const dir=person.p.clone().add(UP).sub(player.eye).normalize()
    a.trigger(player.eye,dir,1,true,dt)
    a.trigger(player.eye,dir,1,false,dt)
  }
  cutter(c.add(vec(0,.02,3)))
  const report={civilian:a.score.fatalities.civilian,points:r.points,damageScore:a.score.total,advance:r.advance}
  run(24*60)
  const patrol=r.units[0],officers=[...c.armed]
  if(crewLost)for(const person of officers){cutter(person);run(8)}
  const lastIncident={officers:a.score.fatalities.officer,points:r.points,level:r.level,
    survivingOfficers:c.armed.size,completedDeployment:c.deployed.has(patrol)}
  player.vanished=true;r.event('vanish',player.eye);run(6)
  player.vanished=false;r.event('arrival',player.eye);player.arrival=1.5
  const reappeared=round(a.time)
  run(90)
  player.arrival=0
  run(14*60)
  return {report,firstDispatch:events.find(e=>e[0]==='alert')?.[1],initialOfficers:officers.length,lastIncident,
    reappeared,reacquired:events.find(e=>e[0]==='reacquire')?.[1]??null,
    shotsAfterReturn:events.filter(e=>e[0]==='enemyShot'&&e[1]>reappeared).length,
    at:round(a.time),survivingOfficers:c.armed.size,carsSent:r.serial,vehiclesRemaining:r.units.length,level:r.level}
}
function fire(distance,lost=false){
  const {a,r,c,run}=fixture(vec(90,2,95))
  const ignite=p=>{
    const f={life:12,r:2.1,p}
    a.fx.fires.push(f)
    r.event('fire',p,2.1)
    return f
  }
  const first=ignite(vec(0,1,0))
  run(9*60)
  const truck=r.units[0]
  const crew=c.people.filter(f=>f.role==='engine')
  // An isolated loss event uses the ordinary Crowd.kill casualty callback.
  if(lost)for(const f of crew)c.kill(f,UP,1)
  const second=ignite(vec(distance,1,0))
  const routeAvailable=approach(a,buildUnit('engine'),second.p,2,second)
  let minFirstCrew=Infinity,firstSpray=null,mostEngines=0
  const firstExtinguished=!a.fx.fires.includes(first)
  let secondExpiredAt=null
  run(12*60+2,()=>{
    if(secondExpiredAt===null&&!a.fx.fires.includes(second))secondExpiredAt=round(a.time)
    mostEngines=Math.max(mostEngines,r.units.length)
    for(const f of c.people)if(f.role==='engine'&&!f.dead){
      if(f.unit===truck)minFirstCrew=Math.min(minFirstCrew,f.p.distanceTo(second.p))
      if(f.fire===second&&f.jet&&firstSpray===null)firstSpray=round(a.time)
    }
  })
  return {separation:distance,firstTruck:pos(truck.p),firstExtinguished,firstFirefighters:crew.length,
    firefightersLost:a.score.fatalities.firefighter,secondCallAt:9,
    secondRouteAvailable:routeAvailable,nearestFirstCrew:Number.isFinite(minFirstCrew)?round(minFirstCrew):null,mostEngines,firstSprayAtSecondFire:firstSpray,
    secondFireNaturalLifetime:12,secondExpiredAt,observedLifetime:secondExpiredAt===null?null:round(secondExpiredAt-9)}
}
function bridge(z){
  const eye=vec(56,2,z)
  const {a,r,c,retired,run,events}=fixture(eye)
  const b=createBridge(0,56),d=b.deck[14]
  r.event('cutterPulse',eye,1)
  for(const cell of d.cells.filter((_,i)=>!(i%2))){
    const point=cell.at.clone().applyQuaternion(d.q).add(d.p).setY(.12)
    bridgeShot(a,{obj:d,p:point,normal:UP},'cut',vec(0,-1,0))
  }
  const report={closed:!b.roadOpen,bridgeCount:a.score.counts.bridge,points:round(r.points)}
  const dispatches=[]
  let serial=0
  run(36*60,()=>{
    if(serial!==r.serial){
      serial=r.serial
      const u=r.units.at(-1)
      if(u)dispatches.push({order:u.order,t:round(a.time),goal:[round(u.route.goal.x),round(u.route.goal.z)]})
    }
  })
  return {z,report,dispatches,retired,level:r.level,searching:r.searching,liveOfficers:c.armed.size,
    shots:events.filter(e=>e[0]==='enemyShot').length}
}
console.log(JSON.stringify({patrol:[patrol(false),patrol(true)],fires:[fire(39),fire(44),fire(0),fire(0,true)],bridge:[bridge(-244),bridge(-349)]},null,2))
