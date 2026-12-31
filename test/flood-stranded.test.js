import {test} from 'node:test'
import assert from 'node:assert/strict'
import {rot,vec} from '../src/game/common.js'
import {buildUnit} from '../src/game/fleet.js'
import {approach,driveUnit,homeward} from '../src/game/dispatch.js'
import {goOn,goOut} from '../src/game/medic-way.js'
import {crossingRoom} from '../src/game/road-course.js'

// An ambulance that the water had carried off was given a way home while it still
// lay loose in the street. Its speed came to thousands of metres a second, and
// looking for people along such a way froze the game for good.
const dt=1/60
const swept=()=>({kind:'ambulance',dislodged:true,p:vec(4,.9,30),v:vec(),q:rot(0,0),s:vec(2.2,2.6,6.4),speed:0,
  route:{travel:0,length:400,lead:0,brake:7.5}})

test('a vehicle that was swept off its way does not go on along its route',()=>{
  const u=swept(),before=u.p.clone()
  driveUnit({craters:null,trafficGrid:null},u,dt)
  assert.ok(u.route===null)
  assert.ok(u.p.equals(before)&&u.speed===0)
})

test('the way back to a route is no speed: whoever was moved stays there as a loose vehicle',()=>{
  for(const far of [4,3000]){
    let handed=null
    const arena={objects:[],time:0,activate(o){o.active=true}}
    const u={...buildUnit('patrol'),military:true,hp:100,body:{setLinvel(v){handed=Math.hypot(v.x,v.z)}}}
    assert.ok(approach(arena,u,vec(3,66,96),1))
    arena.objects.push(u)
    const drive=()=>{arena.time+=dt;driveUnit(arena,u,dt)}
    for(let i=0;i<90;i++)drive()
    assert.ok(u.route&&!u.dislodged&&u.speed>5,'it drives as ever')
    const usual=u.speed
    u.p.x+=far
    const x=u.p.x
    drive()
    assert.ok(u.route===null&&u.dislodged&&u.active,`moved by ${far} m`)
    assert.ok(u.p.x===x,'it stays where it was put')
    assert.ok(handed<=usual+.01&&u.speed<=usual+.01,`${handed} m/s for the solver, ${u.speed} m/s of its own`)
  }
})

test('a loose vehicle gets no way home, neither over a bridge nor along the street',()=>{
  const lost={...swept(),route:null}
  assert.ok(homeward({bridges:[{}]},lost)===false)
  assert.ok(goOn({areas:[]},lost)===false)
  assert.ok(goOut({bridges:[{}],areas:[]},lost)===false)
  assert.ok(lost.route===null&&!lost.leaving)
  // On its wheels the same vehicle finds the way.
  const sound={...swept(),route:null,dislodged:false}
  assert.ok(goOn({areas:[]},sound)&&sound.route.length>24)
})

test('however fast something is, a driver looks for people on a few tiles only',()=>{
  let asked=0
  const bins={size:1,get(){asked++}},slant=Math.SQRT1_2
  const look=(velocity,time=0)=>{
    asked=0
    crossingRoom({p:vec(),s:vec(2,1.6,4.6),velocity,axis:0,turn:null},bins,slant,slant,7.5,time)
    return asked
  }
  const usual=look(14)
  assert.ok(usual>0&&usual<40,`${usual} tiles at 50 km/h`)
  for(const speed of [300,2000])assert.ok(look(speed,.5)<600,`${asked} tiles at ${speed} m/s`)
})
