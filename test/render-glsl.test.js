import {test} from 'node:test'
import assert from 'node:assert/strict'
import {materialMain,materialSource} from '../src/render/materials/index.js'
import {frameBlock,lightBlock,mathGLSL,brdfGLSL,surfaceGLSL,readGLSL,KIND} from '../src/render/glsl.js'
import {MAT} from '../src/game/common.js'
import {declarations,reachable,count} from './helpers/glsl.js'
import {smallArena,smallEffects,smallRenderer,smallView} from './helpers/scene.js'

// Every program that the game links, by its label.
function programs(){
  const {gl,renderer}=smallRenderer(),arena=smallArena(),all=new Map()
  for(const quality of ['high','medium','low']){
    arena.time+=.1
    renderer.render(arena,smallView({quality}),smallEffects())
  }
  for(const p of gl.live.Program)all.set(p.shaders.map(s=>s.source).join('\n//---\n'),p)
  return [...all.values()]
}
const linked=programs()
const label=p=>p.shaders[1].source.replace(/\s+/g,' ').slice(-90)

test('No program declares a name twice',()=>{
  assert.ok(linked.length>=12)
  for(const p of linked)for(const {source} of p.shaders){
    const seen=new Map()
    for(const d of declarations(source)){
      if(d.kind==='prototype')continue
      // Functions may share a name when their parameters differ.
      const key=d.kind==='function'?d.name+'('+d.signature+')':d.name
      for(const other of [key,d.kind==='function'?d.name:null])if(other){
        const last=seen.get(other)
        assert.ok(!last||last==='function'&&d.kind==='function'&&other===d.name,key+' is declared twice in …'+label(p))
      }
      seen.set(key,d.kind)
      if(d.kind==='function')seen.set(d.name,'function')
      if(d.kind==='block')for(const f of d.fields){
        assert.ok(!seen.has(f.name),f.name+' is declared twice in …'+label(p))
        seen.set(f.name,'member')
      }
    }
  }
})
test('The shared chunks can be combined in any program',()=>{
  const names=declarations(frameBlock+lightBlock+mathGLSL+brdfGLSL+surfaceGLSL+readGLSL)
    .flatMap(d=>d.kind==='block'?d.fields.map(f=>f.name):[d.name+(d.signature??'')])
  assert.equal(new Set(names).size,names.length)
  // The kind of a surface shares one channel with its roughness.
  const kinds=Object.values(KIND)
  assert.ok(kinds.every((k,i)=>k===i))
})
test('No shader text has a hole where a constant is missing',()=>{
  for(const p of linked)for(const {source} of p.shaders)
    assert.ok(!/undefined|NaN|null|\[object/.test(source.replace(/\/\/.*$/gm,'')),label(p))
})
test('The weather of a look reaches the surfaces, the light on them, the air and the last pass',()=>{
  // Each kind of program is recognised by a texture of its own.
  for(const own of ['pbrColor','shadeMap','dustNoise','glowMap']){
    const readers=linked.filter(p=>p.uniforms.has(own)&&reachable(declarations(p.shaders[1].source)).has('climate'))
    assert.ok(readers.length,'the program with '+own+' ignores the weather')
  }
})
test('Every program links within the sixteen texture units that WebGL 2 guarantees to a shader',()=>{
  for(const p of linked){
    assert.equal(p.problem,'',label(p))
    for(const {source} of p.shaders){
      const list=declarations(source),live=reachable(list)
      const samplers=list.filter(d=>d.kind==='uniform'&&/sampler/.test(d.type)&&live.has(d.name))
      const total=samplers.reduce((n,d)=>n+count(d,list),0)
      assert.ok(total<=16,total+' samplers: '+samplers.map(d=>d.name)+' in …'+label(p))
    }
  }
})
test('Vertex outputs and fragment inputs agree in name, type and interpolation',()=>{
  const side=(source,kind)=>new Map(declarations(source).filter(d=>d.kind===kind)
    .map(d=>[d.name,d.type+(d.qualifiers.includes('flat')?' flat':'')]))
  for(const p of linked){
    const [vertex,fragment]=p.shaders.map(s=>s.source),out=side(vertex,'out'),used=reachable(declarations(fragment))
    for(const [name,type] of side(fragment,'in')){
      if(used.has(name))assert.equal(out.get(name),type,name+' in …'+label(p))
    }
  }
})

// GLSL and JavaScript agree on the syntax of this switch. Ask it about a part
// of a building, high above anything that lies on the ground.
// The sheets of the power station, army paint, armour and Goliath are told by their seed, which is 0 here.
// Whatever the switch asks is answered with no, except `yes` and the sheets of the power station.
const questions=[...new Set([...materialMain.matchAll(/\b(\w+)\(/g)].map(m=>m[1]))].filter(n=>!/^(if|mod)$|Surface$/.test(n))
const choices=new Function('id','seed','device','w','mod',...questions,materialMain.replace(/(\w+Surface)\(s\b[^;]*;/g,'return "$1";'))
const choose=(id,yes)=>choices(id,0,0,{x:0,y:30,z:0},(a,b)=>a%b,...questions.map(q=>code=>q===yes||q==='plantPart'&&id===19&&code>=100))
test('Every material of the game reaches a surface function of its own',()=>{
  const defined=new Set(declarations(materialSource).filter(d=>d.kind==='function'&&/^Surface\b/.test(d.signature)).map(d=>d.name))
  // Crater earth has no name in MAT. Facades come in six styles.
  const ids=new Set([...Object.values(MAT),39,...Array.from({length:6},(_,i)=>MAT.FACADE+i)])
  for(const id of ids)assert.ok(defined.has(choose(id)),'material '+id+' calls '+choose(id))
  for(const q of questions)assert.ok(defined.has(choose(0,q)),q+' leads to '+choose(0,q))
  assert.equal(choose(0,'airlinerPart'),'airlinerSurface')
  // Plain parts, concrete, roofs, broken walls, brick and timber belong to
  // the building itself. Everything else must not look like concrete.
  const fallback=choose(-1),own=new Set([MAT.PLAIN??0,MAT.CONCRETE,MAT.ROOF,MAT.WALL,MAT.BRICK,MAT.WOOD,31,34,35,36,38])
  for(const [name,id] of Object.entries(MAT))if(choose(id)===fallback)assert.ok(own.has(id),name+' ('+id+') has no material of its own')
})
