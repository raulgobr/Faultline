import test,{before} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/game/physics.js'
import {Arena} from '../src/game/arena.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {H,PITCH} from '../src/game/common.js'
import {FEET,Visitor,route} from './visitor.js'

before(()=>Physics.ready())

// The new districts have houses of two bays and halls of nine, which the old
// island has not. One of each size stands on a lot of its own in Fernhill.
const sizes=[[2,2],[3,2],[3,3],[4,4],[2,5],[4,5],[5,8]]
function houses(){
  const built=[]
  const arena=new Arena('free',()=>{},false,{areas:[kit=>{
    sizes.forEach(([nx,nz],n)=>{built.push(kit.tower((n-3+.5)*PITCH,-18.5*PITCH,{nx,nz,levels:2,style:n%6}))})
  }]})
  return {arena,built}
}

test('one can walk from the street over the stairs onto the roof of small houses and long halls',()=>{
  const {arena,built}=houses()
  for(const b of built){
    const name=`${b.nx} by ${b.nz}`,plan=floorPlan(b),{door}=plan,doors=route(b)
    assert.ok(doors,`${name}: a way to the stairs`)
    const him=new Visitor(arena,door.p.clone().addScaledVector(door.dir,5).setY(b.base+FEET+.03))
    him.stand(40)
    assert.ok(him.to(door.p.x-door.dir.x,door.p.z-door.dir.z),`${name}: through the entrance`)
    for(const {p,dir} of doors){
      assert.ok(him.to(p.x-dir.x*.6,p.z-dir.z*.6),`${name}: to the door at ${p.x} ${p.z}`)
      assert.ok(him.to(p.x+dir.x*.6,p.z+dir.z*.6),`${name}: through the door at ${p.x} ${p.z}`)
    }
    const {stairs}=b.well,at=(u,v)=>{const p=stairs.point(u,v,0);return [p.x,p.z]},L=stairs.length
    for(let f=0;f<b.levels;f++){
      assert.ok(Math.abs(him.feet-b.base-f*H)<.2,`${name}: floor ${f} at ${him.feet-b.base}`)
      for(const [u,v] of [[.4,.63],[L-.4,.63],[L-.4,2.09],[.4,2.09]])assert.ok(him.to(...at(u,v)),`${name}: stairs of storey ${f}`)
    }
    assert.ok(Math.abs(him.feet-b.top)<.2,`${name}: roof at ${him.feet-b.top}`)
    const out=b.head.door
    assert.ok(him.to(...at(.4,.63))&&him.to(out.p.x+out.dir.x,out.p.z+out.dir.z),`${name}: out onto the roof`)
  }
  arena.dispose()
})

test('the builder of a row names the sides with street doors',()=>{
  const sides=[]
  const arena=new Arena('free',()=>{},false,{areas:[kit=>{
    for(const fronts of [[0],[2,3]])sides.push(floorPlan(kit.tower((sides.length+.5)*PITCH,-18.5*PITCH,{nx:2,nz:3,levels:2,fronts})).doors.map(d=>d.side).sort())
    assert.throws(()=>kit.tower(0,0,{nx:1,nz:4}),/no room for stairs/)
  }]})
  assert.deepEqual(sides,[[0],[2,3]])
  arena.dispose()
})
