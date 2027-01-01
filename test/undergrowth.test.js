import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Quaternion} from 'three'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {heightAt,terrainGrid,CELL} from '../src/game/terrain.js'
import {createCover} from '../src/game/country-cover.js'
import {isKeptFree} from '../src/game/forest-place.js'
import {onTrail} from '../src/game/country-cover-trails.js'
import {Stones} from '../src/game/country-cover-solid.js'
import {lotAt} from '../src/game/country-cover-field.js'
import {TREAD} from '../src/game/country-cover-kinds.js'

await Physics.ready()
const vec=(x,y,z)=>new Vector3(x,y,z)
const start=()=>{
  let cover=null
  const arena=new Arena('free',(...a)=>cover?.event(...a),false,{areas:['pinewood']}),player={eye:vec(0,1.7,40),craft:null}
  cover=arena.cover=createCover(arena,player)
  arena.systems=[cover]
  return {arena,player,cover}
}
// The nearest thing of a kind to a place in the hills that stands free.
function find(stones,kind,x,z,fits=()=>true){
  let best=null
  stones.each(x,z,420,o=>{if(o.kind===kind&&fits(o)&&(!best||o.p.distanceToSquared(vec(x,o.p.y,z))<best.p.distanceToSquared(vec(x,best.p.y,z))))best=o})
  return best
}
const scene=eye=>({eye,facing:new Quaternion(),sx:1.2,close:24,visible:()=>true})

test('In the city nothing of the country is worked out or drawn',()=>{
  const {arena,cover}=start(),{stones}=cover
  const known=stones.cells.size
  cover.draw(scene(vec(0,1.7,40)))
  for(let n=0;n<30;n++)cover.step(1/60)
  arena.physics.ray(vec(0,20,40),vec(0,-.1,-1).normalize(),200)
  assert.ok(cover.plants.hidden&&cover.rocks.hidden)
  assert.ok(cover.batch===null&&cover.tread.data===null)
  assert.equal(stones.cells.size,known,'squares of the hills were looked up from the city')
  arena.dispose?.()
})
test('A boulder is there for a ray and for feet, and is no burden when nobody is near',()=>{
  const {arena,cover}=start(),o=find(cover.stones,'boulder',-700,-1300)
  assert.ok(o,'there is no boulder near the lake')
  assert.ok(o.collider===null)
  const from=o.p.clone().add(vec(0,14,0)),hit=arena.physics.ray(from,vec(0,-1,0),30)
  assert.ok(hit?.obj===o,'the ray went through it')
  assert.ok(arena.objects.indexOf(o)<0,'it waits outside of the lists of the arena')
  const colliders=cover.stones.held.length
  arena.time+=30
  for(let n=0;n<colliders*2+4;n++)cover.stones.step()
  assert.ok(o.collider===null,'it stays in the solver for ever')
  cover.stones.near(o.p.clone().add(vec(o.wide+1,0,0)),2)
  assert.ok(o.collider!==null,'whoever walks up to it goes through')
  arena.dispose?.()
})
test('A blast breaks the boulder beside it and throws the next one out of its bed',()=>{
  const {arena,cover}=start(),{stones}=cover,near=find(stones,'boulder',-700,-1300,o=>o.mass<20),before=arena.objects.length
  arena.blast(near.p.clone().add(vec(near.wide*.7,.4,0)),9)
  const pieces=arena.objects.slice(before).filter(a=>a.rubble&&a.parts[0].mat===near.parts[0].mat)
  assert.ok(pieces.length>=5,'it broke into '+pieces.length+' stones')
  let still=false
  stones.each(near.p.x,near.p.z,4,o=>{still||=o===near})
  assert.ok(!still,'and still lies there')
  const far=find(stones,'boulder',-700,-1300,o=>o.mass<20)
  arena.blast(far.p.clone().add(vec(far.wide*.8+6.5,.4,0)),9)
  assert.ok(far.active&&far.body&&arena.objects.includes(far),'it did not come loose')
  assert.ok(!stones.held.includes(far))
  arena.dispose?.()
})
test('No boulder or trunk lies in a pasture, on a road or a path, or where something is built',()=>{
  const stones=new Stones({physics:{}},null),count={boulder:0,log:0,bale:0},wrong=[]
  for(let z=-2380;z<-580;z+=32)for(let x=-1480;x<1480;x+=32)stones.each(x,z,0,o=>{
    count[o.kind]++
    if(o.kind==='bale'?lotAt(o.p.x,o.p.z)?.crop!=='stubble':isKeptFree(o.p.x,o.p.z)||onTrail(o.p.x,o.p.z,2))wrong.push(`${o.kind} ${o.p.x.toFixed(0)}|${o.p.z.toFixed(0)}`)
  })
  assert.equal(wrong.length,0,wrong.slice(0,6).join(', '))
  assert.ok(count.boulder>2000&&count.log>500&&count.bale>20,JSON.stringify(count))
})
test('A heavy push sets a boulder free, a light one does not',()=>{
  const {arena,cover}=start(),o=find(cover.stones,'boulder',-700,-1300),tank={kind:'tank',mass:57}
  cover.stones.solidify(o)
  arena.collision(o,tank,o.p.clone(),vec(1,0,0),2,o.hold*.5)
  assert.ok(!o.active)
  arena.collision(o,tank,o.p.clone(),vec(1,0,0),6,o.hold*2)
  assert.ok(o.active&&o.body)
  arena.dispose?.()
})
test('A boulder falls into the crater that opens below it',()=>{
  const {arena,cover}=start(),o=find(cover.stones,'boulder',-700,-1300)
  arena.emit('excavate',o.p.clone().add(vec(9,0,0)),6,vec(0,1,0))
  assert.ok(!o.active,'this one was too far away')
  arena.emit('excavate',o.p.clone().add(vec(2,0,0)),6,vec(0,1,0))
  assert.ok(o.active&&o.body,'it hangs in the air')
  arena.dispose?.()
})
test('Feet lay the grass over, but not from the air',()=>{
  const {arena,player,cover}=start(),x=-848,z=-1242,y=heightAt(x,z)
  cover.plants.hidden=false
  // On the line that he goes along. The footpaths round about are trodden already.
  const m=TREAD.size-1,at=s=>cover.tread.data[((Math.floor(z/TREAD.step)&m)*TREAD.size+(Math.floor((x+s)/TREAD.step)&m))*4+2]
  const flat=()=>{let n=0;for(let s=0;s<12;s+=.25)if(at(s)>90)n++;return n}
  for(let s=0;s<12;s++)assert.ok(!onTrail(x+s,z,3))
  player.eye.set(x,y+30,z)
  for(let n=0;n<20;n++){player.eye.x+=.3;cover.step(1/60)}
  assert.equal(flat(),0)
  for(let n=0;n<20;n++){player.eye.x+=.3;player.eye.y=heightAt(player.eye.x,z)+1.7;cover.step(1/60)}
  assert.ok(flat()>15,'no trail')
  arena.dispose?.()
})
test('Corn rustles at the legs of whoever runs through it, and not when he stands',()=>{
  const {arena,player,cover}=start(),z=-731
  cover.plants.hidden=false
  const go=pace=>{for(let n=0;n<40;n++){player.eye.x+=pace/60;player.eye.y=heightAt(player.eye.x,z)+1.7;cover.step(1/60)}return cover.wear.rustle}
  player.eye.set(650,heightAt(650,z)+1.7,z)
  const run=go(6),walk=go(2),stand=go(0)
  assert.ok(run>.8&&walk>.2&&walk<run*.6&&stand<.02,[run,walk,stand].map(v=>v.toFixed(2)).join())
  // Every kind of carpet has a sound, also those that others add.
  const {wear}=cover,seen=new Set()
  for(let x=-1400;x<1400;x+=40)for(let w=-2300;w<-600;w+=40){
    wear.heard({x,z:w},true);wear.heard({x:x+.1,z:w},true)
    assert.ok(wear.loud>=0&&wear.loud<=1,'no sound at '+x+'|'+w)
    seen.add(wear.loud.toFixed(2))
  }
  assert.ok(seen.size>6)
  arena.dispose?.()
})
test('What has burnt is black, and green again after some minutes',()=>{
  const {arena,cover}=start(),{wear}=cover,{wide,left,top}=terrainGrid(),x=-848,z=-1242
  const cells=new Uint8Array(wide*terrainGrid().deep),k=Math.round((z-top)/CELL)*wide+Math.round((x-left)/CELL)
  const fire=arena.wildfire
  arena.wildfire={cells,revision:1}
  arena.time=10
  assert.ok(wear.stale())
  assert.equal(wear.burntAt(x,z),0)
  for(const d of [0,1,-1,wide,-wide,wide+1,-wide-1,wide-1,1-wide])cells[k+d]=255
  arena.wildfire.revision=2
  arena.time=20
  assert.ok(wear.stale())
  assert.equal(wear.burntAt(x,z),1)
  assert.equal(wear.burntAt(x+80,z),0)
  arena.time=20+600
  assert.equal(wear.burntAt(x,z),2)
  arena.wildfire=fire
  arena.dispose?.()
})
