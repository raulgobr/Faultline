import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {openModels,CORNER} from '../src/game/model-file.js'
import {cabin,furnish,EXTENT} from '../src/game/cabin-parts.js'
import {plainCabin} from '../src/game/cabin-plain.js'
import {styleOf} from '../src/game/automotive-parts.js'
import {buildUnit} from '../src/game/fleet.js'
import {geometry} from '../src/game/geometry.js'
import {FINISH} from '../src/game/finishes.js'

const file=await openModels(new Uint8Array(readFileSync(new URL('../src/assets/models/cabin.bin',import.meta.url))))
const shapes=new Map(file.shapes.map(s=>[s.name,s]))
const driver={skin:0xcfa892,coat:0x263e59}
const KINDS=['car','cab','suv','hatch','van'],ALL=[...KINDS,'lorry','tanker']
const triangles=parts=>parts.reduce((n,a)=>n+shapes.get(a.shape).length/3,0)

test('every part of a cabin is a baked model in the box it was made for',()=>{
  for(const kind of ALL)for(let serial=0;serial<12;serial++)for(const a of cabin(serial,styleOf(kind),driver)){
    const shape=shapes.get(a.shape)
    assert.ok(shape,kind+' lacks '+a.shape)
    for(const [k,axis] of ['x','y','z'].entries())assert.ok(Math.abs(shape.size[k]-a.s[axis])<1e-3,a.shape+' '+axis)
  }
  assert.ok(Object.values(EXTENT).every(s=>s.length===3))
})
test('a cabin with its driver is four parts and stays inside the budget',()=>{
  for(const kind of ALL)for(let serial=0;serial<12;serial++){
    const parts=cabin(serial,styleOf(kind),driver)
    assert.ok(parts.length<=4&&parts.at(-1).rider)
    assert.ok(triangles(parts)<=12000,kind+' '+triangles(parts))
    assert.equal(new Set(parts.map(a=>a.cabin)).size,1)
    assert.ok(!cabin(serial,styleOf(kind),null).some(a=>a.rider))
  }
})
test('patrol car, ambulance and fire engine have a cabin with somebody in it',()=>{
  for(const kind of ['patrol','ambulance','engine']){
    const u=buildUnit(kind),pane=u.parts.find(a=>a.cabin>=16000)
    assert.ok(u.inside.at(-1).rider&&u.inside.every(a=>shapes.has(a.shape)&&a.cabin===pane.cabin),kind)
    assert.ok(triangles(u.inside)<=12000,kind+' '+triangles(u.inside))
    assert.ok(pane.cabin<16384,'fourteen bits hold the number')
  }
  assert.ok(!buildUnit('apc').inside)
})
test('the corners have sound normals and known finishes, and some occlusion',()=>{
  const view=new DataView(file.corners.buffer,file.corners.byteOffset),known=new Set(Object.values(FINISH))
  let dark=0
  for(let o=0;o<file.corners.length;o+=CORNER){
    const n=view.getInt32(o+8,true),l=Math.hypot((n<<22>>22)/511,(n<<12>>22)/511,(n<<2>>22)/511)
    assert.ok(Math.abs(l-1)<.01)
    assert.ok(known.has(view.getUint8(o+6)))
    if(view.getUint8(o+7)<200)dark++
  }
  assert.ok(dark>file.corners.length/CORNER*.2)
})
test('the steering wheel follows the front wheels, and a wreck shows nobody',()=>{
  const style=styleOf('car'),car={cabin:cabin(3,style,driver),steering:[{angle:0}]},drawn=[]
  const rooms={parts:(parts,p,q,tag,from,to)=>drawn.push([to-from,tag])},wheel=car.cabin.find(a=>a.helm),before=wheel.q.clone()
  furnish(rooms,car.cabin,car)
  assert.ok(wheel.q.angleTo(before)<1e-6)
  car.steering[0].angle=.2
  furnish(rooms,car.cabin,car)
  assert.ok(wheel.q.angleTo(before)>.5)
  car.wrecked=true
  furnish(rooms,car.cabin,car)
  assert.ok(drawn[0][0]===4&&!drawn[0][1]&&drawn[2][0]===3&&drawn[2][1]>0)
})
test('the canvas renderer gets the same cabin from simple shapes',()=>{
  const known=geometry()
  for(const kind of KINDS){
    const style=styleOf(kind),car={modelId:5,driver,cabin:cabin(5,style,driver)},plain=plainCabin(car,style)
    assert.ok(plain.length>8&&plain.some(a=>a.rider)&&plain===plainCabin(car,style))
    assert.ok(plain.every(a=>known[a.shape]&&a.cabin===car.cabin[0].cabin))
  }
})
