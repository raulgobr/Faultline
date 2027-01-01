import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {createUI} from '../src/ui.js'
import {Career,careerKey} from '../src/game/career.js'
import {UPGRADES,createUpgrades,priceAt,valueAt} from '../src/game/upgrades.js'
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
const price=(id,level=0)=>priceAt(upgrade(id),level),shown=n=>n.toLocaleString('en-US')

test('every upgrade has a card with an icon, its levels, the effect now and next, and its price',t=>{
  const {body,card,balance}=open(t,{disk:{points:9000}})
  assert.equal(balance(),'9,000 points')
  assert.equal(body.querySelectorAll('.tab-card').length,UPGRADES.length)
  for(const u of UPGRADES){
    const text=card(u.id).textContent
    assert.ok(card(u.id).querySelector('svg'),u.id)
    assert.equal(card(u.id).querySelectorAll('i').length,u.values.length)
    for(const part of [u.effect(valueAt(u,0)),u.effect(u.values[0]),priceAt(u,0).toLocaleString('en-US')])assert.ok(text.includes(part),part)
    assert.ok(!/undefined|NaN|null/.test(text),text)
  }
})

test('what is too expensive cannot be bought and says how many points are missing',t=>{
  const points=price('blades')+100,{at,career,emitted}=open(t,{disk:{points}})
  assert.equal(at('buy-impulse').textContent,shown(price('impulse')-points)+' missing')
  assert.ok(at('buy-impulse').attributes.has('disabled'))
  assert.ok(!at('buy-blades').attributes.has('disabled'),'it is enough for this one')
  // A script or a slow click may still get through to it.
  at('buy-impulse').onclick()
  assert.deepEqual([career.points,career.owned,emitted],[points,{},[]])
})

test('a purchase counts at once in the running city, is heard, and draws the card and the balance again',t=>{
  const {at,arena,career,emitted,balance,lit,page}=open(t,{disk:{points:price('impulse')+price('impulse',1)+7}})
  arena.perks.refresh()
  assert.equal(arena.perks.blast,1)
  at('buy-impulse').focus()
  at('buy-impulse').click()
  assert.equal(arena.perks.blast,valueAt(upgrade('impulse'),1))
  assert.equal(emitted.length,1)
  assert.equal(emitted[0].type,'upgrade')
  assert.deepEqual(emitted[0].data,{id:'impulse',level:1})
  assert.equal(balance(),shown(price('impulse',1)+7)+' points')
  assert.equal(lit('impulse'),1)
  assert.ok(page.activeElement===at('buy-impulse'),'Enter buys the next level')
  at('buy-impulse').click()
  assert.deepEqual([arena.perks.blast,career.level('impulse'),career.points],[valueAt(upgrade('impulse'),2),2,7])
  assert.deepEqual(JSON.parse(localStorage.getItem(careerKey)).owned,{impulse:2})
})

test('the title page sells without a city, and the next run starts with it',t=>{
  const {at,career}=open(t,{city:false,disk:{points:price('blades')+50}})
  at('buy-blades').click()
  assert.deepEqual([career.points,career.level('blades')],[50,1])
  const arena={career:new Career(localStorage),score:{total:0}}
  arena.perks=createUpgrades(arena,null)
  arena.perks.refresh()
  assert.equal(arena.perks.reach,1.15)
})

test('a switch turns an upgrade off and on without selling it, and there is none before the purchase',t=>{
  const {at,arena,career,card,lit}=open(t,{disk:{points:0,owned:{well:3}}})
  arena.perks.refresh()
  assert.equal(arena.perks.well,1.3)
  assert.ok(!at('use-impulse'))
  assert.equal(card('well').querySelector('.tab-button').textContent,'Full level')
  const flip=on=>{const box=at('use-well');box.checked=on;box.onchange()}
  flip(false)
  assert.deepEqual([arena.perks.well,career.level('well'),lit('well')],[1,3,3])
  assert.ok(card('well').textContent.includes(upgrade('well').effect(1)),'the card says what holds now')
  assert.ok(!at('use-well').attributes.has('checked'))
  flip(true)
  assert.equal(arena.perks.well,1.3)
})

test('a career is deleted by a second click after a pause, never by a double click or a held key',t=>{
  let now=5000
  t.mock.method(performance,'now',()=>now)
  const {at,career,arena,balance}=open(t,{disk:{points:700,owned:{armor:5},missions:{pier:{medal:3,best:9,done:2}}}})
  arena.perks.refresh()
  const click=after=>{now+=after;at('reset').click()}
  click(0)
  // The keyboard repeats Enter after half a second, then 30 times a second.
  click(500)
  for(let i=0;i<90;i++)click(33)
  assert.equal(career.level('armor'),5)
  assert.ok(at('reset').textContent!=='Reset career')
  click(1200)
  assert.deepEqual([career.points,career.owned,career.missions,arena.perks.armor],[0,{},{},1])
  assert.equal(balance(),'0 points')
  assert.equal(at('reset').textContent,'Reset career','and it asks again next time')
})

test('a purchase in another tab of the browser shows here, but nothing is drawn once the console is closed',t=>{
  const {page,career,body,lit,balance}=open(t,{disk:{points:price('impulse')+1000}})
  const other=new Career(localStorage)
  assert.ok(other.buy('impulse',price('impulse')))
  career.refresh()
  assert.equal(lit('impulse'),1)
  assert.equal(balance(),'1,000 points')
  page.getElementById('console-close').click()
  career.refresh()
  assert.equal(body.textContent,'')
  assert.equal(career.watchers.size,0)
})

test('after a purchase the focus stays on its card, and pressing on does not switch it off again',t=>{
  let now=5000
  t.mock.method(performance,'now',()=>now)
  // Enough for one of the cheapest, so that every other button for one goes out with it.
  const {at,page,career}=open(t,{disk:{points:price('blades'),owned:{armor:1}}})
  at('buy-blades').focus()
  at('buy-blades').click()
  assert.ok(page.activeElement===at('use-blades'),'the focus went to '+page.activeElement?.dataset?.id)
  const press=()=>{const box=at('use-blades');box.checked=!career.active('blades');box.onchange();return at('use-blades')}
  now+=300
  assert.equal(press().checked,true)
  assert.equal(career.active('blades'),1)
  now+=1500
  press()
  assert.equal(career.active('blades'),0)
})

test('the button that deletes a career never gets the focus by itself',async t=>{
  const {at,page,career}=open(t,{disk:{points:500,missions:{pier:{medal:3,best:9,done:2}}}})
  assert.equal(page.activeElement.id,'tab-career','there is nothing to choose yet')
  at('reset').focus()
  await new Promise(done=>setTimeout(done,5))
  assert.ok(!at('reset').attributes.has('disabled'),'but it can be reached')
  // Somebody buys and spends in another tab, and this page is drawn again.
  page.activeElement=at('buy-blades')
  career.refresh()
  assert.ok(page.activeElement!==at('reset'))
})
