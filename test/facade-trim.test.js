import test from 'node:test'
import assert from 'node:assert/strict'
import {facadesGLSL} from '../src/render/materials/facades.js'
import {facadeTrimGLSL} from '../src/render/materials/facade-trim.js'
import {curtainGLSL} from '../src/render/materials/facade-curtain.js'
import {skylineGLSL} from '../src/render/materials/skyline.js'
import {CLOSE_UP,RIGHT_HALF} from '../src/game/close-bays.js'
import {facadeParam} from '../src/game/geometry.js'
import {vec} from '../src/game/common.js'

const body=(source,name)=>source.match(new RegExp(`\\n\\w+ ${name}\\([^)]*\\)\\{([^]*?)\\n\\}`))?.[1]
// The mark that the shader looks for, run on the numbers of the game.
const [,step,count,low]=facadeTrimGLSL.match(/bool closeUp\(\)\{return mod\(floor\(seed\/(\d+)\.\),(\d+)\.\)>([\d.]+)/)
const modelled=seed=>Math.floor(seed/step)%count>Number(low)

test('the shader knows a modelled bay by the mark that close-bays.js leaves',()=>{
  const pane={p:vec(),s:vec(5.2,4,.36),mat:12,param:7,suite:93}
  for(const mark of [0,1,2,3,4,5])assert.ok(!modelled(facadeParam({...pane,glassEdge:mark})),'edge '+mark)
  for(const mark of [CLOSE_UP,RIGHT_HALF])assert.ok(modelled(facadeParam({...pane,glassEdge:mark})),'mark '+mark)
})

test('no relief is drawn on a wall that has it for real',()=>{
  for(const name of ['brickTrim','splay','stoneTrim','decoTrim'])
    assert.match(body(facadeTrimGLSL,name).trimStart(),/^if\(closeUp\(\)\)return;/,name)
})

test('no photograph with joints of its own lies under the drawn courses of stone',()=>{
  const wall=body(facadesGLSL,'stoneWall')
  assert.match(wall,/ashlar\(/)
  assert.ok(!/SANDSTONE|BRICK/.test(wall),'two sets of joints would cross')
})

test('a storey of machines has louvres from afar and from near by',()=>{
  assert.match(body(facadesGLSL,'facadeStorey'),/plantStorey\(a\)[^]*louvres\(m,a,/)
  assert.match(body(curtainGLSL,'curtainGlass'),/plantStorey\(a\)\)\{louvres\(s,a,/)
})

test('the weather is read once per pixel, before any layer needs it',()=>{
  const entry=body(facadesGLSL,'facadeSurface')
  assert.ok(entry.indexOf('readSoil(a)')>0)
  assert.ok(entry.indexOf('readSoil(a)')<entry.indexOf('facadeStorey(s,a)'))
  assert.equal(body(facadesGLSL,'readSoil').match(/texture\(/g).length,2)
  const panel=body(curtainGLSL,'curtainSurface')
  assert.ok(panel.indexOf('readSoil(a)')>0)
  assert.ok(panel.indexOf('readSoil(a)')<panel.indexOf('curtainGlass('))
})

test('light courts, belts and braces of the far shore fade over a pixel',()=>{
  const mass=body(skylineGLSL,'massOf')
  assert.ok(!/(?<!smooth)step\([^)]*(along|w\.y)/.test(mass),'a hard edge would crawl')
  assert.match(mass,/fwidth\(along\)/)
  assert.match(mass,/fwidth\(w\.y\)/)
})
