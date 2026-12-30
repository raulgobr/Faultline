import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FORWARD,vec} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {approach,driveUnit} from '../src/game/dispatch.js'
import {buildUnit} from '../src/game/fleet.js'

const dt=1/60
const site=()=>({objects:[],time:0,ruins:[],ruinRevision:0,city:{towers:[],props:[]}})
const pile=(x,z,w,d)=>({kind:'ruin',p:vec(x,0,z),s:vec(w,2,d),steps:[]})
const inside=(r,p)=>Math.abs(r.p.x-p.x)<r.s.x*.5&&Math.abs(r.p.z-p.z)<r.s.z*.5

test('a newly blocked sidewalk is bypassed and a growing terrace keeps its existing detour',()=>{
  const arena=site(), crowd=new Crowd(arena)
  const a=crowd.nodes[0], b=a.links[0]
  const mid=a.p.clone().lerp(b.p,.5)
  arena.ruins.push(pile(mid.x,mid.z,6,6))
  arena.ruinRevision++
  crowd.step(dt,mid)
  assert.ok(!a.open.includes(b)&&!b.open.includes(a))
  assert.ok(a.open.length>0)
  const path=a.open
  arena.ruins[0].s.y+=.31
  arena.ruinRevision++
  crowd.step(dt,mid)
  assert.equal(a.open,path)
  arena.ruins.length=0
  arena.ruinRevision++
  crowd.step(dt,mid)
  assert.ok((a.open||a.links).includes(b))
})

test('an evacuee between sidewalk nodes steers around the new pile without entering it',()=>{
  const arena=site(), crowd=new Crowd(arena)
  const r=pile(0,0,6,9)
  arena.ruins.push(r)
  const a=crowd.add(vec(-12,.02,0))
  a.exit=vec(13,.02,0)
  a.pace=1.5
  let lateral=0
  for(let i=0;i<1600&&a.exit;i++){
    crowd.step(dt,r.p)
    assert.ok(!inside(r,a.p))
    lateral=Math.max(lateral,Math.abs(a.p.z))
  }
  assert.ok(lateral>4.5&&a.p.x>12)
})

test('a collapse invalidates a buried door route and relocates the foot patrol station',()=>{
  const arena=site(), crowd=new Crowd(arena)
  const unit={kind:'patrol',p:vec(2,1,-7),hp:100}
  arena.response={units:[unit],hidden:true}
  const civilian=crowd.add(vec(0,.02,6))
  const officer=crowd.add(vec(0,.02,-6),'patrol',unit)
  civilian.exit=vec()
  officer.station=vec()
  arena.ruins.push(pile(0,0,8,8))
  crowd.step(dt,vec())
  assert.equal(civilian.exit,null)
  assert.ok(!inside(arena.ruins[0],officer.station))
})

test('responders pass a narrow ridge and park short of an impassable collapse',()=>{
  for(const width of [4,14]){
    const arena=site(),u={...buildUnit('patrol'),military:true,hp:100}
    assert.ok(approach(arena,u,vec(3,0,96),1))
    const p=u.p.clone().addScaledVector(FORWARD.clone().applyQuaternion(u.q),29)
    const r=u.route.first.x?pile(p.x,p.z,12,width):pile(p.x,p.z,width,12)
    arena.ruins.push(r)
    arena.ruinRevision++
    let passed=false
    for(let i=0;i<900&&!u.stopped;i++){
      arena.time+=dt
      driveUnit(arena,u,dt)
      if(u.route.bypass)passed=true
      assert.ok(!inside(r,u.p))
    }
    assert.ok(u.stopped)
    assert.equal(passed,width===4)
    if(width===4)assert.ok(u.route.travel>50)
    else assert.ok(u.route.travel<23)
  }
})

test('dispatch rejects a buried destination and invalidates the cache on the same tick',()=>{
  const arena=site(),u={...buildUnit('engine'),military:true,hp:100}
  const target=vec(0,0,0)
  assert.ok(approach(arena,u,target,1))
  arena.ruins.push(pile(0,0,80,80))
  arena.ruinRevision++
  assert.equal(approach(arena,u,target,1),false)
})
