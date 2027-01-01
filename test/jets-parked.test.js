import assert from 'node:assert/strict'
import test from 'node:test'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {createSystems} from '../src/game/systems.js'
import {vec} from '../src/game/common.js'
import {LIVERIES,TYPES} from '../src/game/airliner-types.js'
import {STANDS as FIELD} from '../src/game/airfield-plan.js'
import {GATES,STANDS} from '../src/game/areas/airport.js'
import {arrivalPath,departurePath,typesFor} from '../src/game/airtraffic-plan.js'
import {follow} from '../src/game/airtraffic-path.js'

await Physics.ready()
// The airliners that stay on the ground at Breakwater Field: they block nobody's way,
// and they come apart where the sections of the hull meet.
const eye=vec(-42,1.7,600),dir=vec(0,0,1),arena=new Arena('free',()=>{},false,{areas:['airport']})
createSystems(arena,{eye,dir})
const planeAt=o=>arena.structures.list.find(s=>s.name===LIVERIES[o.livery].name&&s.p.x===o.x&&s.p.z===o.z),parked=[...GATES,...STANDS]
const run=seconds=>{for(let i=0;i<seconds/stepSize;i++)arena.step(stepSize,{origin:eye,dir,weapon:0,fire:false})}

// Hull and wings of a plane as two lines over the ground with their half width.
function cross(type,x,z,yaw){
  const {long,span,r}=TYPES[type],fx=-Math.sin(yaw),fz=-Math.cos(yaw),line=(dx,dz,d,w)=>({a:[x-dx*d,z-dz*d],b:[x+dx*d,z+dz*d],w})
  return [line(fx,fz,long*.5-r,r),line(-fz,fx,span*.5-1,1)]
}
const toLine=([x,z],{a,b})=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
  return Math.hypot(x-a[0]-dx*u,z-a[1]-dz*u)
}
const side=({a,b},[x,z])=>Math.sign((b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]))
const between=(m,n)=>side(m,n.a)!==side(m,n.b)&&side(n,m.a)!==side(n,m.b)?0:Math.min(toLine(m.a,n),toLine(m.b,n),toLine(n.a,m),toLine(n.b,m))-m.w-n.w

test('planes that stay are out of the way of all that come and go',()=>{
  for(const o of parked)assert.ok(planeAt(o)?.members.length>10,'no plane stands at '+o.x)
  const still=parked.map(s=>({s,lines:cross(s.type,s.x,s.z,s.yaw??0)})),spot={}
  for(const stand of FIELD){
    if(still.every(({s})=>Math.hypot(s.x-stand.x,s.z-stand.z)>260))continue
    for(const type of new Set(typesFor(stand)))for(const path of [arrivalPath(type,stand,560),departurePath(type,stand)])for(let d=0;d<path.long;d+=3){
      follow(path,d,spot)
      for(const {s,lines} of still){
        if(Math.hypot(s.x-spot.x,s.z-spot.z)>75)continue
        for(const own of cross(type,spot.x,spot.z,spot.yaw))for(const other of lines){
          const gap=between(own,other)
          assert.ok(gap>2,`${type} for ${stand.id} passes ${s.type} at ${s.x} with ${gap.toFixed(1)} m`)
        }
      }
    }
  }
})
test('where the nose has come off one sees ribs and seats, in what fell and in what stands',()=>{
  const plane=planeAt(STANDS.find(o=>o.livery==='breakwater')),nose=plane.ids.get('nose'),front=plane.ids.get('front'),torn=parts=>parts.filter(a=>a.shape==='airTorn').length
  assert.equal(torn(nose.parts)+torn(front.parts),0,'a whole plane shows torn ends')
  assert.ok(nose.standing&&front.standing)
  arena.structures.strike(nose,900,nose.p.clone().add(vec(-3,1,0)),vec(1,0,0))
  run(.3)
  assert.ok(!nose.standing&&front.standing,'only the nose was hit')
  assert.ok(nose.wreck&&torn(nose.wreck.parts)===1,'the nose falls as a closed shell')
  assert.equal(torn(front.parts),2,'the hull that stands is a hollow pipe')
  assert.ok(front.parts.some(a=>a.shape.startsWith('airCabin')))
})
