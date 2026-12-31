import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,seeded} from '../src/game/common.js'
import {closeUps} from '../src/game/close-ups.js'
import {CrowdRig} from '../src/game/crowd-model.js'
import {weaponPieces} from '../src/game/weapon-mesh.js'
import {wardrobe} from '../src/game/wardrobe.js'
import {outfit} from '../src/game/crowd-outfit.js'
import {bakedShapes} from './helpers/models.js'

const NAMES=['rifleMetal','rifleGrip','shotgunMetal','shotgunGrip','pistol','branch']

test('every weapon in the hands of crews has a close-up of the same size',()=>{
  const baked=bakedShapes(),plain=weaponPieces()
  for(const name of NAMES){
    const shape=baked.get(name+'+')
    assert.ok(shape,name+'+ is missing')
    assert.ok(shape.length/3>800&&shape.length/3<9000,`${name}: ${shape.length/3} triangles`)
    // The renderer scales a close-up to the box of the plain part.
    plain[name].s.forEach((x,k)=>assert.ok(Math.abs(x-shape.size[k])<.001,`${name}: side ${k}`))
  }
})
test('only somebody near enough for a close-up holds the close-up of the weapon',()=>{
  const soldier=near=>{
    const a={id:4,role:'truck',p:vec(3,.02,60),face:vec(0,0,1),v:vec(),aim:vec(0,0,1),nozzle:vec(3,1.38,60.43),speed:0,phase:0,pending:0,panic:0,recover:0,
      aiming:true,crouch:0,prone:0,lean:0,style:{...wardrobe('truck',seeded(5)),size:1},figure:{raise:1,brace:0,look:0,yaw:0,lift:0,near}}
    outfit(a.style,a.role)
    const rig=new CrowdRig()
    rig.begin()
    rig.draw(a,0)
    return rig.parts.map(m=>m.shape).filter(shape=>shape.startsWith('rifle'))
  }
  const before=new Map(closeUps)
  closeUps.set('rifleMetal','rifleMetal+').set('rifleGrip','rifleGrip+')
  try{
    assert.deepEqual(soldier(0),['rifleMetal','rifleGrip'])
    assert.deepEqual(soldier(1),['rifleMetal+','rifleGrip+'])
  }finally{
    closeUps.clear()
    for(const [name,shape] of before)closeUps.set(name,shape)
  }
})
