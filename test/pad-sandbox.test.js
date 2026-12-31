import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sandboxTab} from '../src/console-sandbox.js'
import {Choices,choicesOf,createRules,ordinary} from '../src/game/rules.js'
import {looks} from '../src/game/looks.js'
import {openPage} from './helpers/page.js'

// The tab in the page, above a city that has nothing but its rules. `asked` is what
// the buttons want from the game.
function open(t,more={}){
  const page=openPage(t),root=page.createElement('div'),asked=[]
  const arena={score:{},...more},rules=arena.rules=createRules(arena,null,new Choices(null))
  const ui={settings:{look:looks[0].id},setLook(id){asked.push('look '+id);ui.settings.look=id}}
  const context={arena,ui,close:()=>asked.push('close'),restart:()=>asked.push('restart'),refresh:()=>sandboxTab.render(root,context)}
  context.refresh()
  const node=id=>root.querySelector(`[data-id="${id}"]`),pressed=id=>node(id).getAttribute('aria-pressed')==='true'
  return {root,arena,rules,asked,context,node,pressed}
}

test('Every switch shows what holds, works at once, and one button undoes them all',t=>{
  const {rules,node,pressed}=open(t),switches=Object.entries(choicesOf).filter(([,options])=>typeof options[0][0]!=='boolean')
  assert.deepEqual(switches.map(([id])=>id),['stars','traffic','people','gravity'])
  for(const [id,options] of switches)options.forEach(([value],i)=>{
    node(id+'-'+i).click()
    assert.equal(rules[id],value)
    assert.deepEqual(options.map((_,k)=>pressed(id+'-'+k)),options.map((_,k)=>k===i),'only the last one is lit')
  })
  for(const id of ['invulnerable','endless','disasters'])for(const checked of [true,false,true]){
    node(id).onchange({target:{checked}})
    assert.equal(rules[id],checked)
    assert.equal(node(id).attributes.has('checked'),checked)
  }
  assert.ok(!node('normal').attributes.has('disabled'))
  node('normal').click()
  assert.deepEqual(rules.choices.values,ordinary)
  for(const name of Object.keys(ordinary))assert.equal(rules[name],ordinary[name])
  assert.ok(node('normal').attributes.has('disabled')&&pressed('traffic-1')&&rules.print==='')
})

test('Light, weather and a new city ask the game',t=>{
  const {asked,node,pressed}=open(t)
  node('look-1').click()
  assert.ok(pressed('look-1')&&!pressed('look-0'))
  node('repair').click()
  assert.deepEqual(asked,['look '+looks[1].id,'restart'])
})

test('Events close the console before they begin, wait for each other and count for no record',t=>{
  const quiet=open(t)
  for(const id of ['quake','tornado','flood','goliath'])assert.ok(quiet.node(id).attributes.has('disabled'),id+' without its system')
  const {arena,asked,context,node}=open(t,{disasters:{active:null,start(kind){asked.push(kind);this.active={kind}}},boss:{summon(){asked.push('goliath')}}})
  for(const kind of ['quake','tornado','flood']){
    arena.disasters.active=null
    arena.score.eased=false
    context.refresh()
    node(kind).click()
    assert.deepEqual(asked.splice(0),['close',kind])
    assert.ok(arena.score.eased)
    context.refresh()
    assert.ok(node('quake').attributes.has('disabled'),'one at a time')
  }
  node('goliath').click()
  assert.deepEqual(asked,['close','goliath'])
})

test('Without a city the tab says so',t=>{
  const root=openPage(t).createElement('div')
  sandboxTab.render(root,{arena:null})
  assert.match(root.textContent,/no city/)
})
