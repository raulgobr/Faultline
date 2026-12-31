import test from 'node:test'
import assert from 'node:assert/strict'
import {Crowd} from '../src/game/crowd.js'
import {SPLASH} from '../src/game/blood.js'
import {vec} from '../src/game/common.js'
import {smallArena} from './helpers/scene.js'

// A wall that faces +Z at z=-1 and goes from x0 to x1, up to `top`.
function before(x0,x1,top=9){
  const arena=smallArena({emit(){},cars:[]}),crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  arena.physics={ray(o,d,limit){
    if(d.z>-.5)return null
    const dist=(-1-o.z)/d.z,p=o.clone().addScaledVector(d,dist)
    return dist>=0&&dist<=limit&&p.x>=x0&&p.x<=x1&&p.y<=top?{p,normal:vec(0,0,1),dist,obj:{kind:'tower'}}:null
  }}
  const a=crowd.add(vec(0,0,0))
  crowd.eye.set(0,1.7,4)
  crowd.blood.hit(a,vec(0,1.2,0),vec(0,0,-1),6,'shotgun')
  const marks=crowd.blood.marks.filter(m=>m.kind===SPLASH)
  assert.equal(marks.length,1)
  const [{p,w,l}]=marks
  return {left:p.x-w/2,right:p.x+w/2,top:p.y+l/2,w,l}
}
test('a splash on a wide wall keeps its size and its place',()=>{
  const {left,right,w}=before(-5,5)
  assert.ok(w>.6&&Math.abs(left+right)<.01)
})
test('a splash on a narrow pillar ends where the pillar ends',()=>{
  const {left,right,w,l}=before(-.2,.24)
  assert.ok(left>=-.23&&right<=.27,'from '+left.toFixed(2)+' to '+right.toFixed(2))
  assert.ok(w>.2&&l<w*2.2,'a stain and not a stripe')
})
test('beside a doorway, and below the top of a low wall, it moves back onto the wall',()=>{
  const {left,right,w}=before(-5,.1)
  assert.ok(right<=.14&&left<-.2&&w>.3)
  assert.ok(before(-5,5,1.4).top<=1.44)
})
