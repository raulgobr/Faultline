import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {STREET,town} from './helpers/flood-town.js'
import {sandboxTab} from '../src/console-sandbox.js'

// The page of the sandbox over a city that runs, as the console draws it.
function sandbox(t,arena){
  const root=openPage(t).createElement('div')
  const page={root,closed:0,button:()=>root.querySelector('[data-id="flood"]'),
    draw(){sandboxTab.render(root,{arena,close(){page.closed++},refresh(){}})}}
  page.draw()
  return page
}
const isOff=button=>button.disabled===true||button.getAttribute('disabled')!=null

test('the sandbox sets off the wave: a warning, the front in the street, standing water, and then it drains',t=>{
  const {arena,flood,cues,comeTo,drain,run}=town(t)
  // It must work before the other disasters exist.
  arena.disasters=null
  const page=sandbox(t,arena),heard=kind=>cues.some(c=>c.kind===kind)
  assert.ok(!isOff(page.button()))
  page.button().click()
  assert.ok(flood.active)
  assert.equal(page.closed,1)
  page.draw()
  assert.ok(isOff(page.button()),'one wave at a time')
  run(1)
  assert.ok(heard('floodWarning'))
  assert.ok(flood.hud()?.title)
  assert.equal(flood.depthAt(STREET,30),0)
  comeTo(STREET,30,-3)
  run(.2)
  assert.equal(flood.phase,'wave')
  assert.ok(heard('floodWave'))
  comeTo(STREET,30,3)
  run(.5)
  assert.ok(flood.depthAt(STREET,30)>1)
  comeTo(STREET,30,30)
  run(.5)
  assert.equal(flood.phase,'standing')
  assert.ok(flood.depthAt(STREET,30)>.8)
  drain()
  assert.ok(!flood.active)
  assert.equal(flood.depthAt(STREET,30),0)
  assert.ok(arena.score.total===0)
  page.draw()
  assert.ok(!isOff(page.button()))
})

test('with the other disasters in the game the button goes through them',t=>{
  const {arena,flood}=town(t),started=[]
  arena.disasters={active:null,start:kind=>started.push(kind)}
  const page=sandbox(t,arena)
  page.button().click()
  assert.deepEqual(started,['flood'])
  assert.ok(!flood.active)
  arena.disasters.active={kind:'quake'}
  page.draw()
  assert.ok(isOff(page.button()))
})
