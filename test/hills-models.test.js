import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {openModels} from '../src/game/model-file.js'
import {forms,paints,timberHouse} from '../src/game/areas/hills-houses.js'

const FILE=new URL('../src/assets/models/hills.bin',import.meta.url)
const LIMIT=700*1024              // bytes
const HOUSE_NEAR=25000,HOUSE_FAR=3000   // triangles
const file=await readFile(FILE)
const set=await openModels(new Uint8Array(file))
const triangles=new Map(set.shapes.map(s=>[s.name,s.length/3]))
const named=/^hill[A-Z]|^pickets/
// What a list of parts costs to draw. A shape without a close-up stays as it is.
const cost=(parts,near)=>parts.reduce((n,a)=>n+(near&&triangles.get(a.shape+'+')||triangles.get(a.shape)||12),0)

test('every close-up of the suburb has a plain twin that costs less',()=>{
  const close=[...triangles.keys()].filter(name=>name.endsWith('+'))
  assert.ok(close.length>30)
  for(const name of close){
    const plain=name.slice(0,-1)
    // The picket fence keeps its plain shape in src/game/areas/hills-shapes.js.
    if(plain==='pickets')continue
    assert.ok(triangles.has(plain),plain+' is missing')
    assert.ok(triangles.get(plain)<triangles.get(name),plain+' is not the plainer one')
  }
})
test('the models of the suburb stay within their share of the file',()=>{
  assert.ok(file.length<LIMIT,`${file.length} bytes`)
})
test('houses use only models that exist and stay within their triangles',()=>{
  for(const name of Object.keys(forms)){
    const {members}=timberHouse(name,Object.keys(paints)[0]),parts=members.flatMap(m=>m.parts)
    for(const a of parts)if(named.test(a.shape))assert.ok(triangles.has(a.shape),`${name}: ${a.shape}`)
    const near=cost(parts,true),far=cost(parts.filter(a=>!a.fine),false)
    assert.ok(near<HOUSE_NEAR,`${name}: ${near} triangles close by`)
    assert.ok(far<HOUSE_FAR,`${name}: ${far} triangles from afar`)
  }
})
test('windows and doors of a house stand clear of each other and of the corners',()=>{
  // Half the width of a window with its casing and shutters, and of a door.
  const half=(a,shutters)=>a.door?.63*(a.w??1):a.w<1.3&&shutters?.97*a.w/1.05:a.w/2+.2
  for(const [name,f] of Object.entries(forms)){
    const long={fl:f.W/2+f.cut,br:f.W/2+f.cut,fr:f.W/2-f.cut,bl:f.W/2-f.cut,left:f.D,right:f.D}
    for(const [side,w] of Object.entries(long)){
      const holes=(f[side]??[]).map(a=>({x:a.x,y:a.door?1.55:a.y,half:half(a,name!=='bungalow')}))
      for(const [i,a] of holes.entries()){
        assert.ok(Math.abs(a.x)+a.half<w/2+.13,`${name} ${side}: an opening at ${a.x} reaches the corner`)
        for(const b of holes.slice(i+1))if(Math.abs(a.y-b.y)<1)assert.ok(Math.abs(a.x-b.x)>a.half+b.half-.06,`${name} ${side}: ${a.x} and ${b.x} overlap`)
      }
    }
  }
})
