import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {fireShell} from '../src/game/shotgun.js'
import {vehicleShapes} from '../src/game/automotive.js'
import {vec} from '../src/game/common.js'

await Physics.ready()
// As the renderer does: dents follow the painted mesh.
vehicleShapes()

// A car, and a clear line to its door from this many metres.
function beside(t,metres){
  const arena=new Arena('free',()=>{})
  t.after(()=>arena.dispose())
  for(const car of arena.cars){
    if(car.kind!=='car'||car.quay)continue
    for(const side of [1,-1]){
      const eye=vec(side*(car.s.x*.5+metres),.45,-.35).applyQuaternion(car.q).add(car.p),dir=vec(-side,-.55/metres,0).normalize().applyQuaternion(car.q)
      const hit=arena.physics.ray(eye,dir,metres+1,null,true)
      if(hit?.obj===car)return {arena,car,side,eye,dir}
    }
  }
  assert.fail('no car stands free')
}

test('a close blast into a door leaves a dent there, a second one deepens it, and the body hardly shrinks',t=>{
  const {arena,car,side,eye,dir}=beside(t,2.6),width=Math.max(...car.full.filter(a=>a.coachwork).map(a=>a.s.x))
  fireShell(arena,eye,dir)
  assert.equal(car.dents.length,1)
  const [dent]=car.dents,{p,way,deep}=dent
  assert.ok(Math.sign(p.x)===side&&Math.abs(p.z+.35)<.3&&Math.abs(p.y)<.6,'where the pellets hit')
  assert.ok(way.x*side<-.95,'pushed inwards: '+way.toArray().map(v=>v.toFixed(2)))
  assert.ok(deep>.035&&dent.r>.25,`${deep.toFixed(3)} m deep, ${dent.r.toFixed(2)} m around`)
  const kept=Math.max(...car.full.filter(a=>a.coachwork).map(a=>a.s.x))
  assert.ok(kept>width*.93,`${width.toFixed(2)} m wide, then ${kept.toFixed(2)}`)
  assert.ok(car.damage>.3&&car.damage<.5,car.damage.toFixed(2))
  fireShell(arena,eye,dir)
  assert.ok(car.dents.length<=2&&Math.max(...car.dents.map(d=>d.deep))>deep)
})

test('single pellets from afar hole the paint without a dent',t=>{
  const {arena,car,eye,dir}=beside(t,3)
  // The same line, as if the car stood sixty metres farther away.
  const {ray}=arena.physics
  arena.physics.ray=function(...a){const hit=ray.apply(this,a);return hit&&{...hit,dist:hit.dist+60}}
  fireShell(arena,eye,dir)
  assert.ok(!car.dents?.length)
})
