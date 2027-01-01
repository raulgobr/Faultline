import test from 'node:test'
import assert from 'node:assert/strict'
import {ID,seeded,vec} from '../src/game/common.js'
import {heightAt} from '../src/game/terrain.js'
import {WATER} from '../src/game/world.js'
import {createWildfire} from '../src/game/wildfire.js'

const STEP=1/60
// Only what a flying boat needs of the world: something that carries its body.
function country({wind=vec(2.7,0,-.76),boat=0,copter=Infinity}={}){
  const events=[],rubble=[]
  const arena={random:seeded(99),time:0,weather:{wind,rain:0,storm:0},viewer:vec(0,2,-300),events,rubble,
    emit:(kind,p)=>events.push({kind,p,at:arena.time}),physics:{steps:0,attach(o){o.body={setNextKinematicTranslation(){},setNextKinematicRotation(){},
      setAngvel(){},linvel:()=>vec(30,-8,0)}}},cars:[],objects:[],city:{towers:[]},award(){},addRubble:o=>rubble.push(o),
    remove(o){o.body=null;const i=arena.objects.indexOf(o);if(i>=0)arena.objects.splice(i,1)}}
  const fire=createWildfire(arena,{eye:vec(0,2,-300)})
  Object.assign(fire.watch.air,{wait:boat,rest:copter})
  return {arena,fire,air:fire.watch.air,run(seconds,each=()=>false){
    for(let i=0;i<seconds*60;i++){
      arena.time+=STEP
      arena.physics.steps++
      fire.step(STEP)
      if(each())return true
    }
    return false
  }}
}

test('a flying boat fills its tanks on the lake and puts flames out',()=>{
  const {arena,fire,air,run}=country()
  fire.ignite({x:-620,y:0,z:-1650},8)
  const [a]=air.fleet
  let touched=false,least=Infinity
  run(260,()=>{
    if(!a.out)return false
    const {p}=a.craft,ground=heightAt(p.x,p.z)
    touched||=a.touching&&ground<WATER
    if(ground>WATER)least=Math.min(least,p.y-2.9-ground)
    return a.phase==='home'
  })
  assert.ok(touched,'it skims over the water')
  assert.ok(least>1.5,'and never touches the hills: '+least.toFixed(1))
  assert.ok(arena.events.some(e=>e.kind==='waterDrop'),'it lets the water go')
  assert.ok(fire.saved>12,'on flames: '+fire.saved+' squares')
  assert.ok(ID.x===0&&ID.y===0&&ID.z===0&&ID.w===1,'and its propellers turn nothing else in the world')
})

test('one run over the lake or the bay fills the tanks, from whichever side it comes',()=>{
  const {fire,air,run}=country({boat:Infinity}),[a]=air.fleet
  fire.ignite({x:-620,y:0,z:-1650},8)
  run(8)
  for(const course of air.waters())for(const x of [-1450,1450]){
    a.start(x,-420,course)
    let least=Infinity,empty=0
    // It may go around once more to find its line, but never cross the water in vain.
    for(let i=0;i<200*60&&a.phase==='scoop';i++){
      const across=a.lined&&a.along()>course.long-2
      a.step(STEP)
      if(across&&a.phase==='scoop'&&!a.lined)empty++
      const {p}=a.craft,ground=heightAt(p.x,p.z)
      if(ground>WATER)least=Math.min(least,p.y-2.9-ground)
    }
    const way=`from ${x} to ${course.x},${course.z}: `
    assert.ok(!empty&&a.phase!=='scoop'&&a.load>.9,way+a.phase+' with '+a.load.toFixed(2)+', in vain '+empty)
    assert.ok(least>1.5,way+least.toFixed(1)+' m above the hills')
    a.leave()
  }
})

test('nobody flies in a storm, and nobody flies without a fire',()=>{
  const storm=country({wind:vec(17,0,-5),copter:0})
  storm.fire.ignite({x:-620,y:0,z:-1650},8)
  assert.ok(!storm.run(90,()=>storm.air.busy))
  const calm=country({copter:0})
  assert.ok(!calm.run(90,()=>calm.air.busy))
})

test('a flying boat that somebody has hit burns, breaks up and lights the wood where it falls',()=>{
  const {arena,fire,air,run}=country()
  fire.ignite({x:-620,y:0,z:-1650},8)
  const [a]=air.fleet
  assert.ok(run(120,()=>a.out&&a.phase==='scoop'&&a.craft.p.x>-1200))
  const {craft}=a,before=fire.burning
  craft.active=true
  run(.1)
  assert.equal(a.phase,'lost')
  assert.ok(arena.events.some(e=>e.kind==='fire'))
  craft.p.set(-700,heightAt(-700,-1700)+1,-1700)
  craft.thrown=0
  run(.1)
  assert.equal(a.phase,'gone')
  assert.equal(arena.rubble.length,4)
  assert.ok(arena.objects.indexOf(craft)<0)
  assert.ok(arena.events.some(e=>e.kind==='planeCrash'))
  assert.ok(fire.burning>before)
})

test('the helicopter fills its bucket, carries it to the flames and empties it there',()=>{
  const {arena,fire,air,run}=country({boat:Infinity,copter:0})
  fire.ignite({x:-620,y:0,z:-1650},8)
  const {copter}=air
  let dipped=false
  assert.ok(run(200,()=>{dipped||=copter.touching&&copter.load>.5;return fire.saved>2}),'it puts something out')
  assert.ok(dipped,'after it has filled the bucket in the lake')
  const drop=arena.events.find(e=>e.kind==='waterDrop')
  assert.ok(drop&&drop.p.y>heightAt(drop.p.x,drop.p.z)+5,'from above')
  assert.ok(Math.abs(copter.craft.bucket.p.length()-17)<.1,'and the line keeps its length')
})

test('fire engines see a forest fire beside a street and put out what they spray',()=>{
  const {arena,fire,run}=country({boat:Infinity})
  arena.fx={fires:[]}
  const calls=[]
  arena.response={event:(kind,p)=>calls.push([kind,p])}
  fire.front.open()
  fire.watch.crews.survey()
  const {near}=fire.watch.crews,{land}=fire
  const k=near.findIndex((v,n)=>v&&land.kind(n)>0&&land.kind(n)<5)
  assert.ok(k>=0,'there is something to burn beside a street')
  fire.catch(k)
  run(6)
  assert.ok(arena.fx.fires.length>0&&arena.fx.fires.every(f=>f.wild&&f.life===9))
  assert.ok(calls.length>0,'somebody calls the brigade')
  // What four hoses take in ten seconds.
  run(12,()=>{for(const f of arena.fx.fires)f.life-=.08;return false})
  assert.ok(fire.hosed>0)
  fire.dispose()
  assert.equal(arena.fx.fires.length,0)
})
