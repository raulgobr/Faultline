import test from 'node:test'
import assert from 'node:assert/strict'
import {MAT,part,stack,vec,waterTower,yard} from '../tools/steel-yard.mjs'
import {ResidentBatch} from '../src/game/resident-batch.js'
import {Effects} from '../src/game/effects.js'
import {structureEffects} from '../src/game/effects-structure.js'
import {rowOf} from '../src/game/steelwork-model.js'
import {DESTRUCTION,Score} from '../src/game/score.js'

// How structures are drawn, and what is seen when they break.

function scene(){
  const packed=[],world=new ResidentBatch(),put=world.put.bind(world),size=batch=>[...batch.shapes.values()].reduce((n,a)=>n+a.count,0)
  world.put=(owner,batch)=>{packed.push(size(batch));put(owner,batch)}
  return {eye:vec(0,2,40),world,props:{},packed}
}

test('what stands is packed once, and again when it breaks or its trim comes near',async t=>{
  const fine={...part(0,30,0,1,1,1,0x777777,MAT.METAL),fine:true}
  const {s}=await yard(t,[waterTower(0,0),{...stack(60,0),members:[{id:'foot',mass:90,parts:[part(0,8,0,6,16,6,0x999999,MAT.CONCRETE),fine]}]}])
  const view=scene(),{packed}=view
  s.place(view)
  assert.equal(packed.length,2)
  for(let i=0;i<20;i++){view.eye.x+=.5;s.place(view)}
  assert.equal(packed.length,2,'nothing to do while they rest')
  s.strike(s.list[0].ids.get('leg0'),900,vec(-4,6,-4),vec(1))
  s.place(view)
  assert.equal(packed.length,3,'only the one that broke')
  view.eye.set(700,2,0)
  s.place(view)
  s.place(view)
  assert.equal(packed.length,5)
  assert.deepEqual([packed[1],packed[4]],[2,1],'the trim is gone from there')
})

test('steam and water come out of what breaks, for a while',()=>{
  const fx=new Effects(),dt=1/60,eye=vec(0,5,30)
  const count=()=>fx.vents?.length??0
  fx.emit('steelBreak',vec(0,6,0),4,eye,vec(1),{burst:'steam'})
  fx.emit('steelBreak',vec(4,6,0),4,eye,vec(1),{burst:'water'})
  fx.emit('steelBreak',vec(8,6,0),4,eye,vec(1),{burst:null})
  assert.equal(count(),2)
  for(let i=0;i<90;i++)structureEffects.step(fx,dt)
  assert.equal(count(),2)
  for(let i=0;i<60*8;i++)structureEffects.step(fx,dt)
  assert.equal(count(),0)
  for(let i=0;i<30;i++)fx.emit('steelBreak',vec(i,6,0),4,eye,vec(1),{burst:'gas'})
  assert.ok(count()<=10)
})

test('every category has a row in the statistics',()=>{
  for(const name of ['structure','crane','tankfarm','train','aircraft','boss'])assert.ok(Object.hasOwn(DESTRUCTION,rowOf(name)),name)
  for(const name of ['tank','machine',undefined,'constructor'])assert.ok(Object.hasOwn(DESTRUCTION,rowOf(name)),String(name))
})

test('the rows of the shores join the statistics once they count',async t=>{
  const node=()=>({hidden:false,textContent:'',classList:{toggle(){}},setAttribute(){},querySelectorAll:()=>[{},{},{}],children:[{},{},{}]})
  const nodes={},store={},old=['document','window','localStorage'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])
  const put=(key,value)=>Object.defineProperty(globalThis,key,{value,configurable:true,writable:true})
  t.after(()=>{for(const [k,d] of old)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]})
  const board=Object.defineProperty(node(),'innerHTML',{set(html){this.children=[...html.matchAll(/data-stat="(\w+)"/g)].map(([,key])=>({...node(),key}))}})
  put('document',{getElementById:id=>nodes[id]??=id==='tally-board'?board:node()})
  put('window',{addEventListener(){}})
  put('localStorage',{getItem:k=>store[k]??null,setItem(k,v){store[k]=v}})
  const {Scoreboard}=await import('../src/stats.js'),score=new Score()
  new Scoreboard().bind(score)
  const shown=()=>board.children.filter(row=>!row.hidden).map(row=>row.key)
  assert.ok(shown().includes('tower')&&!shown().includes('crane')&&!shown().includes('boss'))
  score.destroy({kind:'crane'})
  await null
  await null
  assert.ok(shown().includes('crane')&&!shown().includes('boss'))
  assert.equal(JSON.parse(Object.values(store)[0]).crane,1)
})
