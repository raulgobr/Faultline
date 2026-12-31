import {test} from 'node:test'
import assert from 'node:assert/strict'
import {floraSet,speciesNames,tree,twinOf,woodShape,crownShape,TWINS} from '../src/game/flora.js'
import {CORNER} from '../src/game/model-file.js'
import {seeded} from '../src/game/common.js'

const set=floraSet(),shapes=new Map(set.shapes.map(s=>[s.name,s]))
const triangles=name=>shapes.get(name).length/3

test('every individual has a close-up, a normal version and two coarse crowns within their budgets',()=>{
  for(const name of speciesNames)for(let twin=0;twin<TWINS;twin++){
    const wood=woodShape(name+'Wood',twin),crown=level=>crownShape(name+'Crown0',level,twin)
    const close=triangles(wood+'+')+triangles(crown(0)+'+'),plain=triangles(wood)+triangles(crown(0))
    assert.ok(close>20000&&close<=30000,name+' '+twin+' close-up '+close)
    assert.ok(plain>4000&&plain<=7000,name+' '+twin+' normal '+plain)
    assert.ok(triangles(crown(1))<=420&&triangles(crown(2))<=170,name+' '+twin)
  }
})

test('the packed trees are whole: every index has a corner and nothing leaves its box by far',()=>{
  const {corners,indices}=set
  let last=0
  for(const s of shapes.values()){
    assert.equal(s.at,last,s.name)
    last+=s.count
    let highest=0
    for(let i=s.first;i<s.first+s.length;i++)highest=Math.max(highest,indices[i])
    assert.ok(highest<s.count,s.name)
    assert.ok(s.range>=.5&&s.range<.75,s.name+' reaches '+s.range)
    assert.equal(s.open,s.name.includes('Crown'),'leaves are seen from both sides, wood is not')
  }
  assert.equal(last*CORNER,corners.length)
})

test('leaves near the stem hang in the shade and those at the outline in the open',()=>{
  const view=new DataView(set.corners.buffer)
  for(const name of speciesNames){
    const {at,count,range}=shapes.get(name+'Crown0+')
    let inner=0,outer=0,a=0,b=0
    for(let i=0;i<count;i++){
      const o=(at+i)*CORNER,[x,y,z]=[0,2,4].map(k=>view.getInt16(o+k,true)/32767*range),r=Math.hypot(x,z)
      if(Math.abs(y)>.3)continue
      if(r<.2){inner+=set.corners[o+7];a++}
      if(r>.4){outer+=set.corners[o+7];b++}
    }
    assert.ok(a>50&&b>50&&inner/a<outer/b*.92,name+' '+(inner/a).toFixed(0)+' against '+(outer/b).toFixed(0))
  }
})

test('which individual a tree is comes from its own number and never changes',()=>{
  const seen=new Set()
  for(let seed=1;seed<60;seed++){
    const [wood]=tree(seeded(seed*7919),1,'oak'),twin=twinOf(wood)
    assert.ok(twin>=0&&twin<TWINS&&twin===twinOf({...wood}))
    // The shader reads the kind of bark from the whole part of this number.
    assert.equal(Math.floor(wood.param),3)
    seen.add(twin)
  }
  assert.equal(seen.size,TWINS)
})
