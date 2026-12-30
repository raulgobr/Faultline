import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Response} from '../src/game/response.js'
import {Score} from '../src/game/score.js'
import {approach,course,overlaps} from '../src/game/corridor.js'
import {buildUnit} from '../src/game/fleet.js'
import {FORWARD,UP,rot,quat,seeded,vec} from '../src/game/common.js'

await Physics.ready()

// Parked cars, wrecks and moving traffic, spread over the streets at random.
function streets(seed,count){
  const rng=seeded(seed),objects=[]
  for(let i=0;i<count;i++){
    const along=(rng()-.5)*300,road=Math.round((rng()-.5)*5)*56,side=(rng()-.5)*13,turned=rng()<.5
    objects.push({vehicle:true,kind:'sedan',velocity:rng()<.4?8:0,wrecked:rng()<.2,s:vec(2,1.6,4.6),
      p:turned?vec(along,.8,road+side):vec(road+side,.8,along),q:quat().setFromAxisAngle(UP,rng()*6)})
  }
  return {arena:{objects,time:0},rng}
}
const send=(arena,kind,target,n)=>{
  const u={...buildUnit(kind),military:true,hp:100}
  return approach(arena,u,target,n)&&u.route
}
const corners=a=>{
  const c=Math.abs(FORWARD.clone().applyQuaternion(a.q).x),s=Math.sqrt(1-c*c)
  return {p:a.p,x:(a.s.x*s+a.s.z*c)*.5,z:(a.s.x*c+a.s.z*s)*.5}
}

test('ROAD-01 a route starts, runs and ends clear of whatever stands in the streets',()=>{
  let found=0
  for(let seed=1;seed<=40;seed++){
    const {arena,rng}=streets(seed,150)
    const standing=arena.objects.filter(a=>a.wrecked||!a.velocity).map(corners)
    const kind=['patrol','engine','apc','tank'][seed%4]
    const r=send(arena,kind,vec((rng()-.5)*120,0,(rng()-.5)*120),seed)
    if(!r)continue
    found++
    for(let d=0;d<r.length;d+=3.5){
      const p=course(r,d)
      assert.ok(!standing.some(h=>overlaps(p,r.half,r.width,h,.3)),`seed ${seed} at ${d} m`)
    }
    const away=Math.hypot(r.start.x-r.target.x,r.start.z-r.target.z)
    assert.ok(away>=65&&away<=115)
  }
  assert.ok(found>12,found+' routes')
})

test('ROAD-02 a search leaves nothing behind for the next one',()=>{
  const {arena}=streets(7,170),empty={objects:[],time:0},site=vec(20,0,34)
  const plain=r=>r&&JSON.stringify([r.start,r.goal,r.length,r.cost,r.merge,!!r.curb])
  const crowded=plain(send(arena,'engine',site,2)),free=plain(send(empty,'engine',site,2))
  assert.notEqual(crowded,free)
  for(let i=0;i<3;i++){
    assert.equal(plain(send(arena,'engine',site,2)),crowded)
    assert.equal(plain(send(empty,'engine',site,2)),free)
  }
  // An error in the middle of a search must not spoil the rest of the run.
  const broken={...empty,craters:{get list(){throw new Error('lost')},get cutouts(){throw new Error('lost')}}}
  try{send(broken,'engine',site,2)}catch{}
  assert.equal(plain(send(empty,'engine',site,2)),free)
})

function station(t){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  // The player looks away, so that every start is out of sight.
  const player={eye:vec(0,1.67,220),dir:FORWARD.clone().negate(),velocity:vec(),yaw:Math.PI}
  const a=Object.assign(Object.create(Arena.prototype),{
    physics,objects:[],active:new Set(),rubble:new Set(),ruins:[],cars:[],falling:[],revision:0,
    city:{towers:[],props:[],fixed:[]},fx:{fires:[]},time:10,score:new Score(),emit(){}
  })
  const r=a.response=new Response(a,player),calls=[],deploy=r.deploy.bind(r)
  r.deploy=(kind,p,fire)=>{calls.push({kind,fire});return deploy(kind,p,fire)}
  const steps=n=>{
    let most=0
    for(let i=0;i<n;i++){
      const before=calls.length
      a.time+=dt
      r.reinforcements()
      most=Math.max(most,calls.length-before)
    }
    return most
  }
  return {a,r,calls,steps}
}

test('ROAD-03 with many fires behind rubble, no step searches the streets more than once',t=>{
  const {a,r,calls,steps}=station(t)
  const wreck={active:true,p:vec(3,1,96),s:vec(110,2,110),q:rot()}
  a.objects.push(wreck)
  for(let i=0;i<6;i++)a.fx.fires.push({p:vec(3+i,.2,96),r:1,life:20-i})
  r.alarm=1e9
  r.fireSite=vec(3,0,96)
  assert.equal(steps(20),1)
  assert.deepEqual(calls.map(c=>c.fire.life),[20,19,18,17,16,15],'each fire once, the strongest first')
  const spare=r.spare.engine
  assert.ok(spare&&!r.units.length)
  // The next round starts 1.25 s after the first call, as it always did.
  steps(50)
  assert.equal(calls.length,6)
  assert.equal(steps(20),1)
  assert.ok(calls.length>6)
  a.objects.length=0
  steps(90)
  assert.ok(r.units.length===1&&r.units[0]===spare&&!r.spare.engine,'the waiting vehicle takes the call')
})

test('ROAD-04 calls for engines never hold up the regular units',t=>{
  const {a,r,calls,steps}=station(t)
  a.objects.push({active:true,p:vec(3,1,96),s:vec(110,2,110),q:rot()})
  for(let i=0;i<30;i++)a.fx.fires.push({p:vec(3+i*.2,.2,96),r:1,life:40-i})
  r.alarm=1e9
  r.level=1
  r.dispatch=0
  r.lastKnown=vec(-140,0,-100)
  assert.equal(steps(3),1)
  assert.ok(r.units.length===1&&r.units[0].kind!=='engine')
  assert.ok(calls.some(c=>c.kind==='engine'))
})
