import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {Player} from '../src/game/player.js'
import {Score} from '../src/game/score.js'
import {Physics} from '../src/game/physics.js'
import {Response} from '../src/game/response.js'
import {Effects} from '../src/game/effects.js'
import {TOOLS,vec} from '../src/game/common.js'
import {bladeRay} from '../src/game/melee.js'

const eye=vec(0,1.67,21.5),dir=vec(0,-.26,-1).normalize(),dt=1/60

function fixture(){
  const events=[],incidents=[],score=new Score()
  score.onIncident=key=>incidents.push(key)
  const arena=Object.assign(Object.create(Arena.prototype),{
    physics:{ray:()=>null},city:{towers:[],props:[]},response:{units:[],shots:[]},
    cars:[],projectiles:[],wells:[],cooldowns:TOOLS.map(()=>0),time:0,score,
    emit:(kind,p,size,dir,data)=>events.push({kind,p,size,dir,data})
  })
  const crowd=arena.crowd=new Crowd(arena)
  function step(tool,frames,fire=false,aim=dir){
    for(let i=0;i<frames;i++){
      for(let j=0;j<arena.cooldowns.length;j++)arena.cooldowns[j]=Math.max(0,arena.cooldowns[j]-dt)
      arena.time+=dt
      arena.trigger(eye,aim,tool,fire,dt)
    }
  }
  return {arena,crowd,step,events,incidents,contact:()=>events.filter(e=>e.kind==='bladeHit')}
}

for(const [i,role,key] of [[5,'civilian','civilian'],[6,'patrol','officer'],[7,'apc','trooper']]){
  const tool=TOOLS[i]
  test(tool.icon+' starts on a tap, connects during the stroke and settles once',()=>{
    const {arena,crowd,step,events,contact,incidents}=fixture()
    const person=crowd.add(vec(0,.02,20),role)
    assert.ok(bladeRay(arena,eye,dir,tool.reach)?.person===person)
    step(i,1,true)
    step(i,6)
    assert.ok(!person.dead)
    assert.equal(contact().length,0)
    step(i,54)
    assert.ok(person.dead&&person.ragdoll&&!crowd.armed.has(person))
    assert.equal(arena.score.fatalities[key],1)
    assert.deepEqual(incidents,[key])
    assert.equal(contact().length,1)
    assert.equal(contact()[0].data.kind,tool.icon)
    assert.equal(contact()[0].data.material,'person')
    assert.ok(contact()[0].p.distanceTo(eye)<=tool.reach)
    assert.equal(events.filter(e=>e.kind==='contact').length,1)
    assert.equal(arena.projectiles.length,0)
    assert.equal(bladeRay(arena,eye,dir,tool.reach),null)
    for(let n=0;n<420&&!person.settled;n++)crowd.settle(person,dt)
    assert.ok(person.settled&&!person.airborne&&!crowd.falls.moving.size)
  })
}

test('solid cover blocks the reticle, the swing and the running chain in the physics world',async t=>{
  await Physics.ready()
  const {arena,crowd,step,contact}=fixture()
  const physics=arena.physics=new Physics()
  t.after(()=>physics.dispose())
  const person=crowd.add(vec(0,.02,20))
  const wall={kind:'barrier'}
  physics.solid(vec(0,1.5,20.8),vec(5,3,.12),wall)
  for(const tool of [5,6,7]){
    const aim=bladeRay(arena,eye,dir,TOOLS[tool].reach)
    assert.ok(aim?.obj===wall)
    const previous=contact().length
    step(tool,1,true)
    step(tool,59)
    assert.equal(contact().length,previous+1)
    assert.equal(contact().at(-1).data.material,'concrete')
    assert.ok(!person.dead)
  }
})

test('the first stroke hits one person, then the return stroke can reach the next',()=>{
  const {arena,crowd,step,contact}=fixture()
  const first=crowd.add(vec(0,.02,20.46))
  const second=crowd.add(vec(0,.02,19.69),'engine')
  assert.ok(bladeRay(arena,eye,dir,2.25)?.person===first)
  step(5,28,true)
  assert.ok(first.dead&&!second.dead)
  assert.equal(arena.melee.variant,'slash')
  assert.equal(contact().length,1)
  step(5,25,true)
  assert.equal(arena.melee.variant,'reverse')
  assert.ok(second.dead)
  assert.equal(contact().length,2)
  assert.equal(arena.score.fatalities.firefighter,1)
})

test('empty sweeps, including a vertical sight line, respect weapon reach and direction',()=>{
  const {arena,crowd,step,contact}=fixture()
  const back=crowd.add(vec(0,.02,22.64))
  const far=crowd.add(vec(0,.02,18.64))
  for(const tool of [5,6,7]){
    assert.ok(!bladeRay(arena,eye,dir,TOOLS[tool].reach))
    step(tool,63,true)
    step(tool,63,true,vec(0,1,0))
  }
  assert.ok(!back.dead&&!far.dead)
  assert.equal(contact().length,0)
})

test('switching, disappearing and carrying an object cancel a pending strike',()=>{
  const {arena,crowd,step,contact}=fixture()
  const person=crowd.add(vec(0,.02,20))
  const player=new Player()
  player.weapon=7
  step(7,6,true)
  assert.equal(arena.melee.variant,'heavy')
  player.action('Digit3',arena,{}, {play:()=>{}})
  assert.equal(player.weapon,2)
  assert.ok(!arena.melee)
  step(2,55)
  step(6,5,true)
  assert.ok(arena.melee.running)
  arena.response.hidden=true
  step(6,40)
  assert.ok(!arena.melee)
  arena.response.hidden=false
  step(5,3,true)
  arena.held={kind:'bin'}
  step(5,55)
  assert.ok(!arena.melee&&!person.dead)
  assert.equal(contact().length,0)
})

test('a short chainsaw tap has one contact and a sustained cut can release a tree',()=>{
  const {arena,step,contact}=fixture()
  const tree={kind:'tree',active:false}
  let kicks=0
  arena.physics.ray=()=>({obj:tree,dist:1,p:eye.clone().add(dir)})
  arena.activate=obj=>{obj.active=true;obj.body={mass:()=>.12}}
  arena.kick=(obj,f)=>{assert.ok(obj===tree&&f.length()>0&&f.length()<.1);kicks++}
  step(6,1,true)
  step(6,32)
  assert.equal(contact().length,1)
  assert.equal(contact()[0].data.material,'wood')
  assert.ok(!arena.melee.running&&!tree.active&&!kicks)
  step(6,38,true)
  assert.ok(contact().length>=4&&contact().length<=6&&!tree.active)
  step(6,40,true)
  assert.ok(tree.active&&tree.kerf>=1&&kicks>0)
  const count=contact().length
  step(6,14)
  assert.equal(contact().length,count)
  assert.equal(arena.melee.running,false)
})

test('a bench and a metal bin receive material-specific feedback through their simple colliders',()=>{
  const {arena,step,contact}=fixture()
  arena.activate=()=>{}
  for(const [kind,material] of [['bench','wood'],['bin','metal']]){
    arena.physics.ray=()=>({obj:{kind},dist:1,p:eye.clone().add(dir)})
    step(7,1,true)
    step(7,59)
    assert.equal(contact().at(-1).data.material,material)
  }
})

test('a late fresh tap queues one return stroke while releasing a hold does not',()=>{
  for(const tap of [true,false]){
    const {arena,events,step}=fixture()
    step(5,1,true)
    step(5,26,!tap)
    step(5,1,true)
    step(5,74)
    assert.equal(events.filter(e=>e.kind==='slash').length,tap?2:1)
    assert.ok(arena.melee.phase===null)
  }
})

test('an empty swing keeps the search going and direct contact restores the incident report',()=>{
  const {arena,crowd,step}=fixture()
  const player=new Player()
  player.eye.copy(eye)
  const r=arena.response=new Response(arena,player)
  r.searching=true
  r.level=2
  r.points=227
  step(5,1,true)
  step(5,42)
  assert.ok(r.searching)
  crowd.add(vec(0,.02,20),'patrol')
  step(5,1,true)
  step(5,27)
  assert.ok(!r.searching)
  assert.equal(r.points,244)
  assert.equal(r.level,2)
  assert.equal(arena.score.fatalities.officer,1)
})

test('shallow hits on glazing release small transient flecks',()=>{
  const effects=new Effects()
  effects.emit('bladeHit',eye.clone().add(dir),2,eye,dir,{kind:'chainsaw',material:'glass'})
  assert.ok(effects.chips.length>0)
  assert.ok(effects.chips.every(c=>c.glass&&c.life<1&&c.s.x<.05))
})
