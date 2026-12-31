import test from 'node:test'
import assert from 'node:assert/strict'
import {caller} from './helpers/visitor.js'
import {bakedFile} from './helpers/models.js'
import {openModels} from '../src/game/model-file.js'
import {frontsOf} from '../src/game/close-bays.js'
import {loaded,offerCloseUps,clearCloseUps} from '../src/game/close-ups.js'
import {closeLeaves,doorway,houseNumber,lookOf} from '../src/game/portal.js'
import {drawLeaves,gatesOf} from '../src/game/openings.js'
import {MAT} from '../src/game/common.js'

const set=await openModels(bakedFile('lobby')),names=set.shapes.map(s=>s.name)
const sideOf=(b,gate)=>frontsOf(b,b.rows[0],gate.tile).find(f=>f.site.side===gate.door.side)

test('the baked entrances stay within their budget',()=>{
  const size=name=>set.shapes.find(s=>s.name===name).length/3
  for(const look of ['Deco','Modern','House']){
    assert.ok(size('portal'+look)<50000&&size('canopy'+look)<50000,look)
    for(const side of ['Left','Right'])assert.ok(size('leaf'+side+look)<10000,look)
  }
  assert.ok(bakedFile('lobby').length<700*1024)
})
test('a street door near by is a portal with its own leaves, open and closed',t=>{
  t.after(clearCloseUps)
  const {arena,b,him}=caller(26)
  t.after(()=>arena.dispose())
  const gate=[...gatesOf(b).values()].find(g=>g.closed&&g.tile.parts.some(a=>a.entry))
  assert.ok(gate,'it stands open')
  clearCloseUps()
  assert.equal(doorway(sideOf(b,gate).site),null,'without the models it stays plain')
  offerCloseUps(names)
  const check=(state,leaves)=>{
    const {tile}=gate,before=tile.parts.slice(),site=sideOf(b,gate).site,parts=doorway(site)
    assert.ok(parts,state)
    assert.ok(before.length===tile.parts.length&&before.every((a,i)=>a===tile.parts[i]),'what one can hit stays')
    assert.ok(!parts.some(a=>a.entry&&a.entry!=='strip'))
    assert.equal(parts.filter(a=>a.shape.startsWith('leaf')).length,leaves,state)
    assert.equal(parts.filter(a=>a.shape.startsWith('houseDigit')).length,houseNumber(b).length)
    assert.ok(parts.some(a=>a.mat===MAT.SIGN),'the name stays')
    for(const a of parts)if(/^(portal|canopy|leaf|houseDigit)/.test(a.shape))assert.ok(loaded.names.has(a.shape),a.shape)
  }
  check('open',0)
  assert.ok(lookOf(b))
  // Closed again.
  him.eye.set(him.eye.x+gate.door.dir.x*70,him.eye.y,him.eye.z+gate.door.dir.z*70)
  him.stand(40)
  assert.ok(!gate.closed,'closed')
  check('closed',2)
})
test('open leaves leave the way free',t=>{
  t.after(clearCloseUps)
  offerCloseUps(names)
  for(const b of [{index:1,residential:true},{index:2,style:4},{index:3,style:0}])for(const gap of [0,1]){
    const seen=[]
    assert.ok(closeLeaves(b,gap,(parts,p,q)=>seen.push({x:p.x,z:p.z,turn:2*Math.asin(q.y)})))
    assert.equal(seen.length,2)
    for(const [i,s] of [-1,1].entries()){
      const {x,z,turn}=seen[i],inner=s*x-.45*Math.cos(turn)
      if(gap)assert.ok(inner>.75,`${lookOf(b)} ${inner}`)
      else assert.ok(Math.abs(inner)<.02&&Math.abs(z)<.06&&!turn)
    }
  }
  assert.ok(typeof drawLeaves==='function')
})
