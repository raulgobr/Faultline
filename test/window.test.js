import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {openPage} from './helpers/page.js'
import {createUI} from '../src/ui.js'
import {CityMap} from '../src/map.js'
import {rowsOf} from '../src/stats.js'
import {Career} from '../src/game/career.js'
import {Districts} from '../src/game/districts.js'
import {Score} from '../src/game/score.js'
import {AREAS} from '../src/game/world.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {createBridge} from '../src/game/bridge-model.js'
import {crossings} from '../src/game/navigation.js'
import {isOffered,pageNamed} from '../src/window-tabs.js'

await Physics.ready()

// Both halves of the window on the real page, over a flat city with its 18 districts. In the
// game main.js turns the pages. Here `said` notes what it would be asked for.
function open(t){
  const page=openPage(t),keys=[],said=[],jumps=[],$=id=>page.getElementById(id),say=name=>(...a)=>{said.push([name,...a].join(' '))}
  window.addEventListener=(type,fn)=>{if(type==='keydown')keys.push(fn)}
  const physics=new Physics(),player=new Player(),career=new Career(null)
  t.after(()=>physics.dispose())
  physics.expandHarbor()
  const city={expanded:true,towers:[],parks:[],props:[],landmarks:[],fixed:[],structures:[],places:[],bridges:crossings.map(c=>createBridge(c.k,c.road))}
  const arena={physics,city,bridges:city.bridges,areas:AREAS,score:new Score('free'),time:0,ruins:[],cars:[],falling:[],revision:0,ruinRevision:0,emit(){}}
  arena.districts=new Districts(arena,player)
  player.eye.set(3,66,96)
  Object.assign($('island'),{width:1200,height:1200,clientWidth:797})
  const ui=createUI({sound(){},size:()=>({width:1879,height:922})})
  const map=new CityMap({career,close:say('close'),turn:say('turn'),jump:target=>jumps.push(target)})
  const context={arena,player,career,ui,close:say('close'),turn:say('turn')}
  const press=(code,more={})=>{
    const event={code,key:code,target:page.activeElement,heard:true,preventDefault(){},stopImmediatePropagation(){this.heard=false},...more}
    for(const fn of keys)if(event.heard)fn(event)
  }
  const heads=['city-map','console'].map(id=>$(id).querySelector('.window-head'))
  const offered=head=>head.querySelectorAll('[data-page]').filter(tab=>!tab.hidden).map(tab=>tab.dataset.page)
  return {page,$,ui,map,arena,player,career,context,said,jumps,press,heads,offered}
}

test('both halves have the same head: three pages, in the free sandbox a fourth, on the title page only the career',t=>{
  const {ui,map,arena,player,context,heads,offered}=open(t),words=head=>head.querySelectorAll('button').map(b=>b.textContent.trim())
  assert.deepEqual(words(heads[0]),words(heads[1]))
  for(const [mode,pages] of [['free',['map','career','statistics']],['sandbox',['map','career','statistics','sandbox']]]){
    arena.score.mode=mode
    map.show(arena,player)
    ui.openPage('career',context)
    assert.deepEqual(heads.map(offered),[pages,pages])
    assert.deepEqual(heads.map(head=>head.querySelector('[aria-selected="true"]').dataset.page),['map','career'])
    assert.equal(heads[0].querySelector('.window-points').textContent,heads[1].querySelector('.window-points').textContent)
  }
  ui.openPage('sandbox',{...context,arena:null,player:null,menu:true})
  assert.deepEqual(offered(heads[1]),['career'])
})

test('Tab and Esc close the window on every page, a held key does nothing, and the old keys find their page',t=>{
  const {$,ui,map,arena,player,context,said,press}=open(t),heard=()=>said.splice(0).join()
  // The map is only ever open while the city goes on. On a menu the letters belong to ui.js.
  ui.show('playing',arena.score)
  map.show(arena,player)
  press('Tab',{repeat:true})
  assert.equal(heard(),'')
  for(const code of ['Tab','Escape','KeyM','KeyO','KeyI','KeyB'])press(code)
  assert.equal(heard(),'close,close,close,turn career,turn career,turn statistics')
  map.hide()
  for(const code of ['Tab','Escape','KeyI']){
    ui.openPage('career',context)
    press(code,{repeat:true})
    assert.ok($('console').open,code+' is still held from before')
    press(code)
    assert.ok(!$('console').open&&heard()==='close',code)
  }
  ui.openPage('career',context)
  for(const code of ['KeyM','KeyB','KeyU'])press(code)
  assert.equal(heard(),'turn map,turn statistics','the switches are not for this run')
})

test('the career page has the upgrades, the operations, the records and the gifts, and hears nothing more once it is closed',t=>{
  const {$,ui,career,context}=open(t)
  career.records={districts:7,floors:1874}
  ui.openPage('career',context)
  const parts=$('console-body').querySelectorAll('.tab-part')
  assert.deepEqual(parts.map(part=>part.dataset.part),['upgrades','missions','records','gifts'])
  assert.equal($('console-body').querySelectorAll('h2').length,4)
  assert.deepEqual(parts[2].querySelectorAll('dd').map(node=>node.textContent),['7','0','1,874','0','0','0','0','0'])
  // What he has comes first, then what is still to be had.
  const gifts=parts[3].querySelectorAll('[data-gift]')
  assert.equal(gifts.length,18)
  assert.ok(gifts.every(node=>node.classList.contains('locked')))
  assert.ok(career.watchers.size>0)
  ui.navigate('back')
  career.refresh()
  assert.equal(career.watchers.size,0)
})

test('the statistics are eight rows about this run, and a city without districts and haul has them too',t=>{
  const {$,ui,arena,context}=open(t),{score,districts}=arena
  districts.cut('pier','power')
  districts.cut('pier','roads')
  Object.assign(score.counts,{tower:14,floors:213,bridge:3,tank:4,truck:6,helicopter:1,patrol:9,traffic:87})
  Object.assign(score,{bestChain:5,evacuated:31})
  arena.haul={most:17480}
  assert.deepEqual(rowsOf(arena).map(({id,value})=>id+' '+value),
    ['districts 1','buildings 14','floors 213','chain 5','bridges 3','army 11','out 31','best 17480'])
  ui.openPage('statistics',context)
  assert.deepEqual($('console-body').querySelectorAll('dd').map(node=>node.textContent),['1 of 18','14','213','5','3','11','31','17,480'])
  arena.districts=arena.haul=null
  assert.ok(rowsOf(arena).every(({value})=>Number.isFinite(value)))
})

test('the list shows what is cut and what has fallen, and a click on a district shows it on the map',t=>{
  const {page,$,map,arena,player}=open(t),{districts}=arena,row=id=>page.querySelector(`[data-map-region="${id}"]`)
  map.show(arena,player)
  assert.deepEqual(districts.list.map(d=>row(d.id).dataset.state),Array(18).fill('works'))
  districts.cut('docks','power')
  districts.cut('oldtown','power')
  districts.cut('oldtown','water')
  map.draw(arena,player,true)
  assert.deepEqual(['central','docks','oldtown'].map(id=>row(id).dataset.state),['works','cut','down'])
  assert.equal($('map-count').textContent,'1 of 18 down. Goliath comes at 9')
  for(const [id,name,advice] of [['docks','Ironside Docks',/^Cut one more line and it falls\. Hit /],['oldtown','Lantern Quarter',/Nobody looks for you here/]]){
    row(id).click()
    assert.equal(map.region,id)
    assert.equal($('map-zone').textContent,name)
    assert.match($('map-advice').textContent,advice)
  }
  // Nothing is written again while nothing has changed.
  const before=row('docks').total
  map.draw(arena,player,true)
  assert.equal(row('docks').total,before)
})

test('no name of a district covers another one with its lamps, in any window',t=>{
  const {$,map,arena,player}=open(t),{full}=map
  // As wide as the real letters, which are capitals.
  full.measureText=text=>({width:text.length*.68*Number(/ ([\d.]+)px/.exec(full.font)[1])})
  for(const size of [600,622,700,797,868]){
    $('island').clientWidth=size
    map.show(arena,player)
    const plates=map.markers.filter(m=>m.region)
    assert.equal(plates.length,18)
    for(const [i,a] of plates.entries())for(const b of plates.slice(i+1))
      assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)*.5||Math.abs(a.y-b.y)>=(a.h+b.h)*.5,`${size} px: ${a.region} and ${b.region}`)
  }
})

test('the button Plaza leads to the plaza for the price of every jump, and waits as every jump does',t=>{
  const {$,map,arena,player,jumps}=open(t),cloak=arena.cloak={hunted:true,seen:true,jumpIn:4,left:0,counting:false,player}
  player.eye.set(-700,2,300)
  map.show(arena,player)
  assert.ok($('map-plaza').disabled&&$('jump').disabled)
  map.plaza()
  assert.equal(jumps.length,0)
  cloak.jumpIn=0
  map.draw(arena,player,true)
  assert.ok(!$('map-plaza').disabled)
  $('map-plaza').click()
  assert.ok(jumps.length===1&&jumps[0].mode==='air'&&Math.hypot(jumps[0].p.x-3,jumps[0].p.z-96)<5)
})

// main.js needs a page and a graphics card. What it does with the window is cut out of it
// and played with a map and a console that only tell what becomes of them.
function desk(){
  const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),log=[],shown={}
  const cut=pattern=>source.match(pattern)[0]
  const ui={openPage(id,context){log.push(id);Object.assign(shown,context)}}
  const code=`let page='map',over=false,screen='playing'
    const arena={score:{mode:'free'}},player={},career={},mode='free',play=null,start=null
    const changeScreen=next=>{screen=next;log.push(next)},openMap=()=>log.push('map'),leaveMap=()=>log.push('go on')
    const pause=()=>screen==='playing'&&changeScreen('pause'),resume=()=>changeScreen('playing')
    ${cut(/\nfunction openPage\([^]*?\n\}/)}
    return {openPage,map:{${cut(/close:\(\)=>over[^\n]*\n[^\n]*openPage[^\n]*/)}}}`
  return {log,shown,...new Function('ui','log','isOffered','pageNamed',code)(ui,log,isOffered,pageNamed)}
}
test('Tab opens the page that was open last, and closing leads back to the game or to the pause page',()=>{
  const {log,shown,map,openPage}=desk(),heard=()=>log.splice(0).join()
  openPage()
  map.turn('career')
  assert.equal(heard(),'map,pause,career')
  shown.close()
  openPage()
  assert.equal(heard(),'playing,pause,career','the same page as before')
  // From there to the map, and the game goes on behind it.
  shown.turn('map')
  map.close()
  assert.equal(heard(),'playing,map,go on')
  // Opened over the pause page, which comes back whatever page is open by then.
  openPage('statistics')
  shown.close()
  heard()
  openPage('map',true)
  map.close()
  assert.equal(heard(),'map,pause')
  openPage('sandbox')
  assert.equal(heard(),'','there are no switches in this run')
})
