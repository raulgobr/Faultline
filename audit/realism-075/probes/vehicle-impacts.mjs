// Positive controls for the deck handoff. One production Northbank crossing,
// one guided stock sedan, no city, walkers, emergency units or visual effects.
// All external inputs after setup are normal weapon commands to Arena.step.
import assert from 'node:assert/strict'
import {Arena} from '../../../src/game/arena.js'
import {Physics,stepSize} from '../../../src/game/physics.js'
import {Score} from '../../../src/game/score.js'
import {Craters} from '../../../src/game/craters.js'
import {TrafficGrid,traffic} from '../../../src/game/traffic.js'
import {createBridge} from '../../../src/game/bridge-model.js'
import {roads} from '../../../src/game/harbor.js'
import {TOOLS,UP,seeded,vec} from '../../../src/game/common.js'

await Physics.ready()
const r=n=>+n.toFixed(3)
const xyz=p=>[p.x,p.y,p.z].map(r)
const speed=car=>car.body?vec().copy(car.body.linvel()):vec(0,0,-car.velocity).applyQuaternion(car.q)
const label=obj=>obj.role||obj.kind
const idle={origin:vec(61,5,-290),dir:vec(0,-1)}
function run(name){
  const b=createBridge(0,roads[0])
  const car=traffic().find(c=>c.kind==='car'&&c.occupied)
  const deckTrial=name==='sinking'||name==='intact'
  const panel=deckTrial?b.deck[12]:b.pylons[0].deck
  const beam=b.pylons[0].braces[0]
  car.p.set(57.82,.965,panel.p.z+.35)
  car.q.identity()
  Object.assign(car,{peers:[car],bridge:b,span:true,axis:0,sign:-1,street:5,outside:false,
    speed:1,velocity:.57})
  const events=[],shots=[],contacts=[]
  let tick=0
  const a=Object.assign(Object.create(Arena.prototype),{
    physics:new Physics(),score:new Score(),city:{expanded:true,towers:[],props:[],fixed:[]},bridges:[b],
    lamps:[],cars:[car],trafficGrid:new TrafficGrid(o=>a.activate(o)),objects:[car],active:new Set(),rubble:new Set(),
    changed:new Set(),ruins:[],ruinOwners:new Set(),settling:new Set(),falling:[],revision:0,ruinRevision:0,
    projectiles:[],salvos:0,strikes:[],wells:[],meteors:[],cooldowns:TOOLS.map(()=>0),
    cutDelay:0,heat:0,overheat:0,held:null,random:seeded(71),time:0,
    emit(kind,p,size){
      if(['blast','crumple','fire'].includes(kind))events.push({tick,kind,position:xyz(p),size:r(size)})
    }
  })
  a.craters=new Craters(a)
  const initial={panel:panel.index,position:xyz(car.p),mass:0,velocity:xyz(speed(car))}
  const stats={initial,shots,events,contacts,rebounds:[]}
  const shot=(target,origin,dir,weapon=1)=>{
    const hit=a.physics.ray(origin,dir,13,null,true)
    assert.ok(hit?.obj===target,`${name} tick ${tick} expected ${label(target)}, found ${label(hit?.obj||{})}`)
    shots.push({tick,weapon:weapon===0?'Impulse':'Cutter',target:label(target),panel:target.deck?.index,
      origin:xyz(origin),direction:xyz(dir)})
    return {origin,dir,weapon,fire:true}
  }
  function input(){
    if(name==='blast'&&tick===1)return shot(car,vec(52,.67,car.p.z),vec(1),0)
    if(name==='beam'&&(tick===1||tick===7))return shot(beam,vec(57.82,3,beam.p.z),UP)
    if(name==='sinking'&&tick<=31&&(tick-1)%6===0){
      const i=(tick-1)/6,u=b.deck[[12,13,11][Math.floor(i/2)]].stays[i%2]
      const dir=vec(u.sign)
      return shot(u,u.p.clone().addScaledVector(dir,-2),dir)
    }
    return idle
  }
  const solve=a.physics.step.bind(a.physics)
  // Rapier's events describe new contacts only. A later rebound can
  // happen on a loaded axle which has been in contact for several ticks.
  function touching(){
    const narrow=a.physics.scene.narrowPhase,points=new Map()
    for(const c of car.colliders){
      const adjacent=[]
      narrow.contactPairsWith(c.handle,id=>adjacent.push(id))
      for(const id of adjacent)narrow.contactPair(c.handle,id,(m,flipped)=>{
        const other=a.physics.targets.get(id)
        if(!other||!m.numSolverContacts()||points.has(other))return
        const n=vec().copy(m.normal()).multiplyScalar(flipped?1:-1)
        const point=vec().copy(m.solverContactPoint(0))
        points.set(other,{surface:label(other),pointVelocity:xyz(a.pointSpeed(other,point)),normalTowardCar:xyz(n)})
      })
    }
    return [...points.values()]
  }
  let before,after,pre,peak=car.p.y,maxUp=0,largestChange=-Infinity
  a.physics.step=()=>{
    before=speed(car)
    const prior=car.active?touching():[]
    const pairs=solve()
    after=speed(car)
    const jump=after.y-before.y
    if(car.active&&(jump>largestChange||jump>1.8)){
      const change={tick,delta:r(jump),before:xyz(before),after:xyz(after),prior,current:touching()}
      if(jump>1.8)stats.rebounds.push(change)
      if(jump>largestChange){
        largestChange=jump
        stats.maxSolverDeltaY=change
      }
    }
    return pairs
  }
  const resolve=a.resolve.bind(a)
  a.resolve=(lhs,rhs,hit)=>{
    const other=lhs===car?rhs:rhs===car?lhs:null
    if(!other)return resolve(lhs,rhs,hit)
    const normal=hit.normal.clone().multiplyScalar(lhs===car?1:-1)
    const incoming=a.pointSpeed(other,hit.point),v0=a.pointSpeed(car,hit.point)
    const closing=incoming.clone().sub(v0).dot(normal)
    const active=!!car.active
    resolve(lhs,rhs,hit)
    if(contacts.length<10&&(!contacts.some(c=>c.other===label(other))||closing>1.5)){
      contacts.push({tick,other:label(other),mass:r(other.mass),position:xyz(hit.point),
        contactPointVelocity:xyz(incoming),normalTowardCar:xyz(normal),closing:r(closing),
        guidedBefore:!active,carAfterResolve:xyz(speed(car)),damage:r(car.damage)})
    }
  }
  try{
    a.setupColliders()
    initial.mass=car.mass
    for(tick=1;tick<=180&&car.body;tick++){
      pre=tick===1?vec(...initial.velocity):speed(car)
      const guided=!car.active
      a.step(stepSize,input())
      const v=car.body?speed(car):after
      if(guided&&car.active){
        stats.handoff={tick,beforeInput:xyz(pre),beforeSolver:xyz(before),afterSolver:xyz(after),
          afterContacts:xyz(v),position:xyz(car.p),damage:r(car.damage)}
      }
      if(panel.failure&&!stats.failure)stats.failure={tick,sag:r(panel.sag),rate:r(panel.rate)}
      if(!panel.standing&&!stats.panelReleased)stats.panelReleased=tick
      if(!beam.standing&&!stats.braceReleased)stats.braceReleased=tick
      if(car.wrecked&&!stats.wrecked)stats.wrecked=tick
      if(car.submerged&&!stats.submerged)stats.submerged=tick
      peak=Math.max(peak,car.p.y)
      maxUp=Math.max(maxUp,v.y)
    }
    return {...stats,ticks:tick-1,peakY:r(peak),rise:r(peak-initial.position[1]),maxUpwardSpeed:r(maxUp),
      endPosition:xyz(car.p),damage:r(car.damage),vehicleLosses:a.score.vehicles}
  }finally{a.dispose()}
}
const result={version:'0.7.5',simulationHz:1/stepSize,seed:71,
  scope:'One stock sedan moving north at 0.57 m/s. One Northbank bridge. Ordinary weapon inputs. No rendering, replacement forces, crowd or dispatch. Positions in metres, velocities in m/s, mass in tonnes. The brace hits a guided car, so the first momentum transfer occurs during contact resolution after the solver. Rebounds list solver changes above 1.8 m/s upward. Prior and current are the touching surfaces and one sampled point velocity per surface. An upward change can leave a falling car still descending.',
  intact:run('intact'),sinking:run('sinking'),blast:run('blast'),beam:run('beam')}
const {intact,sinking,blast,beam}=result
assert.ok(!intact.handoff&&intact.rise<.005&&intact.damage===0)
assert.ok(sinking.handoff.tick===sinking.failure.tick&&sinking.handoff.beforeSolver[1]<-.1)
assert.ok(sinking.handoff.afterSolver[1]<sinking.handoff.beforeSolver[1])
assert.ok(sinking.rise<.05&&!sinking.rebounds.length&&sinking.panelReleased<sinking.submerged)
assert.ok(blast.events[0].kind==='blast'&&blast.events[0].tick===blast.handoff.tick)
assert.ok(blast.handoff.beforeSolver[0]>10&&blast.handoff.beforeSolver[1]>10&&blast.rise>2)
assert.ok(blast.contacts.some(c=>c.other==='pier'&&c.closing>10)&&blast.wrecked&&blast.vehicleLosses===1)
assert.ok(beam.contacts[0].other==='brace'&&beam.contacts[0].closing>7&&beam.handoff.afterContacts[1]<-6)
assert.ok(beam.handoff.damage>.2&&!beam.events.some(e=>e.kind==='blast')&&beam.rise<1)
console.log(JSON.stringify(result,null,2))
