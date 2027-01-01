import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {CraterMap} from '../src/game/crater-map.js'
import {CraterMesh} from '../src/game/crater-mesh.js'
import {quat,vec} from '../src/game/common.js'
import {heightAt} from '../src/game/terrain.js'
import {groundUnder} from '../src/game/terrain-contact.js'
import {MOOR_ROAD} from '../src/game/world.js'
import {slope} from './helpers/hills.js'

await Physics.ready()
const DOWN=vec(0,-1,0)
// Every step without a shot, unless told otherwise.
const idle={origin:vec(0,90,0),dir:DOWN,weapon:0,fire:false,rate:1}
function hills(t){
  const events=[],arena=new Arena('free',(kind,p,s)=>{if(events.length<20000)events.push({kind,p:p?.clone(),s})},false,{areas:[]})
  t.after(()=>arena.dispose())
  return {arena,events,run:(n,tools=idle)=>{for(let i=0;i<n;i++)arena.step(1/60,tools)}}
}
const stone=(x,y,z,size=1)=>({kind:'rubble',active:true,rubble:true,p:vec(x,y,z),q:quat(),s:vec(size,size*.7,size*.9),
  parts:[{p:vec(),q:quat(),s:vec(size,size*.7,size*.9),mat:0,color:0x888888,shape:'box'}]})

test('a meteor tears a bowl into a hillside, for the eye as well as for the solver',t=>{
  const {arena,events,run}=hills(t),s=slope(18,30,{up:24,down:24}),far=heightAt(s.x+40,s.z+40)
  run(2,{...idle,origin:vec(s.x,s.y+60,s.z),weapon:3,fire:true})
  run(170)
  assert.ok(arena.craters.list.length>0&&events.some(e=>e.kind==='excavate'),'no bowl')
  assert.ok(groundUnder(arena,s.x,s.z)<s.y-1.8,'only '+(s.y-groundUnder(arena,s.x,s.z)).toFixed(1)+' m deep')
  assert.equal(groundUnder(arena,s.x+40,s.z+40),far)
  let worst=0
  for(let i=0;i<900;i++){
    const x=s.x-22+(i%30)*1.51,z=s.z-22+Math.floor(i/30)*1.49,y=groundUnder(arena,x,z)
    const hit=arena.physics.ray(vec(x,y+30,z),DOWN,60,null,true)
    assert.ok(hit,'a hole in the world at '+x.toFixed(0)+', '+z.toFixed(0))
    if(hit.obj?.kind==='ground')worst=Math.max(worst,Math.abs(hit.p.y-y))
  }
  assert.ok(worst<.02,'the solver is '+worst.toFixed(2)+' m off')
  // The picture leaves the country out where the bowl is, and only there.
  const mesh=new CraterMesh()
  mesh.update(arena.craters)
  assert.ok(mesh.surface.shapes.get('earth').count>100)
  assert.ok(mesh.covers(s.x,s.z)&&!mesh.covers(s.x+40,s.z+40))
})

test('the map of what was dug up reaches over the whole world, and no two squares share a page',()=>{
  const map=new CraterMap(),seen=new Set()
  for(const [i,j] of [[-94,-150],[93,-150],[-94,-36],[93,-36],[0,0],[-64,-76],[63,51],[10,93],[-94,93],[93,93]]){
    const at=map.open(i,j)
    assert.ok(at>=0&&!seen.has(at),i+','+j)
    seen.add(at)
  }
  for(const [i,j] of [[-94,-149],[5,5]])assert.equal(map.pageOf(i,j),-1)
})

test('whatever falls on a slope stays above it, and comes to rest',t=>{
  const {arena,run}=hills(t),s=slope(9,15,{up:20,down:30}),list=[]
  for(let i=0;i<9;i++){
    const o=stone(s.x+(i%3)*2.4-2.4,s.y+5+i*1.3,s.z+Math.floor(i/3)*2.4-2.4,.8+i*.09)
    // One of them comes down as fast as anything does.
    arena.addRubble(o,vec(i-4,i===8?-110:-14,3-i*.7))
    list.push(o)
  }
  const fast=list[8]
  let deep=0
  for(let i=0;i<900;i++){
    run(1)
    for(const o of list)if(o.body)deep=Math.max(deep,groundUnder(arena,o.p.x,o.p.z)-o.p.y)
  }
  assert.ok(deep<.35,'one sank '+deep.toFixed(2)+' m into the hill')
  assert.ok(!fast.body||fast.p.y>groundUnder(arena,fast.p.x,fast.p.z)-.1)
  const awake=list.filter(o=>o.body&&!o.body.isSleeping()).length
  assert.ok(awake<=1,awake+' of 9 still move after 15 seconds')
})

test('shots at a hillside hit it where it stands',t=>{
  const {arena,events,run}=hills(t),s=slope(22,34,{low:40,up:16,down:30})
  const origin=vec(s.x-s.way.x*26,s.y+6,s.z-s.way.z*26),dir=vec(s.x,s.y,s.z).sub(origin).normalize()
  const off=()=>{
    let worst=0
    for(const e of events)if(e.p&&/blast|bulletHit|chip|spark|dust|impact|scorch/.test(e.kind))worst=Math.max(worst,Math.abs(e.p.y-groundUnder(arena,e.p.x,e.p.z)))
    return worst
  }
  run(40,{...idle,origin,dir,weapon:4,fire:true})
  run(30,{...idle,origin,dir})
  const rounds=events.length
  assert.ok(rounds>5&&off()<1.5,rounds+' events, up to '+off().toFixed(1)+' m from the ground')
  events.length=0
  run(1,{...idle,origin,dir,weapon:0,fire:true})
  run(40,{...idle,origin,dir})
  const blast=events.find(e=>e.kind==='blast')
  assert.ok(blast&&Math.hypot(blast.p.x-s.x,blast.p.z-s.z)<4&&off()<3,'the bolt went off '+(blast?off().toFixed(1)+' m from the ground':'nowhere'))
})

test('a hit beside a country road leaves the ground under its verge',t=>{
  const {arena}=hills(t),{right,top,bottom}=MOOR_ROAD,z=(top+bottom)/2,x=right+9
  assert.ok(arena.craters.hit(vec(x,heightAt(x,z),z),8,true),'nothing was dug up')
  for(const out of [.5,2,4,6])assert.equal(groundUnder(arena,right+out,z),heightAt(right+out,z),out+' m beside the road')
  assert.ok(groundUnder(arena,x,z)<heightAt(x,z)-1,'no bowl beyond it')
})
