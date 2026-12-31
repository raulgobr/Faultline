import test from 'node:test'
import assert from 'node:assert/strict'
import {geometry} from '../src/game/geometry.js'
import {vec} from '../src/game/common.js'
import {dressed} from '../src/game/ship-look.js'
import {vesselParts} from '../src/game/vessels.js'
import {bakedShapes} from './helpers/models.js'

const shapes=bakedShapes(),known=new Set([...Object.keys(geometry()),...shapes.keys()])
const ship=()=>vesselParts({kind:'freighter',yaw:0})
const drawn=parts=>dressed(parts).flatMap(piece=>piece.parts)
const names=parts=>drawn(parts).map(a=>a.shape)
const triangles=(list,close)=>list.reduce((n,a)=>n+(shapes.get(a.shape+(close?'+':''))??shapes.get(a.shape)??{length:36}).length/3,0)

test('the container ship is drawn as fewer, baked pieces that all exist, within the budget',()=>{
  const parts=ship(),list=drawn(parts)
  assert.ok(list.length<parts.length,`${list.length} instances instead of ${parts.length}`)
  for(const a of list)assert.ok(known.has(a.shape),a.shape)
  for(const a of list)if(shapes.has(a.shape))assert.ok(shapes.has(a.shape+'+'),a.shape+' has a close-up')
  assert.ok(triangles(list,false)<=10000,'far '+triangles(list,false))
  // Nobody is near all of it at once: a view from the quay takes in half of the ship.
  const pieces=dressed(parts).filter(a=>a.p),near=x=>pieces.filter(a=>Math.abs(a.p.x-x)<a.s.x*.5+16).flatMap(a=>a.parts)
  for(const x of [-36,-10,10,34])assert.ok(triangles(near(x),true)<=150000,'near '+x+': '+triangles(near(x),true))
})
test('every baked piece of the ship keeps to the room that its distance is measured from',()=>{
  for(const piece of dressed(ship()))if(piece.p){
    assert.ok(piece.s.x>0&&piece.s.y>0&&piece.s.z>0)
    assert.ok(Math.abs(piece.p.x)<=43&&Math.abs(piece.p.z)<=8,piece.parts[0].shape)
  }
  const boats=dressed(ship()).filter(a=>a.parts[0].shape==='freighterBoat')
  assert.equal(boats.length,2)
  assert.ok(Math.abs(boats[0].p.x-boats[1].p.x)<.01&&boats[0].p.z*boats[1].p.z<0,'one on each side')
})
test('a storey that loses a wall is drawn as its boxes, the rest of the ship stays',()=>{
  const whole=ship(),before=names(whole)
  assert.ok(before.includes('freighterHouse3'))
  // Cut into bays and all of them there, as the first blast leaves it.
  const cut=whole.flatMap(a=>a.look!=='freighterHouse3'||a.s.y<1?[a]:[-1,1].map(side=>({...a,p:a.p.clone().add(vec(side*a.s.x*.25)),s:a.s.clone().setX(a.s.x*.5)})))
  assert.deepEqual(names(cut).sort(),before.sort())
  const hit=cut.filter((a,i)=>i!==cut.findIndex(b=>b.look==='freighterHouse3')),after=names(hit)
  assert.ok(!after.includes('freighterHouse3')&&after.includes('freighterHouse2')&&after.includes('freighterBridge'))
  assert.equal(drawn(hit).filter(a=>a.look==='freighterHouse3').length,2,'one bay and the deck on top')
})
test('half a wreck draws its pieces where they are now',()=>{
  const moved=ship().map(a=>({...a,p:a.p.clone().setX(a.p.x+20)})),bridge=drawn(moved).find(a=>a.shape==='freighterBridge')
  assert.ok(bridge.p.distanceTo(vec(20))<1e-6)
})
