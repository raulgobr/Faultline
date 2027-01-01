import test from 'node:test'
import assert from 'node:assert/strict'
import {model,pack,half} from '../tools/models/pack.mjs'
import {CORNER,modelList,openModels,openIndices,packIndices,narrow,join,split,unpacker,Unpackers} from '../src/game/model-file.js'
import {block,Mesh,vertex} from '../src/game/automotive-mesh.js'
import {FINISH} from '../src/game/finishes.js'
import {closeUps,offerCloseUps} from '../src/game/close-ups.js'
import {Batch} from '../src/game/batches.js'
import {modelSets} from '../src/render/art.js'
import {geometry} from '../src/game/geometry.js'
import {bakedFile,bakedSets,bakedShapes} from './helpers/models.js'

const corner=(set,shape,i)=>{
  const v=new DataView(set.corners.buffer,set.corners.byteOffset+(shape.at+i)*CORNER,CORNER)
  const ten=(x,at)=>(x<<22-at>>22)/511,n=v.getInt32(8,true)
  return {p:[0,2,4].map(o=>v.getInt16(o,true)/32767*shape.range),finish:v.getUint8(6),open:v.getUint8(7),n:[ten(n,0),ten(n,10),ten(n,20)]}
}
test('byte planes and index steps survive packing',()=>{
  const bytes=Uint8Array.from({length:96},(_,i)=>i*37&255),index=Uint32Array.from([0,1,2,2,1,70000,5,0])
  assert.deepEqual(join(split(bytes,16),16),bytes)
  assert.deepEqual(openIndices(packIndices(index)),index)
  assert.ok(narrow(index)===index,'70000 needs four bytes')
  assert.deepEqual(narrow(Uint32Array.of(0,65534,7)),Uint16Array.of(0,65534,7))
  const last=Uint32Array.of(0,65535,7)
  assert.ok(narrow(last)===last,'65535 in two bytes would start a new shape')
  assert.equal(half(1),0x3c00)
  assert.equal(half(-2),0xc000)
  assert.equal(half(0),0)
})
test('a model comes back with its places, normals and finishes',async()=>{
  const mesh=block([1,2,3],[2,1,.5],.05)
  const file=pack([model({name:'a+',box:{p:[1,2,3],s:[2,1,.5]},parts:[[FINISH.CHROME,mesh],[FINISH.OWN,block([1,2.8,3],[.2,.4,.2],.01)]]})])
  const set=await openModels(new Uint8Array(file)),[shape]=set.shapes
  assert.equal(shape.name,'a+')
  assert.equal(shape.length/3,mesh.triangles*2)
  let top=-1,own=0
  for(const i of new Set(set.indices)){
    const c=corner(set,shape,i)
    assert.ok(Math.abs(Math.hypot(...c.n)-1)<.01)
    if(c.finish===FINISH.CHROME)assert.ok(c.p.every(x=>Math.abs(x)<=.501))
    else own++
    top=Math.max(top,c.p[1])
  }
  assert.ok(own>0)
  assert.ok(Math.abs(top-1)<.01,'a close-up may reach beyond the box of its part')
})
test('the text for the worker unpacks a file by itself',async()=>{
  const file=new Uint8Array(pack([model({name:'a',parts:[[FINISH.STEEL,block([0,0,0],[2,1,.5],.05)]]})]))
  const answers=[],receive=new Function('postMessage','let onmessage;'+unpacker()+';return onmessage')((...a)=>answers.push(a))
  const asked=await openModels(file,async data=>{await receive({data});return answers[0][0]}),set=await openModels(file)
  assert.deepEqual(asked,set)
  assert.deepEqual(answers[0][1],[asked.corners.buffer,asked.indices.buffer])
  await openModels(file,data=>receive({data:{...data,corners:data.corners-16}}))
  assert.match(answers[1][0],/damaged/)
})
test('corners in a slot are darker than open ones',async()=>{
  const wall=[block([-.06,0,0],[.1,1,1],.001),block([.06,0,0],[.1,1,1],.001)]
  const set=await openModels(new Uint8Array(pack([model({name:'slot',parts:wall.map(m=>[FINISH.STEEL,m])})]))),[shape]=set.shapes
  const seen=[...new Set(set.indices)].map(i=>corner(set,shape,i))
  const inner=seen.filter(c=>Math.abs(c.p[0]*.22)<.02&&Math.abs(c.n[0])>.9),outer=seen.filter(c=>Math.abs(c.p[0]*.22)>.1&&Math.abs(c.n[0])>.9)
  assert.ok(inner.length&&outer.length)
  assert.ok(Math.max(...inner.map(c=>c.open))<Math.min(...outer.map(c=>c.open)))
})
test('splitting long edges leaves no gap and keeps the area',()=>{
  const a=vertex([0,0,0],[0,0,1]),b=vertex([1,0,0],[0,0,1]),c=vertex([0,1,0],[0,0,1]),mesh=new Mesh([a,b,c])
  const m=model({name:'t',box:{p:[0,0,0],s:[1,1,1]},parts:[[FINISH.STEEL,mesh]],edge:.2,shade:false})
  assert.ok(m.index.length/3>30)
  const v=new DataView(m.corners.buffer,m.corners.byteOffset),at=i=>[0,2].map(o=>v.getInt16(i*CORNER+o,true)/32767*m.range)
  const borders=new Map()
  let area=0
  for(let i=0;i<m.index.length;i+=3){
    const t=[0,1,2].map(k=>m.index[i+k]),[p,q,r]=t.map(at),size=((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]))/2
    assert.ok(size>0,'a piece is turned over')
    area+=size
    for(let k=0;k<3;k++){const key=t[k]+'>'+t[(k+1)%3];borders.set(key,(borders.get(key)??0)+1)}
  }
  assert.ok(Math.abs(area-.5)<.001)
  // An edge without its opposite lies on the outline of the whole triangle.
  for(const [key,n] of borders){
    const [i,j]=key.split('>').map(Number),middle=[0,1].map(k=>(at(i)[k]+at(j)[k])/2)
    assert.equal(n,1)
    if(!borders.has(j+'>'+i))assert.ok(middle[0]<.002||middle[1]<.002||middle[0]+middle[1]>.998)
  }
})
test('near things use close-ups, all others keep their shapes',()=>{
  closeUps.clear()
  offerCloseUps(['door+','plain'])
  const batch=new Batch(),part={p:{x:0,y:0,z:0},s:{x:1,y:1,z:1},q:{x:0,y:0,z:0,w:1}}
  batch.close.parts([{...part,shape:'door'},{...part,shape:'box'}])
  batch.parts([{...part,shape:'door'}])
  assert.deepEqual([...batch.shapes].map(([name,list])=>[name,list.count]),[['door+',1],['box',1],['door',1]])
  closeUps.clear()
})
// A baked shape takes the place of the plain one of the same name everywhere in
// the city, so doing that needs a name on this list.
const REPLACED=new Set(['linerFin',
  'jetSeat','jetPilot','jetLegNose','jetLegMain','jetLegMainL','jetRocket','jetBomb',
  'vessel','tankerKit','tankerSides','taxiMarks','taxiLamp','taxiBase','worksetTwin','worksetLight'])
test('no two models share a name',()=>{
  const plain=geometry(),owner=new Map()
  for(const set of bakedSets())for(const {name} of modelList(bakedFile(set)).list.shapes){
    assert.ok(!owner.has(name),name+' is in '+owner.get(name)+' and in '+set)
    owner.set(name,set)
    // All airliners have a plain twin for the canvas, see airliner-mesh.js.
    if(plain[name])assert.ok(REPLACED.has(name)||set==='airliners',name+' of '+set+' would replace a plain shape')
  }
})
// These are drawn right before the eye only and by their own name.
const ALONE=/^(market|hospital|bed|crop|pit|litter)/
test('every baked file is known, whole and names real shapes',async()=>{
  const plain=geometry(),all=bakedShapes()
  for(const set of bakedSets()){
    assert.ok(modelSets.includes(set),set+' is not in modelSets')
    const {shapes,corners,indices}=await openModels(bakedFile(set))
    for(const s of shapes){
      assert.ok((s.at+s.count)*CORNER<=corners.length&&s.first+s.length<=indices.length&&s.length%3===0,s.name)
      if(s.name.endsWith('+')&&!ALONE.test(s.name))assert.ok(plain[s.name.slice(0,-1)]||all.has(s.name.slice(0,-1)),s.name+' has no plain shape')
    }
  }
})
test('the threads get every file at once, and what they cannot do is done here',async()=>{
  const pieces=['a','b','c','d'].map((name,i)=>new Uint8Array(pack([model({name,parts:[[FINISH.STEEL,block([0,0,0],[2,1+i,.5],.05)]]})])))
  const workers=[],usual=globalThis.Worker
  globalThis.Worker=class{
    constructor(){workers.push(this);this.asked=[]}
    postMessage(data){this.asked.push(data)}
    terminate(){this.gone=true}
  }
  try{
    const threads=new Unpackers(2),opened=Promise.all(pieces.map(bytes=>threads.open(bytes)))
    await null
    assert.deepEqual(workers.map(w=>w.asked.length),[2,2],'nobody waits for an answer')
    // The first thread works, but its second file is damaged. The other breaks down.
    const receive=new Function('postMessage','let onmessage;'+unpacker()+';return onmessage')(data=>workers[0].onmessage({data}))
    workers[0].asked[1].corners-=16
    await Promise.all(workers[0].asked.map(data=>receive({data})))
    workers[1].onerror()
    assert.deepEqual(await opened,await Promise.all(pieces.map(bytes=>openModels(bytes))))
    // Later files find the working thread or, at the broken one, the page.
    workers[0].postMessage=data=>receive({data})
    for(const bytes of pieces)assert.deepEqual(await threads.open(bytes),await openModels(bytes))
    assert.equal(workers[1].asked.length,2)
    threads.close()
    assert.ok(workers.every(w=>w.gone))
  }finally{globalThis.Worker=usual}
})
test('a thread that falls silent does not hold up loading',async t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const usual=globalThis.Worker,bytes=new Uint8Array(pack([model({name:'a',parts:[[FINISH.STEEL,block([0,0,0],[2,1,.5],.05)]]})]))
  globalThis.Worker=class{postMessage(){} terminate(){}}
  try{
    const threads=new Unpackers(1),opened=threads.open(bytes)
    let ready=false
    opened.then(()=>ready=true)
    await null
    t.mock.timers.tick(12000)
    await new Promise(setImmediate)
    assert.ok(!ready,'it gets twelve seconds')
    t.mock.timers.tick(1000)
    assert.deepEqual(await opened,await openModels(bytes))
    threads.close()
  }finally{globalThis.Worker=usual}
})
