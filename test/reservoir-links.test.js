import test from 'node:test'
import assert from 'node:assert/strict'
import {seeded,vec} from '../src/game/common.js'
import {heightAt} from '../src/game/terrain.js'
import {createWildfire} from '../src/game/wildfire.js'
import {Barnfire} from '../src/game/areas/goldfield-fire.js'
import {CREST,LEVEL} from '../src/game/reservoir-plan.js'
import {WAYS} from '../src/game/reservoir-path.js'
import {onTrail} from '../src/game/country-cover-trails.js'

const STEP=1/60
// A fire in the forest above Goldfield, and a lake behind the dam or none.
function country(state){
  const events=[]
  const arena={random:seeded(5),time:0,weather:{wind:vec(2.7,0,-.76),rain:0,storm:0},viewer:vec(560,40,-1250),events,rubble:[],reservoir:{state,level:LEVEL},
    emit:(kind,p)=>events.push({kind,p}),physics:{steps:0,attach(o){o.body={setNextKinematicTranslation(){},setNextKinematicRotation(){},
      setAngvel(){},linvel:()=>vec(30,-8,0)}}},cars:[],objects:[],city:{towers:[]},award(){},addRubble(){},
    remove(o){o.body=null;const i=arena.objects.indexOf(o);if(i>=0)arena.objects.splice(i,1)}}
  const fire=createWildfire(arena,{eye:arena.viewer})
  return {arena,fire,air:fire.watch.air}
}

test('the water bomber fills its tanks behind the dam, and comes in over the crest',()=>{
  const {arena,fire,air}=country('whole'),course=air.waters().at(-1),[a]=air.fleet
  assert.equal(course.y,LEVEL)
  fire.ignite({x:500,y:0,z:-1700},8)
  a.start(506,-500,course)
  let over=Infinity,lowest=Infinity,full=0
  for(let i=0;i<60*60&&a.phase==='scoop';i++){
    arena.time+=STEP
    a.step(STEP)
    const {p}=a.craft
    if(Math.abs(p.z+1350)<6)over=Math.min(over,p.y-2.9-CREST)
    if(heightAt(p.x,p.z)>LEVEL-1)lowest=Math.min(lowest,p.y-2.9-heightAt(p.x,p.z))
    full=Math.max(full,a.load)
  }
  assert.ok(over>5&&over<30,'metres over the wall: '+over)
  assert.ok(lowest>4,'metres over the hills: '+lowest)
  assert.ok(full>.9,'its tanks: '+full)
  const splash=arena.events.find(e=>e.kind==='splash')
  assert.ok(Math.abs(splash.p.y-LEVEL)<.01,'it touches the lake and not the sea')
})

test('nobody scoops water from a lake that has run out',()=>{
  for(const state of ['cracked','running','empty'])assert.ok(country(state).air.waters().every(w=>w.y===undefined))
})

test('the wave puts out the barns and bales that stand in it, and no others',()=>{
  const fire=Object.assign(Object.create(Barnfire.prototype),{alight:[],pools:[],of:new Map()})
  for(const [x,y] of [[0,1],[0,6],[50,1]]){
    const f={m:{},p:vec(x,y,0)}
    fire.alight.push(f)
    fire.of.set(f.m,f)
  }
  fire.pools.push({p:vec(0,.2,0),until:99},{p:vec(50,.2,0),until:99})
  fire.quench(x=>x<10?2:-Infinity)
  assert.deepEqual(fire.alight.map(f=>f.p.x+' '+f.p.y),['0 6','50 1'])
  assert.equal(fire.of.size,2)
  assert.deepEqual(fire.pools.map(f=>f.until),[0,99])
})
test('nothing grows on the gravel road to the dam, from edge to edge, nor on the footpath to the crest',()=>{
  const [footpath,left,,right]=WAYS
  for(const [x,z] of footpath)assert.ok(onTrail(x,z),'plants on the footpath at '+x.toFixed(0)+'|'+z.toFixed(0))
  left.forEach(([x,z],i)=>{
    const [u,v]=right[i]
    for(let k=-2;k<=12;k++)assert.ok(onTrail(x+(u-x)*k/10,z+(v-z)*k/10),'plants on the road at '+x.toFixed(0)+'|'+z.toFixed(0))
  })
})
