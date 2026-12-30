import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,seeded} from '../src/game/common.js'
import {breakTile,pointVelocity} from '../src/game/structure.js'
import {carve,frameOf,liveTiles,makeBlock,refresh} from '../src/game/block.js'
import {advanceBlocks,isYielding} from '../src/game/crush-front.js'
import {makeTower} from '../src/game/district.js'

const dt=1/60
const air={towers:[],crest:-1e3,level:()=>null}

// A severed block of whole storeys in empty air.
function block(x,y,storeys=3,bays=3,index=12){
  const b=makeTower(0,0,bays,bays,storeys,1,seeded(10),index)
  const s=makeBlock(b,b.rows.splice(0),[],b.base)
  s.p.set(x,y,0)
  s.frame=frameOf(s)
  return s
}
const momentum=list=>list.reduce((v,s)=>v.addScaledVector(s.velocity,s.materialMass),vec())
const run=(blocks,steps,world=air)=>{
  let contacts=[]
  for(let i=0;i<steps;i++){
    contacts=advanceBlocks(blocks,world,dt)
    for(const s of blocks)s.frame=frameOf(s)
  }
  return contacts
}

test('R001 a side scrape ends the approach, keeps the fall and shares momentum between both blocks',()=>{
  const a=block(-7.68,60),b=block(7.68,60,3,3,13)
  a.velocity.set(.3,-26,0)
  b.velocity.set(-.3,-14,0)
  const before=momentum([a,b]),mass=a.materialMass+b.materialMass
  assert.ok(run([a,b],1).length>=9)
  run([a,b],5)
  const after=momentum([a,b])
  assert.ok(a.velocity.x-b.velocity.x<=.02,'they no longer approach')
  assert.ok(Math.abs(after.x-before.x)<mass*.05&&Math.abs(after.y-before.y+mass*9.81*6*dt)<mass*.05)
  assert.ok(a.velocity.y< -20&&b.velocity.y> -22,'friction alone cannot stop the slide')
})

test('R001 a blow is measured between the two surfaces, with spin and without the common fall',()=>{
  // The tall block turns its top into the small one, or away from it.
  function strike(spin){
    const tall=block(0,40,8),tip=block(15.4,52,1,3,13)
    for(const s of [tall,tip])s.velocity.set(0,-29,0)
    tall.axis.set(0,0,-1)
    tall.spin=spin
    const contacts=advanceBlocks([tall,tip],air,dt)
    return contacts.length?Math.max(...contacts.map(c=>c.closing)):0
  }
  assert.ok(strike(.81)>7)
  assert.ok(strike(0)<.01)
  assert.ok(strike(-.81)<.01)
})

test('R002 a block thrown at a wall cannot pass through it between two steps',()=>{
  const wall=makeTower(0,0,3,3,12,1,seeded(10),14),s=block(-30,24,2)
  s.velocity.set(60,0,0)
  let contacts=[],steps=0
  while(!contacts.length&&steps<60){
    contacts=run([s],1,{...air,towers:[wall]})
    steps++
  }
  const face=wall.x-wall.w*.5
  assert.ok(contacts.length&&contacts.every(c=>c.kind==='wall'&&c.normal.x===-1))
  assert.ok(contacts.every(c=>c.at.x-face<1.1&&c.closing>50))
})

test('R002 a column falls down a shaft cut in a tilted block, but strikes the bays beside it',()=>{
  const host=block(0,60,3,5)
  for(const row of host.layers)breakTile(row,row.tiles[12])
  host.q.setFromAxisAngle(host.axis,.31)
  refresh(host)
  host.hanging={rest:true}
  const donor=makeTower(0,0,5,5,3,1,seeded(10),15)
  const column=carve(donor,donor.rows.map(r=>r.tiles[12]))
  column.q.copy(host.q)
  column.frame=frameOf(column)
  const up=vec(0,1).applyQuaternion(host.q),side=vec(1).applyQuaternion(host.q)
  const meet=(along,across)=>{
    column.p.copy(host.p).addScaledVector(up,along).addScaledVector(side,across)
    column.velocity.set(0,-12,0)
    return advanceBlocks([host,column],air,dt)
  }
  for(let along=-14;along<=14;along+=2)assert.equal(meet(along,0).length,0)
  const hits=meet(0,2.7)
  assert.ok(hits.length>0&&hits.some(c=>c.other===host&&c.depth>.1))
})

// Four storeys standing on the stump they were cut from.
function seated(){
  const b=makeTower(0,0,5,5,12,1,seeded(10),12)
  const layers=b.rows.splice(8)
  b.top=b.base+4*8
  const s=makeBlock(b,layers,[],b.top)
  s.p.y-=.08
  s.frame=frameOf(s)
  return {b,s,world:{towers:[b],crest:-1e3,level:()=>null}}
}

test('R003 standing columns share the weight, and the ones next to a gap take more of it',()=>{
  const even=seated(),pushed=run([even.s],12,even.world).filter(c=>c.kind==='storey')
  const total=list=>list.reduce((n,c)=>n+c.push,0)
  assert.equal(pushed.length,25)
  assert.ok(Math.abs(total(pushed)/(even.s.materialMass*9.81*dt)-1)<.15)
  assert.ok(!pushed.some(isYielding)&&Math.abs(even.s.velocity.y)<.2)
  const cut=seated(),roof=cut.b.rows.at(-1)
  for(const tile of roof.tiles)if(tile.i===4||tile.i===3&&tile.j!==2)breakTile(roof,tile)
  const left=run([cut.s],12,cut.world).filter(c=>c.kind==='storey')
  assert.ok(left.length===16&&Math.max(...left.map(c=>c.push))>1.4*total(pushed)/25)
})

test('R003 a block that loses the supports on one side tips over that side',()=>{
  const {b,s,world}=seated(),roof=b.rows.at(-1)
  run([s],20,world)
  assert.ok(s.angle<.004)
  for(const tile of roof.tiles)if(tile.i>1)breakTile(roof,tile)
  const height=s.p.y
  run([s],36,world)
  assert.ok(s.angle>.02&&s.dir.x>.95&&s.p.y<height)
  const far=s.p.clone().add(vec(b.w*.5)),near=s.p.clone().add(vec(-b.w*.5))
  assert.ok(pointVelocity(s,far).y<pointVelocity(s,near).y-1)
  assert.equal(liveTiles(s).length,100)
})
