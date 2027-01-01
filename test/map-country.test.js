import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {Physics} from '../src/game/physics.js'
import {FIELD,HILLS,NATURE,SOUTH,groundAt,landAt,setLake} from '../src/game/world.js'
import {heightAt} from '../src/game/terrain.js'
import {blockName,destination,relocate} from '../src/game/navigation.js'
import {districtAt} from '../src/hud-news.js'
import {SIGHTS} from '../src/game/country-places.js'
import {Relief} from '../src/map-relief.js'
import {contours,stepOf} from '../src/map-country.js'
import {paintLines} from '../src/map-lines.js'
import {shoresOf} from '../src/map-shores.js'
import {fit,plateOf} from '../src/map-sheets.js'

await Physics.ready()
const EYE=1.735

test('travel into the open country ends with both feet on the ground',t=>{
  const arena=new Arena('free',()=>{},false,{areas:[]}),player=new Player()
  t.after(()=>arena.dispose())
  const slopes=[{name:'steep meadow',x:-300,z:-1650},{name:'ridge',x:420,z:-1900},{name:'forest',x:-900,z:-1000},{name:'foothills',x:900,z:-1500}]
  for(const a of [...SIGHTS,...slopes]){
    const {x,z}=a.step??a,target=destination(arena,x,z,'street')
    assert.equal(target?.mode,'street',a.name)
    assert.ok(relocate(arena,player,target),a.name)
    const {x:u,y,z:v}=player.eye,over=y-EYE-groundAt(u,v)
    assert.ok(landAt(u,v)&&over>-.05&&over<.45,a.name+' '+over.toFixed(2)+' m over the ground')
    assert.ok(Math.hypot(u-x,v-z)<60,a.name+' is '+Math.hypot(u-x,v-z).toFixed(0)+' m away')
  }
  // In the middle of the lake there is no ground, on a flight it is far below.
  assert.equal(destination(arena,-430,-1370,'street').mode,'air')
  const high=destination(arena,-60,-1955,'air',50)
  assert.ok(Math.abs(high.p.y-heightAt(-60,-1955)-50)<1,'flies at '+high.p.y.toFixed(0)+' m')
})

test('nobody is set down at the bottom of the lake behind the dam',t=>{
  const arena=new Arena('free',()=>{},false,{areas:[]}),lake=(x,z)=>Math.hypot(x-505,z+1480)<130&&groundAt(x,z)<26?26:-Infinity
  t.after(()=>{setLake(null);arena.dispose()})
  setLake(lake)
  const shore=destination(arena,505,-1480,'street')
  assert.ok(shore&&lake(shore.p.x,shore.p.z)<shore.p.y-EYE+.61,'stands at '+shore.p.y.toFixed(1)+' m')
  assert.ok(destination(arena,505,-1480,'air',4).p.y>=30-1e-6)
  // Without water the bed is ground like any other.
  setLake(null)
  assert.ok(destination(arena,505,-1480,'street').p.y<12)
})

test('the open country has names: what grows there and the sight or region around it',()=>{
  assert.deepEqual(blockName(-60,-1955),{block:'Snowfield',zone:'Highmoor Summit'})
  assert.deepEqual(blockName(-430,-1370),{block:'Water',zone:'Larch Lake'})
  assert.equal(blockName(-1000,-900).zone,'West Woods')
  assert.equal(blockName(0,1360).zone,'The Runways')
  // The sign that greets whoever arrives knows them too.
  for(const [x,z,name] of [[-60,-1955,'Highmoor Summit'],[-430,-1370,'Larch Lake'],[-1000,-900,'West Woods'],[80,-1450,'Highmoor'],[0,1064,'The Runways'],[1176,0,'Meridian'],
    [505,-1480,'Stillwater Reservoir'],[-350,-300,''],[56,-600,'Northbank']])assert.equal(districtAt(x,z),name)
  assert.match(blockName(168,-1240).zone,/ Road$/)
  // There are more columns along the runways than letters.
  assert.match(blockName(900,1300).block,/^R-A[A-J]\d$/)
  // The sea is still the sea.
  assert.equal(blockName(-350,-300).zone,'Open water')
})

test('contour lines run where the land has their height, and footpaths show only from close by',()=>{
  const box={left:-240,right:120,top:-2050,bottom:-1800},levels=new Set()
  let wrong=0,count=0
  contours(box,10,20,(x0,z0,x1,z1,level)=>{
    count++
    levels.add(level)
    for(const [x,z] of [[x0,z0],[x1,z1]])if(Math.abs(heightAt(x,z)-level)>4)wrong++
  })
  assert.ok(count>200&&levels.size>8,count+' pieces of '+levels.size+' heights')
  assert.ok(wrong<count*.03,wrong+' of '+count+' lie beside their height')
  assert.ok([...levels].every(a=>a%20===0))
  assert.ok(stepOf(.2)>stepOf(1)&&stepOf(1)>stepOf(5))
  const dashed=(area,scale)=>{
    let dash=[],lines=0
    const own={setLineDash:list=>dash=list,restore:()=>dash=[],stroke:()=>{if(dash.length)lines++}}
    paintLines(new Proxy(own,{get:(to,key)=>to[key]??(()=>{}),set:()=>true}),area,scale)
    return lines
  }
  // The way from Highmoor to the summit, and the bay, where nobody walks.
  assert.ok(dashed(box,2)>0)
  assert.equal(dashed(box,.22),0)
  assert.equal(dashed({left:-240,right:120,top:-560,bottom:-300},2),0)
})

test('the picture of the relief is worked out in slices, what is looked at first',t=>{
  openPage(t)
  const relief=new Relief(),view={left:-160,right:40,top:-2060,bottom:-1860},heard=[]
  let rows=0,clock=0
  const row=relief.row.bind(relief)
  relief.row=job=>{rows++;row(job)}
  // Every look at the clock costs half a millisecond here.
  t.mock.method(performance,'now',()=>clock+=.5)
  const work=time=>relief.work(clock+time,view,2,box=>heard.push(box))
  // A picture without any time to spare does nothing, one with a little does a little.
  assert.equal(work(0),false)
  assert.equal(rows,0)
  assert.equal(work(3),false)
  assert.ok(rows>0&&rows<=6,rows+' rows in 3 ms')
  for(let i=0;i<4000&&!relief.rough;i++)work(8)
  assert.ok(relief.rough&&heard[0].left===NATURE.left&&heard[0].right===NATURE.right,'all of it is there, if only coarse')
  // From here on the pieces in the view come first.
  while(heard.length<4)work(8)
  for(const b of heard.slice(1,4))assert.ok(b.left<view.right&&b.right>view.left&&b.top<view.bottom&&b.bottom>view.top)
})

test('a land has its quay only where there is water beyond',()=>{
  // The runways join the terminals in the north and reach the sea in the south.
  assert.ok(!shoresOf(FIELD).some(a=>a.axis===1&&a.at===FIELD.top))
  assert.ok(shoresOf(FIELD).some(a=>a.axis===1&&a.at===FIELD.bottom&&a.to-a.from>1500))
  // Fernhill has become a part of the hills: meadows behind it, the channel before it.
  assert.ok(!shoresOf(HILLS).some(a=>a.axis===1&&a.at===HILLS.top&&a.to-a.from>300))
  assert.ok(shoresOf(SOUTH).some(a=>a.at===SOUTH.top))
})

test('the radar keeps only a window of the runways, which follows the player',t=>{
  openPage(t)
  const around=(x,z)=>({left:x-67,right:x+67,top:z-67,bottom:z+67}),sheet=plateOf(FIELD,around(-700,1300))
  assert.ok(sheet.w<=700&&sheet.w*sheet.h<FIELD.right*4*400,'a plate of '+sheet.w+' by '+sheet.h+' m')
  assert.ok(sheet.left<-767&&sheet.right>-633)
  const {left}=sheet
  fit(sheet,around(-690,1300))
  assert.equal(sheet.left,left)
  fit(sheet,around(500,1300))
  assert.ok(sheet.left<433&&sheet.right>567)
})
