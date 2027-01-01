// The light changes by itself in the middle of a run. So the whole game goes through all
// five looks and back, over the plaza and then in the country. Whoever lives there has to
// follow, and nothing of a look may stay behind when it is over.
import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,dt} from '../tools/sim/soak-city.mjs'

const PLAZA=[0,1.8,60],MOOR=[-520,40,-1010]
// The sounds that belong to one kind of light, by the names of their loops.
const WET=['rain','rain roof','gutter','gale','storm'],NIGHTLY=['crickets','field crickets'],DAILY=['birdsong','grasshoppers']
const ALOFT=new Set(['approach','around','climb'])

await Game.ready()
let bolts=0
const game=new Game(kind=>{if(kind==='lightning')bolts++})
game.open(true)
test.after(()=>game.close())
const {arena,player}=game,{crowd,birds,weather,wildlife,cableway,airtraffic}=arena,{loops}=game.sound.audio

// The player hangs in the air at one place while everybody else goes on in this light.
function stay(place,look,seconds){
  game.look=look
  for(let i=0;i<seconds/dt;i++){
    player.eye.set(...place)
    player.velocity.set(0,0,0)
    player.flying=true
    player.arrival=0
    game.step()
  }
  assert.equal(airtraffic.closed,null,'the airport has its lights: '+look)
  assert.ok(airtraffic.planes.every(p=>!ALOFT.has(p.state)||p.v>40),'no plane stops in the air: '+look)
}
const heard=names=>names.filter(name=>loops.live.get(name)?.silent===null)
const residents=()=>crowd.people.length+crowd.sleep.size
const dozing=()=>birds.pool.flocks.filter(f=>f.alive&&f.place?.asleep).length

test('the city goes through all five looks, and by day it is as it was before',()=>{
  stay(PLAZA,'day',2)
  const all=residents(),awake=crowd.people.length,sounds=loops.live.size
  stay(PLAZA,'gold',2)
  stay(PLAZA,'storm',4)
  assert.equal(cableway.halt,'storm')
  assert.ok(heard(WET).length>2,'rain and wind')
  stay(PLAZA,'night',4)
  assert.ok(crowd.people.length<awake*.75,`${crowd.people.length} of ${awake} are still up at night`)
  assert.equal(weather.storm,0)
  const struck=bolts
  stay(PLAZA,'rain',3)
  stay(PLAZA,'day',6)
  assert.equal(bolts,struck,'no lightning after the storm')
  assert.deepEqual([weather.rain,weather.storm,weather.flash,cableway.halt],[0,0,0,null])
  assert.deepEqual(heard([...WET,...NIGHTLY]),[],'no rain that goes on')
  assert.ok(loops.live.size<=sounds+4,`${loops.live.size} sounds go on, before there were ${sounds}`)
  assert.equal(dozing(),0,'no bird sleeps by day')
  assert.ok(Math.abs(residents()-all)<all*.02,`${residents()} people, before there were ${all}`)
  assert.ok(crowd.people.length>awake*.9,`${crowd.people.length} of ${awake} are up again`)
})
test('the country has its crickets by night and its birds by day, and nobody gets lost there',()=>{
  stay(MOOR,'day',1)
  const all=residents()
  stay(MOOR,'night',3)
  assert.equal(wildlife.night,1)
  assert.deepEqual([heard(NIGHTLY),heard(DAILY)],[NIGHTLY,[]])
  stay(MOOR,'storm',4)
  assert.deepEqual(heard([...NIGHTLY,...DAILY]),[],'nobody sings in the rain')
  stay(MOOR,'gold',3)
  stay(MOOR,'day',3)
  assert.equal(wildlife.night,0)
  assert.deepEqual([heard(DAILY),heard([...WET,...NIGHTLY])],[DAILY,[]])
  assert.ok(!birds.cloud||birds.cloud.leaving,'the starlings of the evening are gone')
  assert.ok(Math.abs(residents()-all)<all*.02,`${residents()} people, before there were ${all}`)
})
