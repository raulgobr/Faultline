import {test} from 'node:test'
import assert from 'node:assert/strict'
import {inLegend} from '../src/map-legend.js'
import {gone,lossOf} from '../src/map-marks.js'
import {fixedPlaces} from '../src/map-places.js'
import {views} from '../src/map-view.js'

const at=(x,z)=>({p:{x,y:0,z}})
test('the legend names what is in the picture, and nothing that is elsewhere or gone',()=>{
  const unit=(kind,x,z,more)=>({kind,hp:50,...at(x,z),...more})
  const arena={bridges:[],response:{units:[unit('patrol',0,40),unit('tank',-700,-400),unit('engine',900,0,{hp:0}),unit('apc',20,20,{aboard:{}})]},
    airtraffic:{planes:[{...at(0,1344)}]},landings:[at(60,300)],fx:{fires:[at(-20,-20)]},reactor:{state:'alarm',...at(590,-430)}}
  const places=[{kind:'petrol',x:-85,z:191},{kind:'ride',ride:{},x:-700,z:-380}]
  const names=['you','police','army','crew','boat','fire','plane','petrol','ride','reactor','bridge','flood','dark','walker','tornado','burnt','ambulance']
  const seen=region=>names.filter(name=>inLegend(name,{arena,view:views[region],places}))
  assert.deepEqual(seen('central'),['you','police','fire','petrol'])
  assert.deepEqual(seen('fort'),['you','army','ride'])
  assert.deepEqual(seen('power'),['you','reactor'])
  assert.deepEqual(seen('overview'),['you','police','army','boat','fire','plane','petrol','ride','reactor'])
  arena.reactor.state='running'
  assert.ok(!inLegend('reactor',{arena,view:views.power,places}))
  assert.ok(!inLegend('something else',{arena,view:views.overview,places}))
})

test('a runway with something on it is crossed out, and a lookout has one name',()=>{
  let blocked='north'
  const arena={city:{areas:[{}],places:[{name:'FIRE WATCH',kind:'landmark',x:-888,z:-1333,area:'pinewood'},
    {name:'Highmoor',kind:'crowd',x:56,z:-1430,area:'highmoor'}]},airfield:{runwayClear:id=>id===blocked?{why:'wreck',x:0,z:0}:null}}
  const places=fixedPlaces(arena),runways=places.filter(a=>a.kind==='strip')
  assert.deepEqual(runways.map(a=>[a.name,gone(a)]),[['Runway 09L/27R',true],['Runway 09R/27L',false]])
  assert.equal(lossOf(runways[0]),'Closed')
  blocked=''
  assert.ok(!runways.some(gone))
  // Without Cinder Point a petrol station still stands, but there is nothing in it.
  assert.deepEqual([{},{dry:true},{alive:false,dry:true}].map(station=>lossOf({station})),['','Dry','Destroyed'])
  assert.deepEqual(places.filter(a=>Math.hypot(a.x+888,a.z+1333)<40).map(a=>a.name),['Fire Watch'])
  // The village has a button of its own.
  assert.ok(!places.some(a=>a.name==='Highmoor'))
})
