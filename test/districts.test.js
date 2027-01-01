import test from 'node:test'
import assert from 'node:assert/strict'
import {Districts} from '../src/game/districts.js'
import {DISTRICTS} from '../src/game/districts-list.js'
import {AREAS} from '../src/game/world.js'

const city=()=>{
  const heard=[],arena={time:5,areas:AREAS,city:{expanded:true},emit:(kind,p,size,dir,obj)=>heard.push([kind,obj.id??obj.district.id])}
  return {arena,heard,districts:new Districts(arena,null)}
}
test('the city has 18 districts, and each falls with more than half of its lines',()=>{
  const {districts}=city()
  assert.equal(districts.list.length,18)
  for(const {id,lines,needs} of DISTRICTS)assert.equal(needs,Math.floor(lines.length/2)+1,id)
})
test('a cut line comes back, a dead one does not, and a fallen district stays down',()=>{
  const {districts,heard}=city(),docks=districts.of('docks')
  assert.equal(districts.cut('docks','power',{x:-600,z:0}),true)
  assert.equal(districts.cut('docks','power'),false)
  assert.equal(districts.left(docks),1)
  assert.equal(districts.mend('docks','power'),true)
  districts.cut('docks','power',null,true)
  assert.equal(districts.mend('docks','power'),false)
  districts.cut('docks','roads')
  assert.equal(docks.down,true)
  assert.equal(districts.mend('docks','roads'),false)
  assert.equal(districts.down,1)
  assert.equal(heard.map(([kind])=>kind).join(),'lineCut,lineBack,lineCut,lineCut,districtDown')
})
test('its heart or half of its floors take a district down as well',()=>{
  const {districts}=city(),fort=districts.of('fort'),pier=districts.of('pier')
  districts.cut('fort','command',null,true)
  assert.equal(fort.why,'heart')
  pier.floors=10
  districts.raze(pier,4)
  assert.equal(pier.down,false)
  districts.raze(pier,5)
  assert.equal(pier.why,'floors')
})
test('a place belongs to its district, and over the water to the nearest one',()=>{
  const {districts}=city()
  assert.equal(districts.at(0,0).id,'central')
  assert.equal(districts.at(50,-600).id,'north')
  assert.equal(districts.at(-640,0).id,'docks')
  assert.equal(districts.at(-350,0),null)
  assert.ok(districts.near(-350,0))
  assert.equal(districts.hides({x:0,z:0}),false)
})
