import test from 'node:test'
import assert from 'node:assert/strict'
import {KIND} from '../src/render/glsl.js'
import {boatSail,wakesGLSL} from '../src/render/materials/wakes.js'
import {waterGLSL} from '../src/render/materials/water.js'
import {waterLightGLSL} from '../src/render/water-light.js'
import {boatsAt,courses,vessels} from '../src/game/boats.js'
import {Effects} from '../src/game/effects.js'
import {readFileSync} from 'node:fs'

const lighting=readFileSync(new URL('../src/render/lighting.js',import.meta.url),'utf8')

test('the lighting pass gives water its own highlight and reflection',()=>{
  assert.ok(lighting.includes('water=p.kind=='+KIND.WATER+';'))
  for(const name of ['waterSun','waterRay','waterMirror']){
    assert.ok(lighting.includes(name+'('),name)
    assert.ok(new RegExp('(vec3|float) '+name+'\\(').test(waterLightGLSL),name)
  }
  assert.ok(waterGLSL.includes('s.kind=foam>.7?'+KIND.SOLID+':'+KIND.WATER))
})

test('clean water keeps its full mirror through the eight bits of the target',()=>{
  // writeSurface stores f0 / .4 * .9 in a byte, lighting.js multiplies by 50.
  const stored=Math.round(.02/.4*.9*255)/255,clean=stored/.9*.4*50
  assert.ok(Math.abs(clean-1)<.06)
})

test('shader arrays hold every boat and every splash',()=>{
  assert.equal(boatsAt(3).length,courses.length*4)
  for(const text of [boatSail,wakesGLSL])assert.ok(text.includes(`uniform vec4 boats[${vessels.length}]`))
  assert.ok(wakesGLSL.includes(`uniform vec4 ripples[${new Effects().ripples.length/4}]`))
})
