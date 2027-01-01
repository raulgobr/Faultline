import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {comparison} from '../scripts/compare.mjs'

const old=()=>JSON.parse(readFileSync(new URL('../reports/Faultline-0.16.0.json',import.meta.url),'utf8'))
const scenes=['street','collapse','fight','forest','airport']
function fixture({districts=1,perMinute=100,pass=true}={}){
  const phases=Object.fromEntries(scenes.map(name=>[name,{fps:55}]))
  phases.collapse.floors=39
  return {version:'v',play:{firefox:{browser:'Firefox',pass,phases}},
    players:{v:[{who:'novice',seed:1,seconds:180,stars:[[20,1]],perMinute,districts,cuts:4}]}}
}

test('the report of 0.16.0 still counts, and what nobody measured then stays open',()=>{
  const lines=comparison(old(),fixture())
  assert.equal(lines.length,4)
  assert.match(lines[1],/1497 → 100/)
  assert.match(lines[2],/– → 1 \(4 lines cut\)/)
  assert.match(lines[3],/60\/44\/58\/–\/– → 55\/55\/55\/55\/55 \(unequal conditions: .*by rate\.mjs.*floors 92 → 39\)/)
})
test('two builds under the same conditions are compared without a warning, unless the collapse differs',()=>{
  const before=fixture(),after=fixture({districts:2,perMinute:200})
  assert.deepEqual(comparison(before,after).slice(1),['Career points/min · 100 → 200',
    'Districts down after three minutes · 1 (4 lines cut) → 2 (4 lines cut)',
    'Firefox FPS (street/collapse/fight/forest/airport) · 55/55/55/55/55 → 55/55/55/55/55'])
  after.play.firefox.phases.collapse.floors=92
  assert.match(comparison(before,after)[3],/collapse floors 39 → 92/)
})
test('a failed play or one without the five scenes gives no comparison',()=>{
  assert.throws(()=>comparison(old(),fixture({pass:false})),/passing Firefox/)
  const short=fixture()
  delete short.play.firefox.phases.forest
  assert.throws(()=>comparison(old(),short),/Incomplete/)
})
