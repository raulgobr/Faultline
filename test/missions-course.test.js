import test from 'node:test'
import assert from 'node:assert/strict'
import {district} from '../src/game/district.js'
import {landAt} from '../src/game/world.js'
import {FLIGHT,SLALOM} from '../src/game/missions-list.js'

// The courses have to stay clear of whatever is built in the city later on.
const legs=points=>points.slice(1).map((b,i)=>[points[i],b])
const along=([a,b],step,look)=>{
  const n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)/step)
  for(let i=0;i<=n;i++)look(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,a.z+(b.z-a.z)*i/n)
}

test('nothing stands in the way from ring to ring',()=>{
  const {towers,fixed,areas}=district({areas:true}),hit=new Set()
  const near=(p,s,x,y,z)=>Math.abs(p.x-x)<s.x*.5+3&&Math.abs(p.y-y)<s.y*.5+3&&Math.abs(p.z-z)<s.z*.5+3
  for(const leg of legs(FLIGHT))along(leg,4,(x,y,z)=>{
    const spot=`${x.toFixed()},${y.toFixed()},${z.toFixed()}`
    for(const b of towers)if(near({x:b.x,y:b.top*.5,z:b.z},{x:b.w,y:b.top,z:b.d},x,y,z))hit.add(`${b.name||'building'} at ${spot}`)
    for(const a of fixed)if(a.p&&a.s&&near(a.p,a.s,x,y,z))hit.add(`${a.kind??'something'} at ${spot}`)
  })
  assert.ok(areas.length>0,'the outer districts belong to it')
  assert.deepEqual([...hit].slice(0,12),[])
  for(const p of FLIGHT)assert.ok(p.y-(p.r??8)>1,'a ring stays above the ground')
})

test('the boat course is on open water',()=>{
  for(const p of SLALOM)assert.ok(!landAt(p.x,p.z,-p.r-3),`gate at ${p.x},${p.z}`)
  for(const leg of legs(SLALOM))along(leg,4,(x,y,z)=>assert.ok(!landAt(x,z,-8),`land at ${x.toFixed()},${z.toFixed()}`))
})
