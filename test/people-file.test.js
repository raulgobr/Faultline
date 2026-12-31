import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {crc32,deflateRawSync} from 'node:zlib'
import {unpackPeople,CORNER} from '../src/render/people-file.js'
import {Library} from '../src/render/people-model.js'
import {loadArt,peopleFiles} from '../src/render/art.js'
import {people as json,packed,folder} from './helpers/people-file.js'

const read=name=>readFileSync(new URL(name,folder))

test('What the game reads from people.bin is byte for byte what tools/people/export.py had in hand',async()=>{
  assert.equal(json.packing,'columns')
  const out=new Uint8Array(await unpackPeople(json,packed))
  assert.equal(out.length,json.bytes)
  assert.equal(crc32(out),json.check)
  assert.ok(packed.length<out.length*.65,'packed to '+(packed.length/out.length).toFixed(2))
})
test('All corners lie before all triangles, side by side and without a gap',()=>{
  let corner=0,index=json.split
  for(const {name,close,lods} of json.models)for(const {vertices,indices} of [close,...lods]){
    assert.equal(vertices[0],corner,name)
    assert.equal(indices[0],index,name)
    corner+=vertices[1]*CORNER
    index+=indices[1]*2
  }
  assert.equal(corner,json.split)
  assert.equal(index,json.bytes)
})
test('The library opens the unpacked file with a close-up and three levels for everybody',async()=>{
  const library=new Library(json,await unpackPeople(json,packed))
  assert.equal(library.split,json.split)
  for(const m of library.models){
    assert.equal(m.lods.length,3,m.name)
    assert.ok(m.close.triangles>m.lods[0].triangles*2,m.name)
    assert.ok(m.close.triangles<=20000,`${m.name}: ${m.close.triangles}`)
  }
})
// The same steps as in export.py, for two small meshes with extreme numbers.
function columnsOf(bytes,at,n,first,m){
  const parts=[],zig=v=>(v<<1^v<<16>>31)&65535
  const wide=(from,step,count)=>{
    const low=new Uint8Array(count),high=new Uint8Array(count)
    for(let i=0,was=0;i<count;i++){
      const v=bytes[from+i*step]|bytes[from+i*step+1]<<8,z=zig((v-was)<<16>>16)
      was=v;low[i]=z&255;high[i]=z>>8
    }
    parts.push(low,high)
  }
  for(const k of [0,2,4,6,12,14])wide(at+k,CORNER,n)
  for(const k of [8,9,10,11,16,17,18,19,20,21,22,23])parts.push(Uint8Array.from({length:n},(_,i)=>bytes[at+k+i*CORNER]-(i?bytes[at+k+(i-1)*CORNER]:0)))
  wide(first,2,m)
  return parts
}
test('Any numbers survive the packing, also jumps from one end of the range to the other',async()=>{
  const n=[7,5],m=[9,6],split=(n[0]+n[1])*CORNER,bytes=new Uint8Array(split+(m[0]+m[1])*2)
  for(let i=0;i<bytes.length;i++)bytes[i]=i%5?i*73+(i>>3)*29:i%2?255:0
  const lods=[0,1].map(k=>({vertices:[k*n[0]*CORNER,n[k]],indices:[split+k*m[0]*2,m[k]]}))
  const parts=lods.flatMap(({vertices,indices})=>columnsOf(bytes,...vertices,...indices))
  const list={packing:'columns',bytes:bytes.length,split,models:[{close:lods[0],lods:[lods[1]]}]}
  assert.deepEqual(new Uint8Array(await unpackPeople(list,deflateRawSync(Buffer.concat(parts)))),bytes)
  await assert.rejects(()=>unpackPeople(list,deflateRawSync(Buffer.concat([...parts,Buffer.alloc(3)]))),/wrong length/)
})
test('A file without packing is taken as it is',async()=>{
  const data=new Uint8Array([1,2,3,4])
  assert.ok(await unpackPeople({models:[]},data)===data)
})
test('Every picture that the list names lies beside it, one relief for each sheet of colours',()=>{
  const {textures,relief,atlas}=json
  assert.equal(relief.length,textures.length)
  assert.equal(atlas.widths.length,textures.length)
  for(const name of [...textures,...relief])assert.ok(existsSync(new URL(name,folder)),name)
})
test('The loader hands over the unpacked file, the colours and the relief, and the offline page packs all of them',async t=>{
  const asked=[]
  t.mock.method(globalThis,'fetch',async url=>{
    const name=String(url).split('/').at(-1)
    asked.push(name)
    return {ok:true,blob:async()=>new Blob([name in {[peopleFiles.json]:1,[peopleFiles.data]:1}?read(name):name])}
  })
  globalThis.createImageBitmap=async blob=>({name:await blob.text()})
  try{
    const {people}=await loadArt({base:''})
    assert.equal(crc32(new Uint8Array(people.data)),json.check)
    assert.deepEqual(people.pictures.map(p=>p.name),json.textures)
    assert.deepEqual(people.relief.map(p=>p.name),json.relief)
  }finally{delete globalThis.createImageBitmap}
  const packer=readFileSync(new URL('../scripts/standalone.mjs',import.meta.url),'utf8')
  assert.match(packer,/\.\.\.cast\.textures,\.\.\.cast\.relief/)
})
