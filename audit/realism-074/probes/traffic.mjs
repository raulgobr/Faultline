// Run from the project root using the shared simulation lock and resource guard.
import {Arena} from '../../../src/game/arena.js'
import {Physics,stepSize as dt} from '../../../src/game/physics.js'
import {Score} from '../../../src/game/score.js'
import {Crowd} from '../../../src/game/crowd.js'
import {Craters} from '../../../src/game/craters.js'
import {traffic,TrafficGrid,drive} from '../../../src/game/traffic.js'
import {vec,rot,seeded} from '../../../src/game/common.js'

await Physics.ready()
const down=vec(0,-1),round=n=>+n.toFixed(3)
const names={0:'north',1:'west',3:'east'}
const result={version:'0.7.4',stepsPerSecond:1/dt}
function play(a,eye,fire=false,weapon=0){
  a.step(dt,{origin:eye,dir:down,weapon,fire})
  a.crowd.step(dt,eye)
}
// Re-run the same east loop with the same seed, excluding traffic incidents
// and debris. Freeze the intact or cut surface for the driver model.
function laneFixture(city,b,cutX){
  const grid=new TrafficGrid(),guide={setNextKinematicTranslation(){},setNextKinematicRotation(){}}
  const cars=traffic(city).filter(c=>c.quay&&c.bridge===b)
  for(const c of cars)c.body=guide
  const stats={seconds:18,passedInner:0,passedOuter:0,released:0,outerPathContinuous:true}
  for(let x=280;x<=420;x+=.5)for(const edge of [-1,0,1]){
    if(b.surfaceAt(vec(x,0,b.origin.z+4.88+edge))===null)stats.outerPathContinuous=false
  }
  for(let i=0;i<18/dt;i++){
    grid.update([],null,[],[],cars)
    for(const c of cars){
      if(c.active)continue
      const previous=c.p.x
      if(drive(c,dt,i*dt,grid.streets[c.street],grid)){c.active=true;stats.released++}
      if(previous<cutX&&c.p.x>=cutX)stats[c.quayLane<2?'passedInner':'passedOuter']++
    }
  }
  stats.stoppedOuter=cars.filter(c=>!c.active&&c.sign===1&&c.quayLane>4&&c.velocity<.1&&c.p.x<cutX).length
  stats.stoppedInner=cars.filter(c=>!c.active&&c.sign===1&&c.quayLane<2&&c.velocity<.1&&c.p.x<cutX).length
  return stats
}
function bridges(){
  const hits=[]
  const a=new Arena('free',(event,p,r)=>{if(event==='blast'&&hits.length<12)hits.push({p:p.toArray().map(round),r})})
  try{
    const crowd=a.crowd=new Crowd(a)
    const b=a.bridges.find(b=>b.k===0),east=a.bridges.find(b=>b.k===3)
    const fleet=a.cars.slice(),route=new Map()
    for(const c of fleet){
      if(c.quay)route.set(c,names[c.bridge.k])
      else if(c.span)route.set(c,'north')
    }
    // Choose an empty inside lane patch that a driver has space to stop for.
    const options=[]
    const eastFleet=fleet.filter(c=>route.get(c)==='east')
    for(const panel of east.deck.slice(9,21))for(const j of [4,5]){
      const cell=panel.cells[j],x=cell.p.x
      const lane=eastFleet.filter(c=>c.sign===1&&c.quayLane<2)
      if(lane.some(c=>Math.abs(c.p.x-x)<6))continue
      const gap=Math.min(...lane.filter(c=>c.p.x<x).map(c=>x-c.p.x-cell.s.z/2-c.s.z/2))
      options.push({panel,cell,gap})
    }
    const {panel,cell,gap}=options.sort((a,b)=>b.gap-a.gap)[0]
    const cut=cell.p.clone().setY(6),eye=b.deck[14].p.clone().setY(8)
    const before={cars:fleet.length,occupied:fleet.filter(c=>c.occupied).length,civilians:crowd.people.length,
      northboundAndSouthbound:[...route.values()].filter(r=>r==='north').length}
    const cutRay=a.physics.ray(cut,down,9)
    const eastCut={panel:panel.index,cell:panel.cells.indexOf(cell),initialApproachGap:round(gap),origin:cut.toArray().map(round),hit:cutRay.obj.role??cutRay.obj.kind}
    const intact=laneFixture(a.city,east,cut.x)
    if(cutRay.obj===panel)a.cut(cutRay,down)
    const punctured=laneFixture(a.city,east,cut.x)
    const snapshots=[],seen=new Set(),activations=[]
    const passed={westInner:0,westOuter:0,eastInner:0,eastOuter:0}
    for(let i=0;i<420;i++){
      const saved=[]
      for(const [c,r] of route)if(c.quay&&!c.active){
        const ahead=r==='east'?1:-1
        if(c.sign===ahead&&ahead*c.p.x<cut.x)saved.push([c,r,ahead])
      }
      play(a,eye,i===0)
      for(const [c,r,ahead] of saved)if(ahead*c.p.x>=cut.x)passed[r+(c.quayLane<2?'Inner':'Outer')]++
      for(const [c,r] of route)if(c.active&&!seen.has(c)){
        seen.add(c)
        activations.push({id:c.serial,route:r,time:round(a.time),kind:c.kind})
      }
      if([59,179,419].includes(i)){
        const snapshot={seconds:round(a.time)}
        for(const name of Object.values(names)){
          const used=[...route.keys()].filter(c=>route.get(c)===name)
          const still=used.filter(c=>!c.active&&c.body&&c.velocity<.1)
          snapshot[name]={originalFleet:used.length,lost:used.filter(c=>c.wrecked).length,submerged:used.filter(c=>c.submerged).length,
            underPhysics:used.filter(c=>c.active&&c.body).length,stopped:still.length,
            movingNormally:used.filter(c=>!c.active&&c.body&&c.velocity>1).length}
        }
        snapshots.push(snapshot)
      }
    }
    const lost=fleet.filter(c=>c.wrecked)
    return {scene:'Full starting Arena and Crowd at 60 Hz. No response dispatch, sound or rendering. One Impulse on Northbank and one independent East Harbor cutter fixture, West Harbor untouched.',before,
      impulseOrigin:eye.toArray().map(round),eastCut,driverOnlyEast:{intact,punctured},hits,snapshots,activations,
      passed,stoppedEast:eastFleet.filter(c=>c.body&&!c.active&&c.velocity<.1).map(c=>({id:c.serial,x:round(c.p.x),z:round(c.p.z),velocity:round(c.velocity),lane:c.quayLane,sign:c.sign})),
      openLaneMasks:east.deck.filter(u=>u.passMask!==15).map(u=>[u.index,u.passMask]),
      lost:lost.map(c=>({id:c.serial,kind:c.kind,occupied:c.occupied,faceInCabin:!!c.cabin?.some(p=>p.shape==='face'),submerged:!!c.submerged,bodyRemoved:!c.body})),
      counters:{bridges:a.score.counts.bridge,cars:a.score.counts.traffic,tankers:a.score.counts.tanker,vehicles:a.score.vehicles,
        fatalities:a.score.fatalities,evacuated:a.score.evacuated}}
  }finally{a.dispose()}
}

// Reduced road fixture, with the same Arena.step and Crowd.step as gameplay.
// Use identical stock sedan hulls. Only initial placement and movement state differ.
function roads(){
  const stock=traffic(),cars=stock.filter(c=>c.kind==='car'&&c.speed).slice(0,6)
  cars.push(stock.find(c=>c.kind==='car'&&!c.speed))
  const a=Object.assign(Object.create(Arena.prototype),{
    physics:new Physics(),city:{props:[],towers:[]},cars,objects:cars.slice(),score:new Score(),emit(){},time:0,random:seeded(71),
    trafficGrid:new TrafficGrid(car=>a.activate(car)),active:new Set(),rubble:new Set(),changed:new Set(),ruinOwners:new Set(),settling:new Set(),
    strikes:[],projectiles:[],wells:[],meteors:[],bridges:[],lamps:[],ruins:[],falling:[],cooldowns:Array(8).fill(0),heat:0,cutDelay:0
  })
  try{
    a.craters=new Craters(a)
    a.crowd=new Crowd(a)
    a.crowd.people.length=0
    a.crowd.hitBins.clear()
    a.crowd.bins.clear()
    const eye=vec(0,8,2)
    function place(car,x,z,speed=10){
      car.p.set(x,car.s.y*.5+.035,z)
      car.q=rot(0,Math.PI)
      car.axis=0; car.sign=1; car.street=4+Math.round(x/56)
      car.velocity=car.speed=speed
      a.physics.attach(car,true)
    }
    const tests=[
      {label:'guided',initialSpeed:10,clearance:.45,recovery:1.2},
      {label:'released',initialSpeed:10,clearance:.45,recovery:1.2},
      {label:'guidedWithRoom',initialSpeed:10,clearance:17,recovery:1.2},
      {label:'guidedUpright',initialSpeed:10,clearance:.45,recovery:0}
    ]
    const people=[]
    for(const [i,t] of tests.entries()){
      const c=cars[i],x=-1.82+[0,1,-1,2][i]*56
      place(c,x,0,t.initialSpeed)
      if(t.label==='released')a.activate(c)
      const person=a.crowd.add(vec(x,.02,c.s.z*.5+t.clearance))
      person.recover=t.recovery
      person.style.size=1
      people.push(person)
      Object.assign(t,{minBumperGap:100,aliveTorsoOverlapSteps:0,firstOverlapSpeed:null,deepest:null})
    }
    const rear=cars[4],front=cars[5],parked=cars[6]
    place(rear,-113.82,0,13)
    place(front,-113.82,4.72,0)
    front.speed=10
    place(parked,-169.82,14,0)
    const hole=a.craters.hit(parked.p.clone().setY(0),17)
    let transmitted=0,releaseTime=null
    for(let i=0;i<150;i++){
      play(a,eye)
      if(rear.active&&front.active){
        releaseTime??=round(a.time)
        transmitted=Math.max(transmitted,front.body.linvel().z)
      }
      for(const [k,t] of tests.entries()){
        const c=cars[k],p=people[k]
        const side=Math.abs(p.p.x-c.p.x),along=p.p.z-c.p.z
        const gap=along-c.s.z*.5
        if(side<=1&&along>0)t.minBumperGap=Math.min(t.minBumperGap,round(gap))
        // Check an actual hull, not the broad visual bounding box.
        const torso=vec(p.p.x,p.p.y+.925,p.p.z).sub(c.p).applyQuaternion(c.q.clone().invert())
        const depth=Math.max(...c.hulls.map(h=>Math.min(...['x','y','z'].map(axis=>h.s[axis]/2-Math.abs(torso[axis]-h.p[axis])))))
        if(depth>0&&!p.dead){
          t.aliveTorsoOverlapSteps++
          t.firstOverlapSpeed??=round(c.velocity)
          if(!t.deepest||t.deepest.insideHullM<depth)t.deepest={seconds:round(a.time),insideHullM:round(depth),distanceFromCenterAlongM:round(along),lateralM:round(side)}
        }
        if(p.dead)t.deathTime??=round(a.time)
        if(t.minimumSpeed==null||t.minimumSpeed>c.velocity)t.minimumSpeed=round(c.velocity)
        if(c.velocity<=.02&&t.stopTime==null){t.stopTime=round(a.time);t.gapAtStop=round(gap)}
        if(i===149)Object.assign(t,{dead:p.dead,carTravel:round(c.p.z),finalSpeed:round(c.velocity)})
      }
    }
    return {scene:'Isolated lanes. Seven cars and four adult-sized civilian capsules. Two and a half seconds at 60 Hz. Initial 1.2 s recovery models a landing, upright control starts without recovery. No surrounding street traffic, dispatch or buildings.',tests,
      rearEnd:{initialGap:.16,initialSpeed:13,releaseTime,peakLeadSpeed:round(transmitted),rearDamage:round(rear.damage),leadDamage:round(front.damage)},
      parkedCrater:{radius:round(hole.radius),depth:round(hole.depth),dynamic:!!parked.active,centerY:round(parked.p.y),occupied:parked.occupied},
      counters:{fatalities:a.score.fatalities,vehicles:a.score.vehicles}}
  }finally{a.dispose()}
}
result.road=roads()
result.bridge=bridges()
console.log(JSON.stringify(result,null,2))
