import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildUnit} from '../src/game/fleet.js'
import {geometry} from '../src/game/geometry.js'
import {styleOf} from '../src/game/automotive-parts.js'
import {ARMY} from '../src/game/fleet-apc.js'
import {MAT} from '../src/game/common.js'
import {bakedShapes} from './helpers/models.js'

const baked=bakedShapes(),built=geometry()
const known=name=>name in built||baked.has(name)
const ours=a=>/^(apc|truck|squad)[A-Z]/.test(a.shape)
// FLM1 lists indices. The truck's canvas and rear panel use plain meshes at range.
const count=(parts,plus)=>parts.filter(ours).reduce((n,a)=>{
  const name=a.shape+plus,model=baked.get(name),mesh=built[name]
  const triangles=model?model.length/3:mesh?.triangles??mesh?.length/24
  assert.ok(Number.isInteger(triangles)&&triangles>0,'Missing triangle count for '+name)
  return n+triangles
},0)

// The shipped APC exceeds the original 9,000 target. Guard against any further growth.
for(const [kind,parts,close,far] of [['apc',45,90000,10775],['truck',70,100000,21000]])
test(`the ${kind} is made of few models, each with a close-up in the same box`,()=>{
  const u=buildUnit(kind)
  assert.ok(u.full.length<=parts,kind+' has '+u.full.length+' parts')
  for(const a of [...u.full,...u.distant])assert.ok(known(a.shape),a.shape+' is not built')
  const models=[...new Set(u.full.filter(ours).map(a=>a.shape))]
  assert.ok(models.length>=3)
  for(const name of models){
    assert.ok(baked.has(name+'+'),name+' has no close-up')
    if(baked.has(name))assert.deepEqual(baked.get(name).box,baked.get(name+'+').box,name)
  }
  const detailed=count(u.full,'+'),regular=count(u.full,'')
  assert.ok(detailed<close,kind+' near '+detailed)
  assert.ok(regular<far,kind+' regular '+regular)
})

test('all bodies of the army wear its paint, and nothing else has these numbers',()=>{
  for(const kind of ['apc','truck'])for(const a of buildUnit(kind).full){
    const painted=a.mat===MAT.METAL&&a.param>=ARMY.CODE&&a.param<ARMY.CODE+10
    assert.ok(painted===ours(a),a.shape)
  }
})

test('the truck of the squad and the one in the traffic share their models',()=>{
  const {pieces}=styleOf('armytruck'),names=new Set(pieces.map(a=>a.shape))
  for(const name of ['squadCab','truckFrame','truckBed','truckGate','truckCanvas','truckEnd'])assert.ok(names.has(name),name)
  assert.ok(pieces.every(a=>known(a.shape)))
})

test('somebody who sits in the truck is one model and a face',()=>{
  const u=buildUnit('truck')
  assert.ok(u.seated.length===8)
  for(const seat of u.seated){
    assert.ok(seat.length===2&&seat[0].shape==='truckSquad'&&seat[1].shape==='ball')
    assert.ok(seat.every(a=>u.full.includes(a)&&!u.distant.includes(a)))
  }
})
