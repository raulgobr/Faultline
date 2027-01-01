import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {choose,clockText,makeCards} from '../src/hud-cards.js'

// The HUD as it is during play.
function playing(t){
  const page=openPage(t)
  page.getElementById('hud').hidden=false
  return page
}
const card=(id,tone,more)=>({id,title:id,tone,...more})
const ids=list=>list.map(c=>c.id)

test('at most three cards, the most urgent first, equal ones in the order of the city',()=>{
  const list=[card('train','info'),card('charges','good'),card('blaze','warn'),card('boss','bad'),card('utilities','info'),card('flood','bad')]
  assert.deepEqual(ids(choose(list)),['boss','flood','blaze'])
  assert.deepEqual(ids(choose([null,...list.slice(0,2),{id:'empty'}])),['train','charges'])
  assert.deepEqual(ids(choose([card('a','odd'),card('b','warn')])),['b','a'])
})

test('the card of a mission never makes room for more urgent ones',()=>{
  const list=[card('blaze','warn'),card('boss','bad'),card('flood','bad'),card('mission','info')]
  assert.deepEqual(ids(choose(list)),['boss','flood','mission'])
  assert.deepEqual(ids(choose([card('mission','bad'),...list.slice(0,3)])),['mission','boss','flood'])
})

test('the systems are asked a few times a second and the elements are used again',t=>{
  const page=playing(t),draw=makeCards(),box=page.getElementById('cards'),before=[...box.children]
  let asked=0
  const mission=card('mission','info',{text:'Two trucks\nLeave the bridge',bar:.5,timer:74.2})
  const arena={systems:[{hud(){asked++;return {...mission}}},{},{hud:()=>null}]}
  for(let i=0;i<=60;i++)draw(arena,i/60)
  assert.ok(asked>=4&&asked<=6,asked+' times in a second')
  assert.ok([...box.children].every((node,i)=>node===before[i]))
  const [title,clock,text,bar]=before[0].children
  assert.deepEqual([title,clock,text].map(n=>n.textContent),['mission','1:15','Two trucks\nLeave the bridge'])
  assert.equal(bar.firstElementChild.style.transform,'scaleX(0.5)')
  assert.deepEqual(before.map(n=>n.shown),[true,false,false])
  // The same again writes nothing at all.
  const total=box.total
  for(let i=0;i<=60;i++)draw(arena,2+i/60)
  assert.equal(box.total,total)
  // A card without a clock and a bar, then none, then a new run whose time begins again.
  arena.systems=[{hud:()=>card('boss','bad')}]
  draw(arena,4)
  assert.ok(!clock.shown&&!bar.shown&&before[0].dataset.tone==='bad')
  draw({systems:null},5)
  assert.ok(!before[0].shown)
  draw(arena,.1)
  assert.ok(before[0].shown)
})

test('a clock runs out at zero and shows minutes and seconds',()=>{
  assert.deepEqual([134,59.2,.4,0,-3].map(clockText),['2:14','1:00','0:01','0:00','0:00'])
})
