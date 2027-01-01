import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {choose,clockText,makeCards} from '../src/hud-cards.js'

// The one card under the stars. Which systems may have it is in screen-count.test.js.
const card=(id,tone,more)=>({id,title:id,tone,...more})

test('the worst danger has the card, equal ones go by their order, and help comes after every danger',()=>{
  const charges=card('charges','info'),quarry=card('quarry','warn'),dam=card('dam','bad'),flood=card('flood','bad')
  assert.equal(choose([charges,quarry,flood,dam]).id,'dam')
  assert.equal(choose([charges,quarry]).id,'quarry')
  assert.equal(choose([null,charges,{id:'empty'}]).id,'charges')
  assert.equal(choose([card('train','bad'),card('mission','bad'),null]),null)
})

test('the systems are asked a few times a second and the elements are used again',t=>{
  const page=openPage(t),box=page.getElementById('danger'),draw=makeCards(),[title,clock,text,bar]=box.children
  page.getElementById('hud').hidden=false
  let asked=0
  const wave=card('flood','bad',{text:'80 m away\nClimb',bar:.5,timer:74.2}),arena={systems:[{hud(){asked++;return {...wave}}},{},{hud:()=>null}]}
  for(let i=0;i<=60;i++)assert.ok(draw(arena,i/60))
  assert.ok(asked>=4&&asked<=6,asked+' times in a second')
  assert.deepEqual([title,clock,text].map(n=>n.textContent),['flood','1:15','80 m away\nClimb'])
  assert.equal(bar.firstElementChild.style.transform,'scaleX(0.5)')
  // The same again writes nothing at all.
  const {total}=box
  for(let i=0;i<=60;i++)draw(arena,2+i/60)
  assert.equal(box.total,total)
  // A card without a clock and a bar, then none, then a new run whose time begins again.
  arena.systems=[{hud:()=>card('quarry','warn')}]
  draw(arena,4)
  assert.ok(clock.hidden&&bar.hidden&&box.dataset.tone==='warn')
  assert.ok(!draw({systems:null},5))
  assert.ok(draw(arena,.1))
})

test('a clock runs out at zero and shows minutes and seconds',()=>{
  assert.deepEqual([134,59.2,.4,0,-3].map(clockText),['2:14','1:00','0:01','0:00','0:00'])
})
