import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DentList,SHOWN,dentCar} from '../src/game/car-dents.js'
import {quat,vec} from '../src/game/common.js'

const Y=vec(0,1,0)
// A car somewhere in the city that stands across the axes.
const parked=(x=40,z=-12,turn=.7)=>({p:vec(x,.7,z),q:quat().setFromAxisAngle(Y,turn)})
// A place on its right side, and the way out of that side.
const onSide=(car,along,up=0)=>[vec(.9,up,along).applyQuaternion(car.q).add(car.p),vec(1,0,0).applyQuaternion(car.q)]

test('a dent belongs to the car and is seen where the car is seen',()=>{
  const car=parked(),[p,normal]=onSide(car,.6)
  dentCar(car,p,normal,.3,.05)
  const [dent]=car.dents
  assert.ok(dent.p.distanceTo(vec(.9,0,.6))<1e-9&&dent.way.distanceTo(vec(-1,0,0))<1e-9,'in the frame of the car')
  // Drawn between two steps, elsewhere and turned.
  const at=vec(3,.7,5),q=quat().setFromAxisAngle(Y,-1.2),list=new DentList(),want=vec(.9,0,.6).applyQuaternion(q).add(at)
  list.add(car.dents,at,q,4)
  assert.equal(list.count,1)
  assert.ok(vec(...list.at).distanceTo(want)<1e-5&&Math.abs(list.at[3]-.3)<1e-6)
  assert.ok(vec(...list.way).distanceTo(vec(-1,0,0).applyQuaternion(q))<1e-5&&Math.abs(list.way[3]-.05)<1e-6)
})

test('a second blow at the same place deepens the dent, up to a limit',()=>{
  const car=parked(),[p,normal]=onSide(car,.6),[near]=onSide(car,.68)
  dentCar(car,p,normal,.3,.05)
  dentCar(car,near,normal,.3,.05)
  assert.equal(car.dents.length,1)
  assert.ok(car.dents[0].deep>.06)
  for(let i=0;i<30;i++)dentCar(car,p,normal,.3,.05)
  assert.ok(car.dents[0].deep<=.12&&car.dents[0].r<=.55)
  // The other side of the same panel is another dent.
  dentCar(car,p,normal.clone().negate(),.3,.05)
  assert.equal(car.dents.length,2)
})

test('a car keeps its eight deepest dents',()=>{
  const car=parked()
  for(let i=0;i<14;i++)dentCar(car,...onSide(car,-2.1+i*.32),.15,.02+.002*i)
  assert.equal(car.dents.length,8)
  assert.ok(Math.min(...car.dents.map(d=>d.deep))>.03)
})

test('the picture takes the nearest dents, whatever the order of the cars',()=>{
  const near=parked(2,3),far=parked(9,30),list=new DentList()
  for(let i=0;i<8;i++)for(const car of [near,far])dentCar(car,...onSide(car,-2+i*.5),.2,.04)
  for(const [car,distance] of [[far,900],[far,500],[near,12],[far,700],[near,13]])list.add(car.dents,car.p,car.q,distance)
  assert.equal(list.count,SHOWN)
  for(let i=0;i<SHOWN;i++)assert.ok(Math.hypot(list.at[i*4]-near.p.x,list.at[i*4+2]-near.p.z)<3)
  list.clear()
  assert.equal(list.count,0)
})
