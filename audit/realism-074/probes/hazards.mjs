// Independent flat-ground fixtures. Use production rigid-body contacts, steps,
// event handlers, crowd movement, crater surface and scoring. No render loop.
import {Arena} from '../../../src/game/arena.js'
import {Crowd} from '../../../src/game/crowd.js'
import {Score} from '../../../src/game/score.js'
import {Physics,stepSize as dt} from '../../../src/game/physics.js'
import {Craters} from '../../../src/game/craters.js'
import {Effects} from '../../../src/game/effects.js'
import {TrafficGrid} from '../../../src/game/traffic.js'
import {deposit} from '../../../src/game/ruins.js'
import {vec,part,ID,MAT,FORWARD,EDGE,seeded} from '../../../src/game/common.js'

await Physics.ready()
Math.random=seeded(10) // Repeat the same particle effects and fire lifetimes.
const round=n=>+n.toFixed(4)
const eye=vec(0,5,7)
const input={origin:eye,dir:FORWARD}
const results={}
function run(test){
  // Replace only the procedural city setup with a flat, empty central island.
  const a=Object.assign(Object.create(Arena.prototype),{
    physics:new Physics(),score:new Score(),city:{towers:[],props:[]},trafficGrid:new TrafficGrid(),
    time:0,random:seeded(123),active:new Set(),rubble:new Set(),ruins:[],ruinOwners:new Set(),settling:new Set(),
    changed:new Set(),ruinRevision:0,revision:0,objects:[],lamps:[],cars:[],falling:[],bridges:[],strikes:[],
    projectiles:[],wells:[],meteors:[],cooldowns:[],cutDelay:0,heat:0,fx:new Effects()
  })
  try{
    a.craters=new Craters(a)
    a.physics.sync()
    const c=a.crowd=new Crowd(a)
    while(c.people.length)c.remove(c.people.length-1)
    c.refreshBins()
    a.emit=(kind,p,size,dir,obj)=>{
      a.fx.emit(kind,p,size,eye,dir,obj)
      c.event(kind,p,size)
    }
    const tick=()=>{a.step(dt,input);c.step(dt,eye);a.fx.step(dt,a)}
    return test(a,c,tick)
  }finally{a.dispose()}
}

function block(a,height=1.4,base=2){
  const piece={kind:'rubble',active:true,rubble:true,s:vec(1.5,height,1.5),
    p:vec(0,base+height/2,0),q:ID,parts:[part(0,0,0,1.5,height,1.5,0xa0a0a0,MAT.CONCRETE)]}
  a.addRubble(piece,vec(),false)
  return piece
}
// Measure a live pedestrian's torso inside the solver box in its local frame.
function inside(piece,w){
  const p=w.p.clone().add(vec(0,1,0)).sub(piece.p).applyQuaternion(piece.q.clone().invert())
  return Math.max(...['x','y','z'].map(k=>Math.abs(p[k])-piece.s[k]/2))<0
}
results.drops=[[1.4,2],[1.44,2],[1.4,4]].map(([height,base])=>run((a,c,tick)=>{
  const w=c.add(vec(0,.02,0)),safe=c.add(vec(2,.02,0))
  w.style.size=safe.style.size=1
  w.wait=safe.wait=4
  const b=block(a,height,base)
  let peak=0,liveInside=0,deathTick=null
  for(let i=1;i<=90;i++){
    tick()
    peak=Math.max(peak,-(b.beforeV?.y||0))
    if(w.dead)deathTick??=i
    else if(inside(b,w))liveInside++
  }
  return {heightM:height,baseM:base,massT:round(b.mass),peakDescentMps:round(peak),
    deathTick,liveTorsoInsideTicks:liveInside,liveTorsoInsideAtEnd:!w.dead&&inside(b,w),
    clearBy2mDead:safe.dead,fatalities:a.score.fatalities.civilian,points:a.score.total}
}))
results.resting=[false,true].map(obstacle=>run((a,c,tick)=>{
  const b=obstacle?block(a,1.4,.03):null
  for(let i=0;i<180;i++)tick()
  const w=c.add(vec(-3,.02,0))
  w.exit=vec(5,.02,0)
  w.pace=1.5
  let liveInside=0,detour=0
  for(let i=0;i<240;i++){
    tick()
    if(b&&!w.dead&&inside(b,w))liveInside++
    detour=Math.max(detour,Math.abs(w.p.z))
  }
  const ray=a.physics.responseRay(vec(-3,1,0),vec(1,0,0),6)
  const player=vec(-3,1.67,0)
  for(let i=0;i<120;i++)a.physics.move(player,vec(.05,-.01,0))
  return {obstacle,bodySleeping:b?.body.isSleeping()??null,responseRayBlocked:!!b&&ray?.obj===b,
    playerFinalXM:round(player.x),
    liveTorsoInsideTicks:liveInside,maxDetourM:round(detour),finalXM:round(w.p.x),dead:w.dead}
}))
results.piles=[0,5,60,150].map(volume=>run((a,c,tick)=>{
  const w=c.add(vec(0,.02,0)),safe=c.add(vec(15,.02,0))
  w.wait=safe.wait=4
  const mound=volume?deposit(a,vec(),volume):null
  const player=vec(0,1.67,0)
  a.physics.move(player,vec(0,-.01,0))
  tick()
  return {volumeM3:volume,firstLayerHeightM:round(mound?.s.y||0),shiftInOneTickM:round(Math.hypot(w.p.x,w.p.z)),
    playerShiftM:round(Math.hypot(player.x,player.z)),playerLiftM:round(player.y-1.67),
    reportedSpeedMps:round(w.speed),clearShiftM:round(safe.p.distanceTo(vec(15,.02,0))),dead:w.dead}
}))
// Start a walker after the one-time blast and ignition warning. Compare the
// identical crossing with no fire and a witness present at detonation.
results.fire=['noFire','arrivedLater','presentAtBlast'].map(mode=>run((a,c,tick)=>{
  const add=()=>{const w=c.add(vec(0,.02,-3));w.exit=vec(0,.02,6);w.pace=1.65;return w}
  let w=mode==='presentAtBlast'?add():null
  if(mode!=='noFire')a.blast(vec(0,.04,0),12)
  tick()
  w??=add()
  let inFire=0,inCore=0,minDistance=100,panicked=false,active=0
  for(let i=0;i<228;i++){
    tick()
    const f=a.fx.fires[0]
    if(f){
      active++
      const distance=w.p.distanceTo(f.p)
      minDistance=Math.min(minDistance,distance)
      if(!w.dead&&distance<f.r)inFire++
      if(!w.dead&&distance<f.r*.5)inCore++
    }
    panicked||=w.panic>0
  }
  return {mode,seconds:round(228*dt),burningSeconds:round(active*dt),fireRadiusM:round(a.fx.fires[0]?.r||0),
    minFeetDistanceToFireM:active?round(minDistance):null,aliveWithinRadiusSeconds:round(inFire*dt),
    aliveInsideHalfRadiusSeconds:round(inCore*dt),panicked,dead:w.dead,finalZM:round(w.p.z),
    fatalities:a.score.fatalities.civilian}
}))
results.falls=[4,12].map(height=>run((a,c,tick)=>{
  const w=c.add(vec(0,.02+height,0))
  w.airborne=true
  let ticks=0
  while(!w.dead&&w.airborne&&ticks<130){tick();ticks++}
  return {heightM:height,dead:w.dead,seconds:round(ticks*dt),landingYM:round(w.p.y),fatalities:a.score.fatalities.civilian}
}))
results.shore=[120,EDGE-4].map(x=>run((a,c,tick)=>{
  const w=c.add(vec(x,.02,0))
  a.blast(vec(x-3,1.05,0),12)
  let stuck=0,peak=0
  for(let i=0;i<140;i++){
    const prev=w.p.x
    tick()
    if(Math.abs(w.p.x-prev)<1e-6&&w.v.x>1){stuck++;peak=Math.max(peak,w.v.x)}
  }
  return {startingXM:x,coastXM:EDGE,finalXM:round(w.p.x),dead:w.dead,
    immobileWithOutwardVelocitySeconds:round(stuck*dt),peakBlockedSpeedMps:round(peak)}
}))
// Repeat the lighter drop on a real sidewalk, with all ordinary city walkers,
// traffic and buildings. Only the extra bystander and block are scripted.
{
  const a=new Arena()
  try{
    const c=a.crowd=new Crowd(a)
    a.fx=new Effects()
    const x=10.74,z=28,view=vec(7,4,30)
    a.emit=(kind,p,size,dir,obj)=>{
      a.fx.emit(kind,p,size,view,dir,obj)
      c.event(kind,p,size)
    }
    const w=c.add(vec(x,.22,z))
    w.style.size=1
    w.wait=4
    const b={kind:'rubble',active:true,rubble:true,s:vec(1.5,1.4,1.5),
      p:vec(x,2.92,z),q:ID,parts:[part(0,0,0,1.5,1.4,1.5,0xa0a0a0,MAT.CONCRETE)]}
    a.addRubble(b,vec(),false)
    let peak=0,liveInside=0,covered=0
    for(let i=1;i<=90;i++){
      a.step(dt,{origin:view,dir:FORWARD})
      c.step(dt,view)
      a.fx.step(dt,a)
      peak=Math.max(peak,-(b.beforeV?.y||0))
      if(!w.dead&&inside(b,w)){
        liveInside++
        const ray=a.physics.responseRay(w.p.clone().add(vec(-2,1,0)),vec(1,0,0),2)
        if(ray?.obj===b)covered++
      }
    }
    results.citySidewalk={x,z,massT:round(b.mass),peakDescentMps:round(peak),liveTorsoInsideTicks:liveInside,
      torsoInsideWithCoverRayBlockedTicks:covered,dead:w.dead,fatalities:a.score.fatalities.civilian}
  }finally{a.dispose()}
}
console.log(JSON.stringify(results,null,2))
