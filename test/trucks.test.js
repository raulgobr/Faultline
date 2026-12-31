import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MAT} from '../src/game/common.js'
import {geometry} from '../src/game/geometry.js'
import {FINISH} from '../src/game/finishes.js'
import {styleOf} from '../src/game/automotive-parts.js'
import {TRUCK_BOXES} from '../src/game/truck-boxes.js'
import {streetCar,crumple,detachPanels} from '../src/game/traffic.js'
import {CORNER,openModels} from '../src/game/model-file.js'
import {bakedFile,bakedShapes} from './helpers/models.js'

const baked=bakedShapes(),plain=geometry(),kinds=['tanker','lorry']
const lorry=serial=>streetCar(serial,0,()=>.5,'lorry')
const count=name=>baked.has(name)?baked.get(name).length/3:plain[name].length/24
const close=a=>baked.has(a.shape+'+')?a.shape+'+':a.shape

test('every piece of a truck is a shape that exists, plain and in close-up',()=>{
  for(const kind of kinds)for(const a of streetCar(3,0,()=>.5,kind).full)assert.ok(plain[a.shape]||baked.has(a.shape),kind+' '+a.shape)
  for(const name of [...Object.keys(TRUCK_BOXES).filter(name=>/^(tankerFrame|lorryFrame|truckBumper|truckSpoiler)$/.test(name)),
    'truckHeadR','truckHeadL','tankerMarkers','lorryMarkers','lorryBox','lorryParcels','lorryTimber'])
    for(const twin of ['','+'])assert.ok(baked.has(name+twin),name+twin)
})
test('a close-up keeps the size of the part it replaces',()=>{
  for(const kind of kinds)for(const a of streetCar(3,0,()=>.5,kind).full){
    const twin=baked.get(a.shape+'+')
    if(twin?.set==='trucks')assert.ok([a.s.x,a.s.y,a.s.z].every((x,k)=>Math.abs(x-twin.size[k])<.001),a.shape)
  }
})
test('cab, frame and load are rich close by, light beyond that, and few parts',()=>{
  const own=/^(truck|lorry|tankerFrame|tankerMarkers)/
  for(const kind of kinds)for(const serial of [0,1,2]){
    const body=streetCar(serial,0,()=>.5,kind).full.filter(a=>own.test(a.shape))
    const near=body.reduce((n,a)=>n+count(close(a)),0),far=body.reduce((n,a)=>n+count(a.shape),0)
    assert.ok(near>40000&&near<64000,`${kind} ${serial} near ${near}`)
    assert.ok(far<8000,`${kind} ${serial} far ${far}`)
    assert.ok(body.length<=12,'parts '+body.length)
  }
})
test('three lorries in a row carry three different loads in the same place',()=>{
  const loads=[0,1,2].map(n=>lorry(900+n).full.find(a=>/^lorry(Box|Parcels|Timber)$/.test(a.shape)))
  assert.equal(new Set(loads.map(a=>a.shape)).size,3)
  for(const a of loads)assert.ok(a.p.distanceTo(loads[0].p)===0&&a.s.distanceTo(loads[0].s)===0)
  assert.ok(lorry(900).full.find(a=>a.shape==='lorryBox').color===lorry(900).full.find(a=>a.shape==='lorryBox').color)
})
test('bumper, roof shield and front plate come off together, the rest stays',()=>{
  for(const kind of kinds){
    const car=streetCar(3,0,()=>.5,kind),before=car.full.length,panels=detachPanels(car)
    assert.deepEqual(panels.map(a=>a.shape).sort(),['truckBumper','truckSpoiler'])
    // The plate and its letters went with the bumper.
    assert.equal(car.full.length,before-4)
    assert.equal(car.full.filter(a=>a.mat===MAT.SIGN).length,1)
  }
})
test('a crash into the front bends the cab and puts out the lamps there',()=>{
  const car=lorry(3),cab=car.full.find(a=>a.shape==='truckCab'),long=cab.s.z
  crumple(car,car.p.clone().setZ(car.p.z-car.s.z*.5),car.p.clone().set(0,0,1),.6)
  assert.ok(cab.s.z<long)
  assert.ok(car.full.filter(a=>/^truckHead/.test(a.shape)).every(a=>a.mat!==MAT.GLOW))
  assert.ok(car.lights.every(a=>a.mat===MAT.GLOW),'the lamps at the back still work')
})
test('no corner of the baked trucks is broken',async()=>{
  const {shapes,corners,indices}=await openModels(bakedFile('trucks')),known=new Set(Object.values(FINISH))
  const view=new DataView(corners.buffer,corners.byteOffset,corners.byteLength)
  for(const {name,at,count,first,length} of shapes){
    for(let i=first;i<first+length;i++)if(indices[i]>=count)assert.fail(name+' names a corner it does not have')
    for(let i=at;i<at+count;i++){
      const n=view.getInt32(i*CORNER+8,true),l=Math.hypot(...[0,10,20].map(k=>(n<<22-k>>22)/511))
      if(Math.abs(l-1)>.02||!known.has(view.getUint8(i*CORNER+6)))assert.fail(name+' corner '+(i-at))
    }
  }
})
