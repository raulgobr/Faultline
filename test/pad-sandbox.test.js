import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sandboxTab} from '../src/console-sandbox.js'
import {Choices,choicesOf,createRules,ordinary} from '../src/game/rules.js'
import {AUTO,looks} from '../src/game/looks.js'
import {steer} from '../src/hud-focus.js'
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

test('The cross goes through every line of the tab, also from the left end of a switch',t=>{
  const {root,node}=open(t),lines=root.querySelectorAll('.tab-row,.tab-grid')
  // Laid out as on the screen: switches end at the right edge, buttons fill their line.
  const widths={9:51,3:79,6:117}
  const put=(n,left,width,line,high)=>{n.getBoundingClientRect=()=>({left,right:left+width,top:line*52,bottom:line*52+high,width,height:high})}
  lines.forEach((line,i)=>{
    put(line,316,1247,i,46)
    const own=line.querySelectorAll('button,input'),wide=line.className==='tab-grid'
    own.forEach((n,k)=>n.tagName==='INPUT'?put(n,1509,51,i,27):wide?put(n,316+k*315,300,i,41):put(n,1563-(own.length-k)*widths[own.length],widths[own.length],i,38))
  })
  const at=()=>lines.findIndex(line=>line.querySelectorAll('button,input').includes(document.activeElement))
  const usable=lines.map((line,i)=>line.querySelectorAll('button,input').some(n=>!n.attributes.has('disabled'))?i:-1).filter(i=>i>=0)
  node('stars-0').focus()
  const seen=[at()]
  for(let i=1;i<usable.length;i++){steer(root,'down');seen.push(at())}
  assert.deepEqual(seen,usable)
  for(let i=1;i<usable.length;i++)steer(root,'up')
  assert.equal(at(),0,'and back to the top')
  // In the next line it takes what is nearest, not what comes first.
  node('traffic-2').focus()
  steer(root,'down')
  assert.ok(document.activeElement===node('people-2'))
})

test('Light, weather and a new city ask the game',t=>{
  const {asked,node,pressed}=open(t)
  node('look-1').click()
  assert.ok(pressed('look-1')&&!pressed('look-0'))
  node('look-5').click()
  assert.ok(pressed('look-5')&&!pressed('look-1'))
  node('repair').click()
  assert.deepEqual(asked,['look '+looks[1].id,'look '+AUTO,'restart'])
})

test('Events close the console before they begin, wait for each other and count for no record',t=>{
  const quiet=open(t)
  for(const id of ['quake','tornado','flood','goliath'])assert.ok(quiet.node(id).attributes.has('disabled'),id+' without its system')
  const {arena,asked,context,node}=open(t,{disasters:{active:null,start(kind){asked.push(kind);this.active={kind}}},boss:{state:'away',summon(){asked.push('goliath');this.state='rising'}}})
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
  context.refresh()
  assert.ok(node('goliath').attributes.has('disabled'),'there is only one')
})

test('Without a city the tab says so',t=>{
  const root=openPage(t).createElement('div')
  sandboxTab.render(root,{arena:null})
  assert.match(root.textContent,/no city/)
})
