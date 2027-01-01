import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat,part,MAT} from '../src/game/common.js'
import {PowerBits,POWER} from '../src/render/power-bits.js'
import {FIELD,LIST,ROW,LampField} from '../src/render/lamp-field.js'
import {RenderContext} from '../src/render/gl.js'
import {fakeGL} from './helpers/webgl.js'
import {smallArena,smallEffects,smallRenderer,smallView} from './helpers/scene.js'

// The grid as src/game/power.js promises it: one cell per block, 1 = lit.
function grid(dark=[]){
  const cells=new Uint8Array(64*64).fill(1),at=(x,z)=>(Math.floor(x/56)+32)*64+Math.floor(z/56)+32
  const power={cells,revision:0,lit:(x,z)=>cells[at(x,z)]>0,cut(x,z,on=0){cells[at(x,z)]=on;power.revision++}}
  for(const [x,z] of dark)power.cut(x,z)
  return power
}
const lamp=(x,z)=>{
  const post={p:vec(x,3,z),q:quat(),parts:[part(0,0,0,.1,6,.1,0x333333,MAT.METAL),part(-1.2,2.9,0,.5,.1,.2,0xffddaa,MAT.GLOW)]}
  return post
}
const lights=(posts,power)=>{
  const field=new LampField(new RenderContext(fakeGL())),bits=new PowerBits(new Uint32Array(POWER.words)),city={}
  const frame={arena:{city,lamps:posts,power},look:{night:1},power:bits}
  const update=()=>{bits.update(frame.arena.power);field.update(frame)}
  update()
  return {field,bits,frame,update}
}

test('A block without power is dark to the shaders in the same place as in the rules of the game',()=>{
  const words=new Uint32Array(POWER.words),bits=new PowerBits(words),power=grid()
  bits.update(null)
  assert.ok(bits.lit(10,10)&&bits.lit(-700,-1100)&&bits.share===1,'a city without a grid is lit')
  power.cut(-70,130);power.cut(500,-900)
  assert.equal(bits.update(power),true)
  for(const x of [-790,-113,-112,-70,-57,-56,0,55,500,800])for(const z of [-1130,-900,-1,0,111,112,130,167,168,790]){
    assert.equal(bits.lit(x,z),power.lit(x,z),x+' '+z)
  }
  assert.ok(bits.share<1&&bits.share>.99)
})
test('Only a change of the grid is reported, with its rectangle in metres',()=>{
  const bits=new PowerBits(new Uint32Array(POWER.words)),power=grid()
  bits.update(power)
  assert.equal(bits.update(power),false)
  assert.ok(!bits.changed)
  power.cut(-70,130)
  bits.update(power)
  assert.deepEqual(bits.changed,{x0:-112,x1:-56,z0:112,z1:168})
  bits.update(power)
  assert.ok(!bits.changed,'the change is news for one picture')
})
test('Every lamp stands in the list, lights the cells around it and goes out with its block',()=>{
  const power=grid(),{field,update}=lights([lamp(10,10),lamp(-300,-500)],power)
  assert.equal(field.count,2)
  assert.ok(Math.abs(field.list[0]-8.8)<1e-6&&field.list[3]>.9)
  const cell=(x,z)=>(Math.floor((z-FIELD.top)/FIELD.cell)*FIELD.width+Math.floor((x-FIELD.left)/FIELD.cell))*FIELD.slots*4
  assert.ok(field.table[cell(10,10)+3]>0,'the cell of the lamp knows it')
  assert.ok(field.table.subarray(cell(300,300),cell(300,300)+FIELD.slots*4).every(v=>v===0),'a cell far away has none')
  power.cut(10,10)
  for(let i=0;i<30;i++)update()
  assert.equal(field.list[3],0,'dark')
  assert.ok(field.list[7]>.9,'the other block still has power')
  power.cut(10,10,1)
  for(let i=0;i<30;i++)update()
  assert.ok(field.list[3]>.9)
})
test('By day nobody looks after the lamps, and a new city forgets the old ones',()=>{
  const {field,frame,update}=lights([lamp(10,10)],grid())
  frame.look={night:0}
  frame.arena.power=grid([[10,10]])
  for(let i=0;i<30;i++)update()
  assert.ok(field.list[3]>.9,'nothing was scanned')
  field.release()
  assert.equal(field.count,0)
  assert.equal(field.owners.size,0)
})
test('A power cut lets the light between the buildings be traced again',()=>{
  const {renderer}=smallRenderer(),arena=smallArena({power:grid()}),view=smallView({look:'night'})
  const draw=()=>{arena.time+=1/60;renderer.render(arena,view,smallEffects())}
  for(let i=0;i<400&&renderer.cityLight.schedule.pending;i++)draw()
  renderer.cityLight.schedule.pending=false
  draw()
  assert.equal(renderer.cityLight.schedule.pending,false)
  arena.power.cut(30,-30)
  draw()
  assert.equal(renderer.cityLight.schedule.pending,true)
})
test('Floods and warning lights of a crane shine until it comes down, the warning also without mains',()=>{
  const member=(id,parts)=>({id,parts,standing:true}),flood=part(3,14,0,.5,.1,.8,0xfff0d2,MAT.GLOW),red=part(0,40,0,.36,.36,.36,0xff3a24,MAT.GLOW)
  const crane={p:vec(200,0,100),q:quat(),members:[member('leg',[flood]),member('top',[red]),member('cab',[part(0,2,0,1,1,1,0xff3a24,MAT.METAL)])]}
  const field=new LampField(new RenderContext(fakeGL())),bits=new PowerBits(new Uint32Array(POWER.words)),power=grid()
  const frame={arena:{city:{props:[]},lamps:[lamp(10,10)],structures:{list:[crane]},power},look:{night:1},power:bits}
  const run=()=>{for(let i=0;i<30;i++){bits.update(power);field.update(frame)}return [3,7,11].map(i=>Math.round(field.list[i]))}
  assert.deepEqual(run(),[1,1,2])
  assert.deepEqual([...field.list.subarray(4,7)],[203,14,100])
  const brightest=field.table.reduce((most,v,i)=>i%4===3?Math.max(most,v):most,0)
  assert.ok(brightest>2&&brightest<3,'a flood high up is stronger, a warning lights nothing')
  power.cut(200,100)
  assert.deepEqual(run(),[1,0,2],'the battery keeps the warning on')
  crane.members[1].standing=false
  assert.deepEqual(run(),[1,0,0])
  frame.arena.lamps[0].active=true
  assert.deepEqual(run(),[0,0,0],'a post on the ground is dark')
})
test('The list holds more lamps than one row of its texture, and all of them reach the glow',()=>{
  const posts=Array.from({length:2300},(_,i)=>lamp((i%60)*20-600,Math.floor(i/60)*20-400)),{field}=lights(posts,grid())
  assert.equal(field.count,2300)
  assert.ok(field.list[2299*4+3]>.9&&Math.abs(field.list[2299*4]-posts[2299].p.x+1.2)<1e-3)
  assert.ok(ROW<=2048&&LIST%ROW===0,'every card can hold this texture')
})
