import assert from 'node:assert/strict'
import test from 'node:test'
import {country} from './helpers/animals-country.js'
import {NAMES} from '../src/game/wildlife-kinds.js'
import {wrap} from '../src/game/wildlife-land.js'
import {pose,ROW} from '../src/game/wildlife-pose.js'
import {lotAt} from '../src/game/country-cover-field.js'
import {BONE} from '../src/game/wildlife-kinds.js'

const apart=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// A herd with two stags that graze next to each other.
function rivals(){
  const c=country(),g=c.wild.groups.find(o=>o.tribe==='deer'&&o.members.filter(a=>a.kind===NAMES.indexOf('stag')).length===2),[a,b]=g.members
  c.visit(g,110)
  g.till=1e9;g.spar=0
  for(const o of [a,b]){o.x=g.x+(o===a?-4:4);o.z=g.z}
  return {...c,g,a,b}
}
test('two stags lock their antlers, push each other about and part again',()=>{
  const {live,events,g,a,b}=rivals()
  let locked=0,least=99,most=0,askew=0,from=null,pushed=0
  live(75,()=>{
    if(g.duel?.lock!==1)return
    locked++
    from??={x:g.duel.x,z:g.duel.z}
    pushed=Math.max(pushed,Math.hypot(g.duel.x-from.x,g.duel.z-from.z))
    if(locked<30)return
    const d=apart(a,b);least=Math.min(least,d);most=Math.max(most,d)
    askew=Math.max(askew,Math.abs(wrap(a.yaw-b.yaw-Math.PI)))
  })
  assert.ok(locked>60*8,`locked for ${(locked/60).toFixed()} s`)
  assert.ok(least>2.75&&most<3.55,`${least.toFixed(2)} to ${most.toFixed(2)} m apart`)
  assert.ok(askew<.3,'face to face')
  assert.ok(pushed>.4,'to and fro')
  assert.ok(!g.duel&&!a.duel&&!b.duel,'one of them gave in')
  assert.ok(events.some(e=>e.kind==='antlers')&&events.some(e=>e.obj?.voice==='bellow'))
})
test('a blast ends a duel, both run with the herd',()=>{
  const {wild,live,g,a,b}=rivals()
  live(12)
  assert.ok(g.duel)
  wild.scare({x:g.x+25,y:0,z:g.z},90,'blast')
  assert.ok(!g.duel&&!a.duel&&!b.duel)
  live(2)
  assert.ok(a.speed>4&&b.speed>4)
})
test('the fox dives on a mouse, nose first',()=>{
  const {wild,live,visit,tribe}=country(),g=tribe('fox'),[a]=g.members
  for(const o of wild.groups)if(o.tribe==='hare')o.members.forEach(h=>h.dead=true)
  visit(g,70)
  let high=0,down=0
  live(60,()=>{if(a.mood==='dive'){high=Math.max(high,a.hover);down=Math.min(down,a.tilt)}})
  assert.ok(high>.4,`${high.toFixed(2)} m high`)
  assert.ok(down<-.35,`nose down by ${down.toFixed(2)}`)
})
test('a bear stands up to look at somebody from afar',()=>{
  const {wild,player,live,tribe}=country(),g=tribe('bear'),[a]=g.members,row=new Float32Array(ROW)
  const head=()=>{pose(a,row,0,wild.ground);return row[BONE.head*8+1]-a.y}
  const before=head()
  player.eye.set(a.x+30,a.y+2,a.z)
  let high=0
  live(8,()=>{if(a.rise>.98)high=Math.max(high,head())})
  assert.ok(high>before+.75,`head at ${high.toFixed(2)} m`)
  live(25)
  assert.ok(a.rise<.02,'and down again')
})
test('no hare lives in the wheat and no deer in the maize, where nobody sees them',()=>{
  const {wild}=country()
  for(const g of wild.groups){
    const crop=lotAt(g.home.x,g.home.z)?.crop
    assert.ok(crop!=='maize'&&crop!=='sunflower',`${g.tribe} in the ${crop}`)
    if(g.tribe==='hare')assert.ok(crop!=='wheat','a hare in the wheat')
  }
  assert.equal(wild.groups.filter(g=>g.tribe==='hare').length,5)
})
