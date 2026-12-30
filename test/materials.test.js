import test from 'node:test'
import assert from 'node:assert/strict'
import {materialCommon} from '../src/render/materials/common.js'
import {materialSource,materialMain} from '../src/render/materials/index.js'

const source=(materialCommon+materialSource).replace(/\/\/.*$/gm,'').replace(/\/\*[^]*?\*\//g,'')
const defined=[...source.matchAll(/^(?:void|bool|float|vec[234]|mat[234]|int|uint) (\w+)\(([^)]*)\)\s*\{/gm)]

test('every material function has one definition',()=>{
  // Overloads differ in their parameters, two agents writing the same helper do not.
  const seen=new Map()
  for(const [,name,parameters] of defined){
    const types=parameters.split(',').map(p=>p.trim().split(/\s+/).slice(0,-1).filter(w=>!['in','const'].includes(w)).join(' ')).join()
    assert.ok(!seen.has(name+types),`${name}(${types}) is defined twice`)
    seen.set(name+types,true)
  }
  assert.ok(seen.size>20)
})

test('the material switch only calls functions that exist',()=>{
  const names=new Set(defined.map(d=>d[1]))
  for(const [,name] of materialMain.matchAll(/(\w+)\(s\)/g))assert.ok(names.has(name),`${name} is missing`)
})

test('no identifier is reserved by the shading language',()=>{
  const reserved=/\b(attribute|varying|coherent|volatile|restrict|readonly|writeonly|resource|noperspective|patch|sample|subroutine|common|partition|active|asm|class|union|enum|typedef|template|this|goto|inline|noinline|public|static|extern|external|interface|long|short|double|half|fixed|unsigned|superp|input|output|filter|sizeof|cast|namespace|using)\b/
  const word=source.match(reserved)
  assert.ok(!word,`${word?.[0]} is a reserved word`)
})

test('braces and brackets close in every material file',()=>{
  for(const [open,close] of ['{}','()','[]'])assert.equal(source.split(open).length,source.split(close).length,open+close)
})
