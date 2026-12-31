import test from 'node:test'
import assert from 'node:assert/strict'
import {Batch} from '../src/game/batches.js'
import {clearCloseUps,offerCloseUps,triangles as costs} from '../src/game/close-ups.js'
import {H,part,vec} from '../src/game/common.js'
import {district} from '../src/game/district.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {furnishStorey} from '../src/game/furnish.js'
import {geometry} from '../src/game/geometry.js'
import {NearRooms} from '../src/game/room-close.js'
import {FITTINGS} from '../src/game/room-fittings.js'
import {Well,flights,landing} from '../src/game/stairs.js'
import {bakedShapes} from './helpers/models.js'

const baked=bakedShapes(),plain=geometry(),city=district({areas:true}),EYE=1.64
const triangles=name=>baked.has(name)?baked.get(name).length/3:plain[name].length/24
// Two storeys of offices, two of homes, one ground floor, with their stairs.
const storeys=[[21,3],[21,7],[26,2],[67,1],[21,0]].map(([index,f])=>{
  const b=city.towers.find(t=>t.index===index),plan=floorPlan(b),y=b.base+f*H,well=new Well(plan.core)
  return {b,f,plan,well,version:1,parts:[...furnishStorey(b,f,plan).parts,...flights(well,y).parts,...landing(well,y,f).parts]}
})
// As the renderer does it when it has loaded everything.
for(const name of [...Object.keys(plain),...baked.keys()])costs.set(name,triangles(name))
const offered=(t,names=baked.keys())=>{offerCloseUps(names);t.after(clearCloseUps)}
const drawn=(storey,eye,view=new NearRooms(),detail=2)=>{
  const batch=new Batch()
  view.fill(batch,storey,eye,detail)
  const counts={}
  for(const [name,list] of batch.shapes)if(list.count)counts[name]=list.count
  return counts
}
const sum=counts=>Object.values(counts).reduce((a,n)=>a+n,0)

test('every shape in the rooms is built, and every fitting has its close-up',()=>{
  const missing=new Set()
  for(const {parts} of storeys)for(const a of parts.flatMap(a=>[a,...a.more?.parts??[]]))
    if(!plain[a.shape]&&!baked.has(a.shape))missing.add(a.shape)
  assert.deepEqual([...missing],[])
  for(const name in FITTINGS)assert.ok(baked.has(name)&&baked.has(name+'+'),name)
})
test('without close-ups a storey is drawn from its plain parts, once',()=>{
  const view=new NearRooms(),s=storeys[0],eye=vec(s.b.x,s.b.base+s.f*H+EYE,s.b.z)
  assert.equal(sum(drawn(s,eye,view)),s.parts.length)
  assert.equal(view.stale(s,eye.clone().setX(eye.x+9),2),false)
})
test('close-ups follow the eye, stay within the budget and need hardly more instances',t=>{
  offered(t)
  for(const s of storeys)for(const r of s.plan.rooms(s.f)){
    const eye=vec((r.x0+r.x1)/2,s.b.base+s.f*H+EYE,(r.z0+r.z1)/2),view=new NearRooms(),counts=drawn(s,eye,view)
    for(const [detail,limit] of [300000,350000,400000].entries()){
      const cost=Object.entries(drawn(s,eye,new NearRooms(),detail)).reduce((a,[name,n])=>a+n*triangles(name),0)
      assert.ok(cost<=limit,`${r.use} of tower ${s.b.index}: ${cost} triangles at detail ${detail}`)
    }
    assert.ok(sum(counts)<s.parts.length*1.12,`${r.use} of tower ${s.b.index}: ${sum(counts)} for ${s.parts.length} parts`)
    assert.equal(view.stale(s,eye.clone().setX(eye.x+1),2),false,'looking about packs nothing')
    assert.equal(view.stale(s,eye.clone().setX(eye.x+2),2),true)
  }
})
test('where the triangles run out, the nearest things have their close-ups',t=>{
  offered(t,['box+'])
  costs.set('box+',30000)
  t.after(()=>costs.delete('box+'))
  const s=storeys[0],eye=vec(s.b.x,s.b.base+s.f*H+EYE,s.b.z),at=x=>part(eye.x+x,eye.y,eye.z,.1,.1,.1,0xffffff)
  // Sixteen boxes within five metres, the farthest first in the list.
  const boxes=Array.from({length:16},(_,k)=>at((16-k)*.3))
  const close=(parts,detail)=>drawn({...s,parts},eye,new NearRooms(),detail)['box+']??0
  assert.deepEqual([0,1,2].map(detail=>close(boxes,detail)),[9,11,13])
  assert.equal(close(boxes.slice(0,5),2),5,'five far ones all fit')
  assert.equal(close([...boxes.slice(12),at(30)],2),4,'too far away is too far')
})
test('what hangs on a wall is drawn near by only, and goes with the wall',t=>{
  offered(t)
  const s=storeys[0],wall=s.parts.find(a=>a.more?.parts.some(p=>p.shape==='socket')),eye=wall.p.clone(),far=eye.clone().setX(eye.x+20)
  const count=(parts,at)=>drawn({...s,parts},at)['socket+']??0
  assert.ok(count([wall],eye)>0)
  assert.equal(count([wall],far),0)
  assert.equal(count([{...wall,p:wall.p.clone()}],eye),0,'a copy is a piece of the broken wall')
})
test('a flight of stairs is one close-up until a part of it is gone',t=>{
  offered(t)
  for(const s of storeys){
    const y=s.b.base+s.f*H,parts=flights(s.well,y).parts,eye=s.well.point(.6,.6,y+EYE)
    const flight=counts=>(counts['flightA+']??0)+(counts['flightB+']??0)
    const whole=drawn({...s,parts},eye)
    assert.equal(flight(whole),2)
    assert.ok(sum(whole)<parts.length-35)
    const broken=drawn({...s,parts:parts.filter(a=>a!==parts.find(p=>p.whole))},eye)
    assert.equal(flight(broken),1)
  }
})
