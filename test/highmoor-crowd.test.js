import test from 'node:test'
import assert from 'node:assert/strict'
import {Crowd} from '../src/game/crowd.js'
import {Effects} from '../src/game/effects.js'
import {Score} from '../src/game/score.js'
import {vec} from '../src/game/common.js'
import {Gathering} from '../src/game/areas/highmoor-crowd.js'
import {shoreCity} from './helpers/shore-city.js'

// The people of Highmoor when the bell tolls, see areas/highmoor-crowd.js.
const dt=1/60,EYE=vec(98,1.7,-1446),FIRE=vec(98,30,-1760)
const onSquare=a=>a.p.x>76&&a.p.x<124&&a.p.z>-1434&&a.p.z<-1394
function town(){
  const arena={fx:new Effects(),city:shoreCity(['highmoor']),score:new Score(),projectiles:[],wells:[],cars:[],time:0,
    physics:{ray:()=>null},response:{units:[],shots:[]},emit(){}}
  const crowd=arena.crowd=new Crowd(arena),gathering=new Gathering(arena)
  const run=(seconds,called)=>{
    for(let i=0;i<seconds*60;i++){
      arena.time+=dt
      if(called&&i%12===0)gathering.call(FIRE)
      crowd.step(dt,EYE)
    }
  }
  return {arena,crowd,gathering,run}
}

test('when the bell tolls people come to the square, stop there and look at the fire',()=>{
  const {crowd,gathering,run}=town()
  run(6,false)
  const standing=()=>crowd.people.filter(a=>onSquare(a)&&a.act&&a.look.distanceTo(FIRE)<1)
  assert.equal(standing().length,0,'nobody looks there before')
  run(30,true)
  const there=standing()
  assert.ok(there.length>=6,there.length+' of '+crowd.people.length+' people stand on the square')
  assert.ok(there.every(a=>a.role==='civilian'&&!a.dead&&!(a.panic>0)))
  assert.ok(gathering.count<=34,'the square has room for so many')
  // When it is over they go their own ways again: the last one may have had 40 m to
  // walk when the bell stopped, and then stays for 34 seconds.
  run(80,false)
  assert.equal(standing().length,0)
})
test('whoever runs for their life is not called back',()=>{
  const {crowd,gathering,run}=town()
  run(4,false)
  for(const a of crowd.people)a.panic=30
  for(let i=0;i<40;i++)gathering.call(FIRE)
  assert.equal(gathering.count,0)
  assert.ok(crowd.people.every(a=>!a.spot))
})
