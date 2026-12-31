import test from 'node:test'
import assert from 'node:assert/strict'
import {STREET,flat,town} from './helpers/flood-town.js'

const NEAR=160
// Two boxes seen from above, along the four directions of their sides.
function overlap(a,b){
  if(flat(a.p,b.p)>12||Math.abs(a.p.y-b.p.y)>1.4)return false
  const sides=({q,s})=>{
    const x=2*(q.x*q.z+q.w*q.y),z=1-2*(q.x*q.x+q.y*q.y),l=Math.hypot(x,z)||1
    return [[x/l,z/l,s.z*.5],[z/l,-x/l,s.x*.5]]
  }
  const all=[sides(a),sides(b)],reach=(box,x,z)=>box.reduce((r,[u,w,half])=>r+Math.abs(u*x+w*z)*half,0)
  return all.flat().every(([x,z])=>Math.abs((a.p.x-b.p.x)*x+(a.p.z-b.p.z)*z)<reach(all[0],x,z)+reach(all[1],x,z))
}
const drives=car=>car.speed>0&&!car.active&&!car.abandoned&&!!car.body

test('the traffic comes back after a flood, and the lost cars do not block the streets for good',t=>{
  const {arena,player,flood,comeTo,drain,run}=town(t,{areas:true})
  run(2)
  const here=()=>arena.cars.filter(car=>car.body&&flat(car.p,player.eye)<NEAR)
  const driving=()=>here().filter(drives).length,left=()=>here().filter(car=>car.abandoned).length
  const all=()=>arena.cars.filter(car=>!car.abandoned&&car.body).length+arena.trafficGrid.around.waiting.length
  const usual=driving(),known=all()
  assert.ok(usual>50,`${usual} cars drive around the player`)
  // What is left of an earlier fight, far away.
  const wrecks=arena.cars.filter(car=>drives(car)&&flat(car.p,player.eye)>380).slice(0,6)
  for(const car of wrecks){
    arena.activate(car)
    car.wrecked=true
  }
  run(6)
  comeTo(STREET,60,-.5)
  run(16)
  drain()
  assert.ok(!flood.active)
  const lost=left()
  assert.ok(driving()<usual*.2&&lost>50,`${driving()} drive, ${lost} are left behind`)
  const seen=new Set(arena.cars),close=[],crashed=[]
  const watch=()=>{
    for(const car of arena.cars)if(!seen.has(car)){
      seen.add(car)
      if(flat(car.p,player.eye)<45)close.push(car.serial)
      if(arena.cars.some(other=>other!==car&&other.body&&overlap(car,other)))crashed.push(car.serial)
    }
  }
  // The player looks up the street, then down.
  for(const z of [-1,1]){
    player.dir.set(0,0,z)
    run(40,watch)
  }
  const half=driving()
  run(80,watch)
  const back=driving(),still=left()
  t.diagnostic(`${usual} cars drove, ${half} after 80 s and ${back} after 160 s; ${lost} were left behind, ${still} still are`)
  // Nobody appears where the player looks, so half of the streets fill up slowly. In
  // eight runs 54 to 61 cars drove after 80 s and 91 to 106 after 160 s. Without the
  // tow there were 21 and 32.
  assert.ok(half>usual*.25,`${half} of ${usual} drive after 80 s`)
  assert.ok(back>usual*.45,`${back} of ${usual} drive again`)
  assert.ok(still<lost*.4,`${still} of ${lost} still stand where the water left them`)
  assert.ok(all()<known*1.08,`${all()} cars instead of ${known}`)
  assert.equal(close.length,0,`${close.length} appeared beside the player`)
  assert.equal(crashed.length,0,`${crashed.length} appeared inside another car`)
  assert.equal(wrecks.filter(car=>arena.cars.includes(car)).length,wrecks.length,'the older wrecks stay')
})
