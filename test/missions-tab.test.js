import test from 'node:test'
import assert from 'node:assert/strict'
import {missionsTab} from '../src/console-missions.js'
import {MISSIONS} from '../src/game/missions-list.js'
import {openPage} from './helpers/page.js'
import {cityOf,missionWith,tower} from './helpers/mission-city.js'

// The tab in the page, with a record of what its buttons ask the game to do.
function open(t,{arena=null,career={missions:{}}}={}){
  const page=openPage(t),root=page.createElement('div'),asked=[]
  const context={arena,career,ui:{notify:text=>asked.push(text)},close:()=>asked.push('close'),play:()=>asked.push('play'),
    restart:()=>asked.push('restart'),refresh(){root.textContent='';missionsTab.render(root,context)}}
  context.refresh()
  const card=id=>root.querySelectorAll('.tab-card')[MISSIONS.findIndex(m=>m.id===id)]
  return {root,card,asked,press:id=>root.querySelectorAll('button').find(b=>b.dataset.id===id).click()}
}
const pair=()=>[tower(196,-532,8,{name:'FERRY HOUSE'}),tower(196,-588,6,{name:'UNION HOSPITAL'})]

test('on the title page every mission is offered with the medals won before, and makes a city',t=>{
  const {root,card,asked,press}=open(t,{career:{missions:{neighbor:{medal:3,best:35600,done:2}}}})
  assert.equal(root.querySelectorAll('.tab-card').length,MISSIONS.length)
  assert.equal(root.querySelectorAll('button').length,MISSIONS.length)
  assert.equal(card('neighbor').querySelector('.medal').dataset.medal,'gold')
  assert.match(card('neighbor').textContent,/Gold, best 0:40/)
  assert.equal(card('convoy').querySelector('.medal').dataset.medal,'none')
  press('convoy')
  assert.deepEqual(asked,['play'])
})

test('a card starts its mission and goes on playing, then it offers to give up',t=>{
  const {arena,missions}=cityOf({towers:pair()}),{card,asked,press}=open(t,{arena})
  let begun=''
  missions.start=id=>{begun=id;return missions.begin(missionWith(()=>[{text:'',progress:0,look(){}}]))}
  press('neighbor')
  assert.equal(begun,'neighbor')
  assert.deepEqual(asked,['close'])
  assert.ok(card('neighbor').querySelector('button').textContent==='Start')
  missions.start=()=>false
  press('neighbor')
  assert.match(asked[1],/did not work/)
})

test('the running mission is marked and can be given up in the tab',t=>{
  const {arena,missions}=cityOf({towers:pair()}),mission=MISSIONS.find(m=>m.id==='neighbor')
  assert.ok(missions.begin({...mission,scene:undefined})&&(missions.run.mission=mission))
  const {root,card,press}=open(t,{arena})
  assert.ok(card('neighbor').classList.contains('on'))
  press('neighbor')
  assert.ok(missions.run===null)
  assert.match(root.querySelector('.tab-note').textContent,/Good neighbor: given up/)
  assert.equal(card('neighbor').querySelector('button').textContent,'Start')
})

test('a destroyed target offers a new city, a missing one says so without a button',t=>{
  const towers=pair(),{arena}=cityOf({towers})
  towers[0].rows.length=2
  const {card,asked,press}=open(t,{arena})
  press('neighbor')
  assert.deepEqual(asked,['restart'])
  assert.ok(card('train').querySelector('button')===null)
  assert.match(card('train').textContent,/Not in this city/)
  assert.ok(card('train').classList.contains('locked'))
})
