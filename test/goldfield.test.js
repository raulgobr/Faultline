import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {vec} from '../src/game/common.js'

await Physics.ready()
const eye=vec(716,1.9,-1040),dir=vec(0,0,-1)
// Goldfield with its systems and nobody else.
function farms(){
  let arena
  const player=new Player()
  player.eye.copy(eye)
  const heard=[]
  arena=new Arena('free',(...a)=>{if(arena?.listeners)hearSystems(arena,...a);heard.push(a[0])},false,{areas:['goldfield']})
  createSystems(arena,player)
  const own=arena.structures.list.filter(s=>s.area==='goldfield')
  const run=seconds=>{for(let i=0;i<seconds*60;i++)arena.step(1/60,{origin:eye,dir})}
  return {arena,own,run,heard,find:name=>own.find(s=>s.name===name)}
}
const standing=s=>s.members.filter(m=>m.standing).length

test('the farms keep to their budget, off the streets, and tell the animals where to stand',()=>{
  const {arena,own}=farms(),lines={x:[616,784,952],z:[-1176,-1008,-896]},bad=[]
  assert.ok(own.length<=40,own.length+' structures')
  assert.ok(own.reduce((n,s)=>n+s.members.length,0)<=600)
  for(const s of own){
    for(const m of s.members){
      if(m.p.y-m.s.y/2>6)continue
      const x=m.p.x,z=m.p.z
      if(x>608&&x<960&&z>-1184&&z<-888&&(lines.x.some(l=>Math.abs(l-x)<7.6)||lines.z.some(l=>Math.abs(l-z)<7.6)))bad.push(s.name+' '+m.id)
    }
  }
  assert.deepEqual(bad,[])
  const places=arena.city.places.filter(p=>['pasture','paddock','henyard'].includes(p.kind))
  assert.deepEqual([...new Set(places.map(p=>p.kind))].sort(),['henyard','paddock','pasture'])
})
test('barns, bins and glasshouses stand by themselves, and a bin without its lowest ring comes down',()=>{
  const {arena,own,run,find}=farms(),count=own.reduce((n,s)=>n+standing(s),0)
  run(2)
  assert.equal(own.reduce((n,s)=>n+standing(s),0),count)
  const store=find('Grain store'),m=store.ids.get('b00')
  arena.structures.strike(m,1e4,m.p.clone(),vec(1,0,0))
  run(.5)
  assert.ok(!store.ids.get('b03').standing&&!store.ids.get('b0lid').standing)
  assert.ok(store.ids.get('b13').standing)
})
