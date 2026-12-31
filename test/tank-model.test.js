import test from 'node:test'
import assert from 'node:assert/strict'
import {buildUnit,updateUnit} from '../src/game/fleet.js'
import {ARMOUR} from '../src/game/fleet-tank.js'
import {LINK,TEETH,DRIVE,END,axle,end,stretches} from '../src/game/tank-belt.js'
import {boxes} from '../src/game/tank-boxes.js'
import {vec} from '../src/game/common.js'
import {bakedShapes} from './helpers/models.js'

const close=(a,b,within,what)=>assert.ok(Math.abs(a-b)<=within,`${what}: ${a} is not ${b}`)
const driven=(travel,turn=0)=>{
  const u=buildUnit('tank')
  updateUnit(u,.01,0,vec(0,0,-1))
  u.travel=travel
  u.turnAngle=turn
  return u
}

test('the ways of the belt meet end to end around idler and sprocket',()=>{
  // Arrange: the first and the last middle of a link pitch on every stretch.
  const ends=stretches.map(s=>[-.5,.5].map(k=>{
    if(!s.radius)return [s.z+Math.cos(s.turn)*k*s.length,s.y+Math.sin(s.turn)*k*s.length]
    const t=s.turn+k*s.links*LINK/s.radius
    return [s.z+s.radius*Math.sin(t),s.y-s.radius*Math.cos(t)]
  }))
  // Assert
  ends.forEach(([,b],i)=>{
    const [a]=ends[(i+1)%ends.length]
    close(b[0],a[0],1e-6,'z after stretch '+i)
    close(b[1],a[1],1e-6,'y after stretch '+i)
  })
  close(2*Math.PI*DRIVE,TEETH*LINK,1e-9,'one tooth of the sprocket for each link')
  assert.ok(end.y-END>axle.y-.4&&end.y>axle.y)
})

test('a belt that has gone one link looks as before, and half a link moves it',()=>{
  const at=u=>u.belts.map(({a})=>[a.p.y,a.p.z,a.q.x,a.q.w].map(Number))
  const pose=travel=>{const u=driven(travel);updateUnit(u,0,0,vec(0,0,-1));return at(u)}
  const start=pose(0),link=pose(LINK),part=pose(LINK*.3)
  let moved=0
  start.forEach((p,i)=>{
    p.forEach((v,k)=>close(link[i][k],v,1e-6,'piece '+i))
    if(part[i].some((v,k)=>Math.abs(v-p[k])>1e-4))moved++
  })
  assert.equal(moved,start.length)
})

test('the tank is few parts, each a baked shape in field paint with a close-up',()=>{
  const u=buildUnit('tank'),known=bakedShapes()
  assert.ok(u.parts.length<=50,u.parts.length+' parts')
  for(const a of [...u.parts,...u.distant])if(a.shape.startsWith('tank')){
    assert.ok(known.has(a.shape),a.shape+' is baked')
    const [w,h,d]=known.get(a.shape).size
    for(const [size,part] of [[w,a.s.x],[h,a.s.y],[d,a.s.z]])close(part,size,.002,a.shape)
  }
  const painted=u.parts.filter(a=>a.param===ARMOUR)
  assert.ok(painted.length>=u.parts.length-5)
  assert.ok(u.distant.length<u.parts.length)
})

// Two tanks side by side in front of the camera must not cost a frame.
const CLOSE=84000,BEYOND=8000
test('the tank keeps within its budget of triangles near and far',()=>{
  const u=buildUnit('tank'),known=bakedShapes(),count=(parts,near)=>parts.reduce((n,a)=>{
    const shape=near&&known.get(a.shape+'+')||known.get(a.shape)
    return n+(shape?shape.length/3:0)
  },0)
  assert.ok(count(u.parts,true)<=CLOSE,count(u.parts,true)+' triangles close up')
  assert.ok(count(u.parts,false)<=BEYOND,count(u.parts,false)+' triangles beyond')
})

test('the cover of the gun follows its elevation and not its recoil',()=>{
  const u=buildUnit('tank'),find=name=>u.parts.find(a=>a.shape===name)
  u.elevation=.2
  updateUnit(u,0,0,vec(0,0,-1))
  const cover=find('tankMantlet').p.clone(),barrel=find('tankBarrel').p.clone()
  u.fired=1
  updateUnit(u,0,0,vec(0,0,-1))
  assert.ok(find('tankMantlet').p.distanceTo(cover)<1e-9)
  close(find('tankBarrel').p.distanceTo(barrel),u.recoil,1e-6,'recoil')
  assert.ok(u.mantlet.rotation.angleTo(u.gun.rotation)<1e-6)
})

test('hulls, turret axis, trunnion and muzzle are those of the plain tank',()=>{
  const u=buildUnit('tank'),mid=u.s.y*.5
  const hulls=u.hulls.map(h=>[h.p.x,h.p.y+mid,h.p.z,h.s.x,h.s.y,h.s.z,h.weight].map(v=>+v.toFixed(3)))
  assert.deepEqual(hulls.filter(h=>h[0]===0),[[0,.924,.121,3.418,1.099,7.078,48],[0,1.967,-.073,2.846,.981,3.622,21],[0,1.141,-3.232,3.181,.58,.855,7]])
  assert.deepEqual(hulls.filter(h=>h[0]!==0),[[-1.429,.518,0,.625,1.036,6.604,12],[1.429,.518,0,.625,1.036,6.604,12]])
  const place=v=>[v.x,v.y,v.z].map(x=>+x.toFixed(3))
  assert.deepEqual(place(u.turret.origin),[0,+(1.57-mid).toFixed(3),-.213])
  assert.deepEqual(place(u.gun.origin),[0,+(2.0315-mid).toFixed(3),-1.873])
  assert.deepEqual(place(u.hardpoint.p),[0,0,-4.478])
  assert.ok(boxes.tankHull.s[0]<u.s.x&&boxes.tankTurret.s[0]<u.s.x)
})
