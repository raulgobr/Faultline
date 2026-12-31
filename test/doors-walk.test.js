import test,{before} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/game/physics.js'
import {Arena} from '../src/game/arena.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {H,vec} from '../src/game/common.js'
import {FEET,Visitor,route,stepSize} from './visitor.js'

before(()=>Physics.ready())

function climb(index,sprint){
  const arena=new Arena('free'),b=arena.city.towers[index],plan=floorPlan(b)
  const {door}=plan,start=door.p.clone().addScaledVector(door.dir,5).setY(b.base+FEET+.03)
  const him=new Visitor(arena,start)
  him.sprint=sprint
  him.stand(40)
  return {arena,b,plan,him}
}

test('walks from the street up all stairs to the roof and back again',()=>{
  const {arena,b,plan,him}=climb(26,false)
  const {door}=plan,doors=route(b)
  assert.ok(doors,'a way to the stairs')
  const inn=door.p.clone().addScaledVector(door.dir,-1)
  assert.ok(him.to(inn.x,inn.z),'through the entrance')
  assert.ok(arena.inside?.tower===b&&arena.inside.floor===0,'inside')
  for(const {p,dir} of doors){
    assert.ok(him.to(p.x-dir.x*.6,p.z-dir.z*.6),`to the door at ${p.x} ${p.z}`)
    assert.ok(him.to(p.x+dir.x*.6,p.z+dir.z*.6),`through the door at ${p.x} ${p.z}`)
  }
  const {stairs}=b.well,at=(u,v)=>{const p=stairs.point(u,v,0);return [p.x,p.z]}
  const up=.63,down=2.09,L=stairs.length
  for(let f=0;f<b.levels;f++){
    assert.ok(him.to(...at(.5,up)),`landing of storey ${f}`)
    assert.ok(Math.abs(him.feet-b.base-f*H)<.2,`floor ${f} at ${him.feet-b.base}`)
    assert.ok(him.to(...at(L-.5,up)),`first flight of ${f}`)
    assert.ok(Math.abs(him.feet-b.base-(f+.5)*H)<.2,`half landing ${f} at ${him.feet-b.base}`)
    assert.ok(him.to(...at(L-.5,down)),`turn on ${f}`)
    assert.ok(him.to(...at(.5,down)),`second flight of ${f}`)
  }
  assert.ok(Math.abs(him.feet-b.top)<.2,`roof at ${him.feet-b.top}`)
  const out=b.head.door
  assert.ok(him.to(...at(.5,up)))
  assert.ok(him.to(out.p.x+out.dir.x*1,out.p.z+out.dir.z*1),'out onto the roof')
  assert.ok(him.to(...at(.5,up)),'back to the stairs')
  for(let f=b.levels-1;f>=0;f--){
    assert.ok(him.to(...at(.5,down)))
    assert.ok(him.to(...at(L-.5,down)),`down from ${f+1}`)
    assert.ok(Math.abs(him.feet-b.base-(f+.5)*H)<.2,`half landing ${f} at ${him.feet-b.base}`)
    assert.ok(him.to(...at(L-.5,up)))
    assert.ok(him.to(...at(.5,up)),`down to ${f}`)
    assert.ok(Math.abs(him.feet-b.base-f*H)<.2,`floor ${f} at ${him.feet-b.base}`)
  }
  arena.dispose()
})
