import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {MAT} from '../src/game/common.js'
import {CORNER,openModels} from '../src/game/model-file.js'
import {FINISH} from '../src/game/finishes.js'
import {styleOf} from '../src/game/automotive-parts.js'
import {TANK,around,skin,angle,tankerShapes} from '../src/game/automotive-tanker.js'
import {taxiShapes,roofAt,SIGN} from '../src/game/automotive-taxi.js'

const file=await openModels(new Uint8Array(readFileSync(new URL('../src/assets/models/tanker.bin',import.meta.url))))
const baked=new Map(file.shapes.map(s=>[s.name,s])),plain={...tankerShapes(),...taxiShapes()}

test('Every piece of the tanker and the taxi is baked for the street and for a close look, around one box',()=>{
  for(const [name,{box}] of Object.entries(plain))for(const key of [name,name+'+']){
    const shape=baked.get(key)
    assert.ok(shape,key+' is not in the file')
    assert.ok(shape.size.every((x,k)=>Math.abs(x-box.s[k])<1e-3),key+' was baked around another box')
  }
  assert.equal(baked.size,Object.keys(plain).length*2)
})
test('Close-ups are rich and what is seen from afar stays light',()=>{
  const sum=(names,plus)=>names.reduce((n,name)=>n+baked.get(name+plus).length/3,0)
  const tank=Object.keys(tankerShapes()),taxi=Object.keys(taxiShapes())
  assert.ok(sum(tank,'+')>35000&&sum(tank,'+')<80000,'tank '+sum(tank,'+'))
  assert.ok(sum(tank,'')<8000,'tank from afar '+sum(tank,''))
  assert.ok(sum(taxi,'+')>4000&&sum(taxi,'+')<20000,'taxi '+sum(taxi,'+'))
  assert.ok(sum(taxi,'')<3000,'taxi from afar '+sum(taxi,''))
})
test('White paint beside the barrel is not baked dark: the shader takes low light for grease',()=>{
  const bright=name=>{
    const shape=baked.get(name),{corners,indices}=file,v=new DataView(corners.buffer,corners.byteOffset,corners.byteLength)
    let area=0,light=0
    for(let i=shape.first;i<shape.first+shape.length;i+=3){
      const at=[0,1,2].map(k=>(shape.at+indices[i+k])*CORNER)
      if(v.getUint8(at[0]+6)!==FINISH.WHITE)continue
      const [a,b,c]=at.map(o=>[0,1,2].map(k=>v.getInt16(o+k*2,true)/32767*shape.range*shape.size[k]))
      const e=b.map((x,k)=>x-a[k]),f=c.map((x,k)=>x-a[k])
      const size=Math.hypot(e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0])
      area+=size
      light+=size*at.reduce((sum,o)=>sum+v.getUint8(o+7)/255,0)/3
    }
    return light/area
  }
  for(const name of ['tankerSides','tankerSides+','tankerKit+'])assert.ok(bright(name)>.7,name+' '+bright(name).toFixed(2))
})
test('Stripes and letters follow the barrel, whose sides match its box',()=>{
  const {a,b,y}=TANK
  for(const way of [-2.4,-1.7,-.4,0,.9,1.6,3]){
    const {p,n}=skin(way,0),l=Math.hypot(...n)
    assert.ok(Math.abs(p[0])<=a+1e-9&&Math.abs(p[1]-y)<=b+1e-9&&Math.abs(l-1)<1e-9)
    assert.ok(way*p[0]>=0,'the way along the plate runs to its own side')
  }
  // The way is measured in metres along the plate.
  for(const way of [.3,1.2,2.2]){
    const p=skin(way,0).p,q=skin(way+.01,0).p
    assert.ok(Math.abs(Math.hypot(p[0]-q[0],p[1]-q[1])-.01)<4e-4)
  }
  assert.ok(Math.abs(around(angle(0),0).p[1]-(y+b))<1e-9)
})
test('The tanker keeps its collision box, one painted kit and few pieces',()=>{
  const {pieces,hulls,s}=styleOf('tanker'),of=shape=>pieces.filter(a=>a.shape===shape)
  assert.deepEqual([s.x,s.y,s.z],[2.4,3.14,9.4])
  assert.equal(hulls.length,6)
  for(const name of ['vessel','tankerKit','tankerSides'])assert.equal(of(name).length,1,name)
  assert.ok(of('tankerKit')[0].mat===MAT.CAB&&of('tankerKit')[0].color===-1,'the livery wears the paint of the truck')
  assert.ok(of('tankerKit')[0].thin&&of('tankerSides')[0].thin,'as boxes in the Canvas fallback they would hide the wheels')
})
test('The sign of a taxi stands on the roof and only on taxis',()=>{
  const cab=styleOf('cab'),car=styleOf('car'),all=s=>[...s.pieces,...s.trim]
  assert.equal(all(cab).filter(a=>a.shape.startsWith('taxi')).length,3)
  assert.ok(!all(car).some(a=>a.shape.startsWith('taxi')))
  const {p,s}=taxiShapes().taxiLamp.box,top=roofAt(0)[1]
  assert.ok(p[1]-s[1]/2>top&&p[1]-s[1]/2<top+.1&&Math.abs(p[2]-SIGN.z)<1e-6)
})
