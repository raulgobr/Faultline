import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Rockfall,createRockfall} from '../src/game/footing-rocks.js'
import {vec} from '../src/game/common.js'
import {blame} from '../src/game/score.js'
import {groundUnder,inCountry} from '../src/game/terrain-contact.js'
import {slope} from './helpers/hills.js'

await Physics.ready()
function hills(t){
  const arena=new Arena('free',()=>{},false,{areas:[]}),rocks=createRockfall(arena)
  t.after(()=>arena.dispose())
  return {arena,rocks,run(seconds,eye,each){
    for(let i=0;i<seconds*60;i++){
      arena.step(1/60,{origin:eye,dir:vec(0,-1,0),weapon:0,fire:false,rate:1})
      rocks.step(1/60)
      each?.()
    }
  }}
}

test('a crater in a steep hillside sends boulders down to its foot',t=>{
  const {arena,rocks,run}=hills(t),s=slope(38,46,{low:45,up:10,down:55})
  const p=vec(s.x,s.y,s.z)
  rocks.event('excavate',p,9)
  rocks.event('blast',p,17)
  const list=rocks.stones.map(a=>a.body),from=list.map(o=>o.p.y)
  assert.ok(list.length>=3&&list.length<=26,list.length+' boulders')
  let deep=0,fastest=0
  run(20,vec(s.x,s.y+30,s.z),()=>{
    for(const o of list)if(o.body){
      const v=o.body.linvel()
      fastest=Math.max(fastest,Math.hypot(v.x,v.y,v.z))
      deep=Math.max(deep,groundUnder(arena,o.p.x,o.p.z)-o.p.y)
    }
  })
  assert.ok(deep<.2,'one sank '+deep.toFixed(2)+' m')
  assert.ok(fastest>8&&fastest<45,'at '+fastest.toFixed(0)+' m/s')
  const down=list.filter((o,i)=>from[i]-o.p.y>15).length
  assert.ok(down>=list.length*.6,down+' of '+list.length+' rolled down')
  const awake=list.filter(o=>o.body&&!o.body.isSleeping()).length
  assert.ok(awake<=list.length*.4,awake+' still roll after 20 seconds')
})

test('nothing breaks loose in a street, on a meadow or high above the ground',t=>{
  const {rocks}=hills(t),gentle=slope(3,10,{up:20,down:20}),steep=slope(38,46,{low:45,up:10,down:20})
  for(const [x,y,z] of [[3,0,40],[gentle.x,gentle.y,gentle.z],[steep.x,steep.y+30,steep.z]]){
    rocks.event('excavate',vec(x,y,z),9)
    rocks.event('blast',vec(x,y,z),17)
  }
  rocks.event('blast',null,17)
  assert.equal(rocks.stones.length,0)
})

test('an earthquake shakes stones from the slopes around the player, and nobody is paid for them',t=>{
  const {arena,rocks,run}=hills(t),s=slope(38,46,{low:45,up:10,down:20}),eye=vec(s.x,s.y+20,s.z)
  blame(arena,true,()=>rocks.event('quakeStart',vec(s.x,0,s.z),1))
  let most=0
  run(14,eye,()=>{most=Math.max(most,rocks.stones.length)})
  assert.ok(most>=4&&most<=26,most+' stones')
  assert.ok(rocks.stones.every(a=>inCountry(a.body.p.x,a.body.p.z)||a.body.p.y>-5))
  assert.ok(rocks.stones.every(a=>a.body.unpaid===true),'the player would be paid for an earthquake')
  rocks.event('quakeEnd',vec(s.x,0,s.z),1)
  const n=rocks.stones.length
  run(1,eye)
  assert.ok(rocks.stones.length<=n)
})

test('a compact city without hills has no rockfall',()=>{
  assert.equal(createRockfall({city:{expanded:false}}),null)
  assert.ok(createRockfall({city:{expanded:true}}) instanceof Rockfall)
})
