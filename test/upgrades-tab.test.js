import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {createUI} from '../src/ui.js'
import {Career,careerKey} from '../src/game/career.js'
import {UPGRADES,createUpgrades} from '../src/game/upgrades.js'
import {vec} from '../src/game/common.js'

// The real page with the real console and its Upgrades tab open. `disk` is what the
// storage holds, `city` says whether a run is going on behind it.
function open(t,{disk={},city=true}={}){
  const page=openPage(t),heard=[],emitted=[]
  // The console passes the focus only to what has a size.
  Object.getPrototypeOf(page.body).getBoundingClientRect=function(){return {left:0,top:0,right:9,bottom:9,width:this.shown?9:0,height:this.shown?9:0}}
  localStorage.setItem(careerKey,JSON.stringify(disk))
  const ui=createUI({size:()=>({width:1879,height:922}),sound:name=>heard.push(name)})
  const career=new Career(localStorage),player=city?{eye:vec(1,2,3)}:null
  const arena=city?{career,score:{total:0},emit:(type,p,size,dir,data)=>emitted.push({type,p,data})}:null
  if(city)arena.perks=createUpgrades(arena,player)
  ui.show(city?'pause':'menu')
  ui.openPage('upgrades',{arena,player,career,ui,menu:true,close(){}})
  const body=page.querySelector('[data-part="upgrades"]')
  const at=id=>body.querySelector(`[data-id="${id}"]`)
  const card=id=>body.querySelectorAll('.tab-card').find(node=>node.querySelector('h4').textContent.trim()===UPGRADES.find(u=>u.id===id).name)
  return {page,career,arena,emitted,heard,body,at,card,
    balance:()=>page.getElementById('console-points').textContent,
    lit:id=>card(id).querySelectorAll('.on').filter(node=>node.tagName==='I').length}
}
const upgrade=id=>UPGRADES.find(u=>u.id===id)
const SEVEN={seven:1}     // these upgrades are the new ones, see career.js

test('each of the seven cards shows three steps, what the next one brings, its price and its deed',t=>{
  const {body,card,at,balance,lit}=open(t,{disk:{points:61000,owned:{...SEVEN,impulse:2,well:2,armor:3},deeds:{well:1}}})
  assert.equal(balance(),'61,000 points')
  assert.equal(body.querySelectorAll('.tab-card').length,7)
  for(const u of UPGRADES){
    const text=card(u.id).textContent
    assert.ok(card(u.id).querySelector('svg')&&!/undefined|NaN|null/.test(text),text)
    assert.equal(card(u.id).querySelectorAll('i').length,3)
  }
  const flight=card('flight').textContent
  for(const part of ['Step 1: '+upgrade('flight').steps[0].text,'5,000','Step 3 needs a deed: '+upgrade('flight').deed])assert.ok(flight.includes(part),part)
  // Points are not enough for a third step, and with its deed they are.
  assert.equal(card('impulse').querySelector('.tab-button').textContent,'Deed first')
  assert.ok(!at('buy-impulse')&&at('buy-well')&&card('well').textContent.includes('✓ Deed done'))
  assert.deepEqual([lit('impulse'),lit('armor'),card('armor').querySelector('.tab-button').textContent],[2,3,'Complete'])
})

test('what is too expensive cannot be bought and says how many points are missing',t=>{
  const {at,career,emitted}=open(t,{disk:{points:5100,owned:{...SEVEN,impulse:1}}})
  assert.equal(at('buy-impulse').textContent.replace('\u00a0',' '),'14,900 missing')
  assert.ok(at('buy-impulse').attributes.has('disabled')&&!at('buy-well').attributes.has('disabled'))
  // A script or a slow click may still get through to it.
  at('buy-impulse').onclick()
  assert.deepEqual([career.points,career.owned,emitted],[5100,{impulse:1},[]])
})

test('a purchase counts at once in the running city, and pressing on never buys on another card',t=>{
  let now=5000
  t.mock.method(performance,'now',()=>now)
  const {at,arena,career,emitted,balance,lit}=open(t,{disk:{points:30007}})
  arena.perks.refresh()
  at('buy-impulse').focus()
  at('buy-impulse').click()
  assert.deepEqual([arena.perks.blast,balance(),lit('impulse')],[1.14,'25,007 points',1])
  assert.deepEqual([emitted.length,emitted[0].type,emitted[0].data],[1,'upgrade',{id:'impulse',level:1}])
  at('buy-impulse').click()
  assert.deepEqual([arena.perks.blast,career.points],[1.3,5007])
  now+=200
  at('buy-well').click()
  assert.equal(career.level('well'),0)
  now+=1000
  at('buy-well').click()
  assert.deepEqual([career.level('well'),career.points],[1,7])
})

test('the page says once what the old upgrades have brought back',t=>{
  t.mock.method(performance,'now',()=>1e6)
  const {body,at}=open(t,{city:false,disk:{points:10,owned:{meteor:1}}})
  assert.ok(body.textContent.includes('The 10,000 points that you had spent are back'))
  at('buy-flight').click()
  assert.ok(!body.textContent.includes('are back'))
})

test('a career is deleted by a second click after a pause, never by a double click or a held key',t=>{
  let now=5000
  t.mock.method(performance,'now',()=>now)
  const {at,career,arena,balance}=open(t,{disk:{points:700,owned:{...SEVEN,armor:2},missions:{pier:{medal:3,best:9,done:2}}}})
  arena.perks.refresh()
  const click=after=>{now+=after;at('reset').click()}
  click(0)
  // The keyboard repeats Enter after half a second, then 30 times a second.
  click(500)
  for(let i=0;i<90;i++)click(33)
  assert.equal(career.level('armor'),2)
  assert.ok(at('reset').textContent!=='Reset career')
  click(1200)
  assert.deepEqual([career.points,career.owned,career.missions,arena.perks.armor],[0,{},{},1])
  assert.equal(balance(),'0 points')
  assert.equal(at('reset').textContent,'Reset career','and it asks again next time')
})

test('a purchase in another tab of the browser shows here, but nothing is drawn once the console is closed',t=>{
  const {page,career,body,lit,balance}=open(t,{disk:{points:6000}})
  const other=new Career(localStorage)
  assert.ok(other.buy('impulse',5000))
  career.refresh()
  assert.equal(lit('impulse'),1)
  assert.equal(balance(),'1,000 points')
  page.getElementById('console-close').click()
  career.refresh()
  assert.equal(body.textContent,'')
  assert.equal(career.watchers.size,0)
})

test('the button that deletes a career never gets the focus by itself',async t=>{
  const {at,page,career}=open(t,{disk:{points:500,missions:{pier:{medal:3,best:9,done:2}}}})
  assert.equal(page.activeElement.id,'tab-career','there is nothing to choose yet')
  at('reset').focus()
  await new Promise(done=>setTimeout(done,5))
  assert.ok(!at('reset').attributes.has('disabled'),'but it can be reached')
  // Somebody buys and spends in another tab, and this page is drawn again.
  page.activeElement=at('buy-well')
  career.refresh()
  assert.ok(page.activeElement!==at('reset'))
})
