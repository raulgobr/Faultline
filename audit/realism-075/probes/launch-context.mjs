// One replay of the Northbank three-shot sequence. Read the actual paired
// contact manifolds, including loaded axles with no new collision event.
import {Arena} from '../../../src/game/arena.js'
import {Physics,stepSize as dt} from '../../../src/game/physics.js'
import {Crowd} from '../../../src/game/crowd.js'
import {Response} from '../../../src/game/response.js'
import {Effects} from '../../../src/game/effects.js'
import {Player} from '../../../src/game/player.js'
import {vec,quat,seeded} from '../../../src/game/common.js'

await Physics.ready()
const random=Math.random
Math.random=seeded(10987)
const player=new Player(),fx=new Effects(),round=v=>+v.toFixed(5)
const xyz=p=>[p.x,p.y,p.z].map(round)
const blasts=[],changes=[],handoffs=[],taxi=[]
let n
const a=new Arena('free',(kind,p,size,dir,obj)=>{
  if(kind==='blast')blasts.push({n,xyz:xyz(p),size})
  fx.emit(kind,p,size,player.eye,dir,obj)
  a.crowd?.event(kind,p,size,dir,obj)
  a.response?.event(kind,p,size)
})
a.fx=fx
a.crowd=new Crowd(a)
a.response=new Response(a,player)
a.detail=2
const b=a.bridges.find(o=>o.k===0)
const ph=a.physics,solve=ph.step.bind(ph)
const fleet=a.cars.slice(),ids=new Map(fleet.map((c,i)=>[c,i]))
const tracked=new Map()
const descriptor=o=>o.vehicle?'vehicle '+ids.get(o):o.role==='deck'?'deck '+(o.index??'fragment'):o.role||o.kind
// At release use the solver's current pose, before any pending kinematic
// move. Compare both bottom edges of each wheel box to the road plane.
function clearance(c){
  const deck=b.deck.filter(u=>u.standing&&Math.abs(u.p.z-c.p.z)<11)
    .map(u=>({u,p:u.body?.translation()||u.p,q:quat().copy(u.body?.rotation()||u.q).invert()}))
  const wheels=[]
  for(const h of c.hulls)if(h.axle)for(const side of [-1,1]){
    let best=null
    for(const z of [-1,0,1]){
      const p=vec(side*h.s.x*.5,-h.s.y*.5,z*h.s.z*.5).add(h.p).applyQuaternion(c.q).add(c.p)
      for(const {u,p:origin,q} of deck){
        const local=p.clone().sub(origin).applyQuaternion(q)
        for(const box of u.hulls){
          if(box.s.x<3||Math.abs(local.x-box.p.x)>box.s.x*.5||Math.abs(local.z-box.p.z)>box.s.z*.5)continue
          const gap=local.y-box.p.y-box.s.y*.5
          if(!best||gap<best.gap){
            // Same material point, first at the solver's current pose,
            // then at the deck's requested pose. A pitching or rolling
            // panel can lift a tyre even as the centre descends.
            const plane=local.clone().setY(box.p.y+box.s.y*.5)
            const prior=plane.clone().applyQuaternion(q.clone().invert()).add(origin)
            const next=plane.clone().applyQuaternion(u.q).add(u.p)
            best={panel:u.index,gap:round(gap),point:xyz(prior),centerVelocityY:round((u.p.y-origin.y)/dt),
              surfaceVelocity:xyz(next.sub(prior).multiplyScalar(1/dt))}
          }
        }
      }
    }
    wheels.push(best)
  }
  return wheels
}
function contacts(c){
  const result=[],narrow=ph.scene.narrowPhase
  for(const [i,col] of c.colliders.entries()){
    const adjacent=[]
    narrow.contactPairsWith(col.handle,h=>adjacent.push(h))
    for(const h of adjacent)narrow.contactPair(col.handle,h,(m,flipped)=>{
      const other=ph.targets.get(h)
      if(!other||!m.numSolverContacts())return
      let nearest=0
      for(let j=1;j<m.numSolverContacts();j++)if(m.solverContactDist(j)<m.solverContactDist(nearest))nearest=j
      const p=vec().copy(m.solverContactPoint(nearest))
      const normal=vec().copy(m.normal()).multiplyScalar(flipped?1:-1)
      const surface=a.pointSpeed(other,p)
      const closing=surface.clone().sub(a.pointSpeed(c,p)).dot(normal)
      const hull=c.hulls[i]
      result.push({part:hull.axle?(hull.p.z<0?'front axle':'rear axle'):hull.cabinHull?'cabin':'rail '+i,
        surface:descriptor(other),gap:round(m.solverContactDist(nearest)),point:xyz(p),
        normal:xyz(normal),surfaceSpeed:xyz(surface),closing:round(closing)})
    })
  }
  return result
}
ph.step=function(){
  const sample=[]
  for(const c of a.active){
    if(!c.vehicle||!ids.has(c)||!c.body)continue
    const id=ids.get(c)
    let stat=tracked.get(c)
    const first=!stat
    if(first){
      stat={id,kind:c.kind,first:n,low:c.p.y,at:n-1,rise:0,up:0}
      tracked.set(c,stat)
    }
    const watch=id===788&&n>=219&&n<=232
    sample.push({c,stat,first,watch,before:c.body.linvel(),start:c.body.translation(),
      wheels:first||watch?clearance(c):undefined,sleeping:c.body.isSleeping()})
  }
  const pairs=solve()
  for(const {c,stat,first,watch,before,start,wheels,sleeping} of sample){
    const v=c.body.linvel(),p=c.body.translation()
    if(p.y<stat.low){stat.low=p.y;stat.at=n}
    if(p.y-stat.low>stat.rise){
      stat.rise=p.y-stat.low
      stat.from={tick:stat.at,y:round(stat.low)}
      stat.to={tick:n,y:round(p.y)}
    }
    if(v.y>stat.up){stat.up=v.y;stat.upTick=n}
    const change=v.y-before.y>1.8
    if(first||watch||change){
      const item={id:stat.id,n,sleeping,start:xyz(start),end:xyz(p),before:xyz(before),after:xyz(v),wheels,
        events:pairs.filter(r=>r[0]===c||r[1]===c).map(r=>descriptor(r[r[0]===c?1:0])),contacts:contacts(c)}
      if(first)handoffs.push(item)
      if(watch)taxi.push(item)
      if(change)changes.push(item)
    }
  }
  return pairs
}
try{
  for(n=-15;n<=480;n++){
    if(n===1){
      player.eye.set(100,21,-344)
      player.dir.copy(vec(64,12,-292).sub(player.eye).normalize())
    }
    a.step(dt,{origin:player.eye,dir:player.dir,weapon:0,fire:n>=1&&n<=74})
    a.crowd.step(dt,player.eye,player)
    fx.step(dt,a)
    a.score.tick(dt)
  }
  const vehicles=[...tracked.values()].map(({low,at,rise,up,...data})=>({...data,rise:round(rise),maxUp:round(up)}))
    .sort((a,b)=>b.rise-a.rise)
  console.log(JSON.stringify({version:'0.7.5',seed:10987,simulationHz:60,steps:480,
    method:'All released street vehicles. Rise is the maximum increase above any earlier low after release, measured every solver tick including sleeping ticks. Changes list vertical velocity increases over 1.8 m/s. Events list only new collisions. Contacts include persistent solver manifolds. Negative gaps indicate overlap in metres. Wheels sample three bottom edge points per side of each axle before solver motion, front left and right then rear left and right. Wheel surfaceVelocity follows the material point from its current to requested panel pose in one tick. Center velocity excludes tilt. Surface velocities and normal closing speeds are in m/s.',
    points:a.score.total,traffic:a.score.counts.traffic,bridge:a.score.counts.bridge,blasts,
    target:vehicles.find(o=>o.id===805),vehicles,handoffs,changes,taxi},null,2))
}finally{a.dispose();Math.random=random}
