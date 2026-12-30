import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Shards,Ring,SHARD,STRIDE,laws,landing,shardAt} from '../src/game/effects-shards.js'
import {WATER} from '../src/game/world.js'

const launch=(shards,kind,p,v,{size=.1,life=20,time=0,craters=null}={})=>{
  shards.add(kind,...p,...v,size,life,0x808080,time,craters)
  const ring=shards.ring(kind)
  return [ring,(ring.next+ring.capacity-1)%ring.capacity]
}

test('the closed flight of a shard matches a finely stepped one',()=>{
  const shards=new Shards(),v=[7,9,-4],[ring,i]=launch(shards,SHARD.STONE,[0,12,0],v)
  const [g,k]=laws[SHARD.STONE],dt=1e-4
  let y=12,x=0,vx=v[0],vy=v[1]
  for(let n=0;n<10000;n++){vx-=k*vx*dt;vy-=(g+k*vy)*dt;x+=vx*dt;y+=vy*dt}
  const at=shardAt(ring,i,1)
  assert.ok(Math.abs(at.x-x)<.01&&Math.abs(at.y-y)<.01)
  assert.ok(Math.abs(at.vy-vy)<.01)
})

test('shards land on the street, hop without a jump and come to rest above it',()=>{
  const shards=new Shards()
  for(const kind of [SHARD.STONE,SHARD.METAL,SHARD.GLASS]){
    const [ring,i]=launch(shards,kind,[0,6,30],[5,8,2])
    const land=ring.array[i*STRIDE+9]
    assert.ok(Math.abs(shardAt(ring,i,land).y)<.02)
    let before={...shardAt(ring,i,0)}
    for(let t=1/120;t<14;t+=1/120){
      const at=shardAt(ring,i,t),step=Math.hypot(at.x-before.x,at.y-before.y,at.z-before.z)
      assert.ok(at.y>-.02,'under the street')
      assert.ok(step<.25,'jumped')
      before={...at}
    }
    assert.ok(before.rest)
    assert.ok(Math.hypot(before.vx,before.vy,before.vz)<.01)
  }
})

test('a crater lowers the landing place and open water swallows a shard',()=>{
  const shards=new Shards(),craters={heightAt:()=>-2.5}
  const [ring,deep]=launch(shards,SHARD.STONE,[0,3,30],[0,0,0],{craters})
  assert.ok(Math.abs(shardAt(ring,deep,20).y+2.5)<.02)
  const [sea,wet]=launch(shards,SHARD.STONE,[0,10,300],[0,2,0])
  const o=wet*STRIDE
  assert.ok(sea.array[o+7]<sea.array[o+9]+.05,'outlives its splash')
  assert.ok(Math.abs(shardAt(sea,wet,sea.array[o+9]).y-WATER)<.05)
})

test('landing time is exact with drag and never comes for rising embers',()=>{
  const t=landing(20,6,9.81,.52),[g,k]=[9.81,.52]
  const y=20+(6+g/k)*(1-Math.exp(-k*t))/k-g/k*t
  assert.ok(Math.abs(y)<1e-3)
  assert.ok(landing(1,2,-3.1,1.35)>1e5)
})

test('a full ring replaces its oldest entry and reports the range to send',()=>{
  const ring=new Ring(4)
  for(let i=0;i<4;i++)ring.slot()
  assert.deepEqual([ring.from,ring.to,ring.count],[0,4,4])
  ring.sent()
  assert.ok(ring.to<=ring.from)
  assert.equal(ring.slot(),0)
  assert.deepEqual([ring.from,ring.to,ring.count],[0,1,4])
})

test('a blast wakes the resting shards around it and no others',()=>{
  const shards=new Shards()
  const [ring,close]=launch(shards,SHARD.STONE,[1,1,30],[0,0,0],{life:60})
  const [,away]=launch(shards,SHARD.STONE,[40,1,30],[0,0,0],{life:60})
  shards.relaunch(0,0,30,8,10,null,s=>{s.vy=12})
  assert.ok(shardAt(ring,close,10.4).y>2)
  assert.ok(shardAt(ring,away,10.4).y<.01)
  // The remaining life carries on, it does not start over.
  assert.ok(Math.abs(ring.array[close*STRIDE+7]-50)<1e-3)
})
