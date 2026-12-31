import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {modelList} from '../src/game/model-file.js'
import {glassShape,gridShape,pierShape,richer,steelShape} from '../src/game/close-towers.js'
import {MAT as M,part} from '../src/game/common.js'
import {makeTower} from '../src/game/district.js'
import {facadeTrimGLSL} from '../src/render/materials/facade-trim.js'
import {hash12} from '../src/render/block-walls.js'

const file=readFileSync(new URL('../src/assets/models/curtain.bin',import.meta.url))
const baked=new Map(modelList(new Uint8Array(file)).list.shapes.map(s=>[s.name,s]))
const chooser=[glassShape,gridShape,,pierShape,,steelShape]

test('Every bay that a tower may ask for has been baked',()=>{
  const asked=new Set()
  for(const style of [0,1,3,5])for(let index=0;index<113;index++)for(let f=1;f<20;f++)for(const d of [0,.2,.9])for(const h of [0,.45,.9])
    asked.add(chooser[style]({b:{style,index},f,dice:()=>d,house:()=>h}))
  for(const name of asked)assert.ok(baked.has(name),name)
  // Storeys for machines, windows that stand open, blades against the sun.
  for(const kind of ['curtain3LowP','curtain4HighS','piers2P','piers4B','steelP','gridWideHighB'])assert.ok(asked.has(kind),kind)
})
test('Fins, ledges and corner posts get their rich shape in the same box',()=>{
  const seen=new Set()
  for(const style of [0,1,3,5]){
    const b=makeTower(0,0,5,5,8,style,()=>.4,style)
    for(const row of b.rows)for(const tile of row.tiles)for(const a of tile.parts){
      const rich=richer(a,style)
      if(rich===a)continue
      seen.add(rich.shape)
      assert.ok(rich.p===a.p&&rich.s===a.s&&rich.color===a.color&&rich.mat===a.mat)
      assert.ok(baked.has(rich.shape),rich.shape)
    }
  }
  assert.deepEqual([...seen].sort(),['pierFin','steelFin','towerCourse','towerLedge','towerPost'])
  // Whatever has a shape of its own already keeps it.
  const own={...part(0,0,0,.28,4,.93,0,M.CONCRETE),pillar:true,shape:'drum'}
  assert.ok(richer(own,3)===own)
})
test('The bays keep to their budget and to the box of the panel',()=>{
  assert.ok(file.length<700*1024,file.length+' bytes')
  for(const [name,{length,size,range}] of baked){
    assert.ok(length/3<=2100,name+' has '+length/3+' triangles')
    if(size[0]!==5.2||size[1]!==4)continue
    assert.ok(Math.abs(size[2]-.36)<1e-3,name)
    // Shades and sashes reach out, but nobody bumps into them.
    assert.ok(range*size[2]<.18+.45,name+' stands out too far')
  }
})
test('Louvres stand in the storeys where the far view draws them',()=>{
  // plantStorey() of the shader. When it changes, plant() in close-towers.js has to follow.
  assert.match(facadeTrimGLSL,/a\.level>4\.5&&\s*mod\(a\.level\+floor\(a\.luck\.w\*11\.\),13\.\)<\.5/)
  let count=0
  for(let index=0;index<60;index++)for(let f=1;f<30;f++){
    const drawn=f>4&&(f+Math.floor(hash12(index,67.9)*11))%13===0
    const name=steelShape({b:{style:5,index},f,dice:()=>.5,house:()=>.9})
    assert.ok(name.endsWith('P')===drawn,name+' in storey '+f+' of tower '+index)
    count+=drawn
  }
  assert.ok(count>60)
})
