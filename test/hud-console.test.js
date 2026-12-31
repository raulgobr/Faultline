import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {openPage} from './helpers/page.js'
import {createUI} from '../src/ui.js'
import {sampleTab,pageOf} from '../src/console.js'
import {missionsTab} from '../src/console-missions.js'
import {upgradesTab} from '../src/console-upgrades.js'
import {sandboxTab} from '../src/console-sandbox.js'
import {neighbour} from '../src/hud-focus.js'

// The real page and menus. Everything that can be chosen gets a place on the
// screen, one below the other, since the page model draws nothing.
function open(t,{screen='pause'}={}){
  const page=openPage(t),calls=[],keys=[],$=id=>page.getElementById(id)
  window.addEventListener=(type,fn)=>{if(type==='keydown')keys.push(fn)}
  Object.getPrototypeOf(page.body).getBoundingClientRect=function(){
    const y=30*page.querySelectorAll('button,input,select').indexOf(this)
    return this.shown?{left:0,right:100,top:y,bottom:y+20,width:100,height:20}:{left:0,right:0,top:0,bottom:0,width:0,height:0}
  }
  const say=name=>(...a)=>{calls.push([name,...a].join(' '))}
  const actions=Object.fromEntries(['start','pause','resume','restart','menu','change','sound','page'].map(name=>[name,say(name)]))
  const ui=createUI({...actions,sound(){},size:()=>({width:1879,height:922})})
  ui.show(screen)
  // Tabs that only note what they were given.
  const drawn=[]
  for(const tab of [missionsTab,upgradesTab,sandboxTab]){
    const before=tab.render
    t.after(()=>{tab.render=before})
    tab.render=(root,context)=>{drawn.push([tab.id,context]);sampleTab.render(root,context)}
  }
  const press=(code,key=code)=>{
    const event={code,key,target:page.activeElement,used:false,preventDefault(){this.used=true},stopImmediatePropagation(){}}
    for(const fn of keys)fn(event)
    return event.used
  }
  const show=(id,more)=>ui.openPage(id,{arena:{},player:{},career:{points:12400},ui,close:say('close'),...more})
  const selected=()=>[...$('console-tabs').children].find(b=>b.getAttribute('aria-selected')==='true'&&b.shown)?.dataset.page
  return {page,$,ui,calls,drawn,press,show,selected}
}

test('O, I and U open their page of the console, which draws its tab with the city and the career',t=>{
  const {$,show,selected,drawn}=open(t)
  for(const [code,id] of [['KeyO','missions'],['KeyI','upgrades'],['KeyU','sandbox']]){
    assert.equal(pageOf(code),id)
    show(id)
    assert.ok($('console').open)
    assert.equal(selected(),id)
    const [name,context]=drawn.at(-1)
    assert.equal(name,id)
    for(const key of ['arena','player','career','ui','close','play','refresh'])assert.ok(context[key],key)
  }
  assert.equal($('console-points').textContent,'12,400 points')
  assert.equal(pageOf('KeyP'),undefined)
})

test('the key of the open page and Escape go on playing, the key of another page turns to it',t=>{
  const {$,show,press,selected,calls}=open(t)
  show('missions')
  assert.ok(press('KeyI'))
  assert.equal(selected(),'upgrades')
  assert.deepEqual(calls,[])
  assert.ok(press('KeyI'))
  assert.ok(!$('console').open)
  assert.deepEqual(calls,['close'])
  show('sandbox')
  assert.ok(press('Escape'))
  assert.ok(!$('console').open)
  assert.deepEqual(calls,['close','close'])
})

test('opened from a menu, Escape leads back to that menu',t=>{
  const {$,show,press,calls}=open(t)
  show('missions',{menu:true})
  assert.equal($('console-back').textContent,'Back to the menu')
  press('Escape')
  assert.ok(!$('console').open)
  assert.deepEqual(calls,[])
  show('missions')
  assert.equal($('console-back').textContent,'Back to the game')
})

test('the pause menu offers all three pages, the title page missions and upgrades',t=>{
  const {$,ui,calls,show,press}=open(t),row=id=>$(id).querySelector('.choice-row').children.map(b=>b.dataset.command)
  assert.deepEqual(row('pause-list'),['missions','upgrades','sandbox'])
  assert.deepEqual(row('main-list'),['missions','upgrades'])
  $('pause-list').querySelector('[data-command="upgrades"]').click()
  press('KeyU')
  assert.deepEqual(calls,['page upgrades','page sandbox'])
  ui.show('menu')
  // No city, so nothing to switch in one.
  assert.ok(!press('KeyU'))
  show('sandbox',{arena:null,player:null,menu:true})
  assert.deepEqual([...$('console-tabs').children].filter(b=>b.shown).map(b=>b.dataset.page),['missions','upgrades'])
  assert.ok($('console').open)
})

test('a new city is started for a tab on the title page, a running one goes on',t=>{
  const {$,show,drawn,calls}=open(t),arena={},player={}
  let got=null
  show('missions',{arena,player})
  drawn.at(-1)[1].play((...a)=>{got=a})
  assert.ok(got[0]===arena&&got[1]===player&&!$('console').open)
  assert.deepEqual(calls,['close'])
  let then=null
  show('missions',{arena:null,player:null,menu:true,play:fn=>{then=fn}})
  const begin=()=>{}
  drawn.at(-1)[1].play(begin)
  assert.ok(then===begin&&!$('console').open)
})

test('the late word of the browser about closing leaves a console alone that is open again',t=>{
  const {$,ui,show}=open(t),frame=$('console'),late=()=>{for(const heard of frame.listeners.close)heard({})}
  show('missions',{menu:true})
  ui.show('pause')
  assert.ok(!frame.open)
  show('upgrades',{menu:true})
  late()
  assert.ok(frame.open&&$('console-body').textContent)
  // Closed by the browser itself, it lets go of its page.
  frame.close()
  late()
  assert.equal($('console-body').textContent,'')
})

test('the arrow keys walk through a page, and refreshing keeps the focus on the same button',t=>{
  const {page,show,press,drawn}=open(t)
  show('upgrades')
  assert.equal(page.activeElement.dataset.id,'start')
  press('ArrowDown')
  const buy=page.activeElement
  assert.equal(buy.dataset.id,'buy')
  assert.ok(page.body.classList.contains('steering'))
  drawn.at(-1)[1].refresh()
  assert.ok(page.activeElement!==buy&&page.activeElement.dataset.id==='buy')
})

test('arrows on the tabs turn the pages, and so do the shoulder buttons of a gamepad',t=>{
  const {page,$,ui,show,press,selected}=open(t)
  show('missions')
  page.querySelector('#tab-missions').focus()
  press('ArrowRight')
  assert.equal(selected(),'upgrades')
  ui.navigate('next')
  assert.equal(selected(),'sandbox')
  ui.navigate('next')
  assert.equal(selected(),'missions')
  ui.navigate('previous')
  assert.equal(selected(),'sandbox')
  ui.navigate('back')
  assert.ok(!$('console').open)
})

test('a step goes to the nearest thing in its direction, and round at the top and the bottom',()=>{
  const box=(left,top,w=100,h=20)=>({left,top,right:left+w,bottom:top+h})
  // Two cards side by side, a wide button above and one below them.
  const boxes=[box(0,0,220),box(0,40),box(120,40),box(0,80,220)]
  assert.equal(neighbour(boxes,0,'down'),1)
  assert.equal(neighbour(boxes,1,'right'),2)
  assert.equal(neighbour(boxes,2,'left'),1)
  assert.equal(neighbour(boxes,2,'down'),3)
  assert.equal(neighbour(boxes,3,'down'),0)
  assert.equal(neighbour(boxes,0,'up'),3)
  assert.equal(neighbour(boxes,1,'left'),1)
})

test('the sample shows every class that the console offers to its tabs',()=>{
  const css=readFileSync(new URL('../src/console.css',import.meta.url),'utf8'),root={querySelector:()=>({})}
  sampleTab.render(root,{})
  for(const name of ['tab-grid','tab-card','tab-row','tab-switch','tab-button','tab-note','medal','tab-pips']){
    assert.ok(css.includes('.'+name),name+' has a style')
    assert.match(root.innerHTML,new RegExp('class="'+name+'[" ]'),name)
  }
})
