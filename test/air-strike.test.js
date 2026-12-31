import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {Targets} from '../src/game/targets.js'
import {launchMissile} from '../src/game/missiles.js'
import {rot,vec} from '../src/game/common.js'

await Physics.ready()

function sky(t,eye=vec(0,900,0),level=6){
  const arena=new Arena('free'),player=new Player(),events=[]
  t.after(()=>arena.dispose())
  player.eye.copy(eye)
  player.arrival=0
  const emit=arena.emit.bind(arena),r=arena.response=new Response(arena,player)
  arena.emit=(kind,p,size,dir,obj)=>{
    events.push({kind,p,size,at:arena.time})
    r.event(kind,p,size)
    return emit(kind,p,size,dir,obj)
  }
  Object.assign(r,{level,points:level*300,rng:()=>.37})
  r.lastKnown.copy(eye)
  r.seenAt=0
  const input={origin:player.eye,dir:player.dir,weapon:0,fire:false}
  const run=(seconds,each)=>{for(let i=Math.round(seconds/dt);i>0;i--){r.seenAt=arena.time;arena.step(dt,input);if(each?.()===false)return}}
  const jet=()=>r.deploy('fighter',r.lastKnown)
  const count=kind=>events.filter(e=>e.kind===kind).length
  return {arena,player,r,run,jet,events,count,input}
}

test('a pair of F-16s joins the response at six stars and not before',t=>{
  const {r,run}=sky(t,vec(0,320,0),5)
  const jets=()=>r.units.filter(u=>u.kind==='fighter').length
  run(9)
  assert.ok(r.level===5&&r.units.length>3)
  assert.equal(jets(),0)
  r.level=6
  run(4)
  assert.equal(jets(),2)
  assert.ok(r.units.filter(u=>u.kind==='fighter').every(u=>u.p.distanceTo(r.player.eye)>300),'they come from far away')
})

test('a jet runs in, fires on the way, passes close by and stays clear of every roof',t=>{
  const {arena,r,run,jet,count,events}=sky(t,vec(12,1.7,30))
  r.reinforcements=()=>{}
  const u=jet()
  let lowest=Infinity,fastest=0,load=0,jump=0
  const last=u.p.clone()
  run(42,()=>{
    if(!r.units.includes(u))return false
    jump=Math.max(jump,last.distanceTo(u.p))
    last.copy(u.p)
    fastest=Math.max(fastest,u.speed)
    load=Math.max(load,u.load)
    for(const b of arena.city.towers)if(Math.abs(u.p.x-b.x)<b.w*.5+5&&Math.abs(u.p.z-b.z)<b.d*.5+5)lowest=Math.min(lowest,u.p.y-b.top)
  })
  assert.ok(u.hp===u.maxHp&&!u.wrecked,'it did not hit anything')
  assert.ok(lowest>8,'clearance above the roofs '+lowest)
  assert.ok(count('jetPass')>=2,'passes '+count('jetPass'))
  assert.ok(events.filter(e=>e.kind==='jetPass').every(e=>e.size<330))
  assert.ok(count('missileLaunch')>=2&&u.stores===4-count('missileLaunch'))
  assert.ok(fastest<200&&load<8&&jump<200*dt+.01,'no teleporting')
})

test('a missile follows a player in the open and takes a bounded part of the armor',t=>{
  const {arena,player,r,run,jet,count}=sky(t)
  r.reinforcements=()=>{}
  const u=jet()
  u.p.set(0,960,-420)
  u.v.set(0,-8,150)
  u.phase='home'
  launchMissile(r,u)
  const [m]=r.missiles
  assert.ok(m&&r.missiles.length===1)
  const label=[]
  run(5,()=>{
    player.eye.x+=9*dt
    label.push(r.label)
    return r.missiles.length>0
  })
  assert.equal(r.missiles.length,0)
  assert.ok(r.hp<96&&r.hp>=88,'armor left '+r.hp)
  assert.ok(label.includes('Missile incoming'))
  assert.ok(count('missileWarning')>=5)
  assert.equal(arena.score.total,0)
})

test('vanishing shakes a missile off',t=>{
  const {player,r,run,jet}=sky(t)
  r.reinforcements=()=>{}
  const u=jet()
  u.p.set(0,960,-420)
  u.v.set(0,-8,150)
  u.phase='home'
  launchMissile(r,u)
  run(.5)
  player.vanished=true
  player.eye.x+=40
  run(9,()=>r.missiles.length>0)
  assert.equal(r.missiles.length,0)
  assert.equal(r.hp,100)
})

test('a building in between takes the missile, and the player gets nothing for it',t=>{
  const {arena,player,r,run,jet}=sky(t)
  r.reinforcements=()=>{}
  const b=arena.city.towers.filter(b=>b.rows.length>12&&Math.abs(b.x)<150&&Math.abs(b.z)<150).sort((a,c)=>c.w-a.w)[0]
  player.eye.set(b.x,b.top*.5,b.z+b.d*.5+9)
  r.lastKnown.copy(player.eye)
  const whole=b.rows.reduce((n,row)=>n+row.tiles.filter(tile=>tile.alive).length,0)
  const u=jet()
  u.p.set(b.x,b.top*.5+4,b.z-b.d*.5-13)
  u.v.set(0,0,150)
  u.phase='home'
  launchMissile(r,u)
  r.units.length=0
  run(3,()=>r.missiles.length>0)
  const left=b.rows.reduce((n,row)=>n+row.tiles.filter(tile=>tile.alive).length,0)
  assert.ok(whole-left>=2,'bays lost '+(whole-left))
  assert.equal(r.hp,100)
  // Even if that brings the building down later.
  b.failure??={joint:{row:b.rows[2],delay:0,dir:vec(1,0,0),eccentricity:0,failure:1},source:vec(b.x,10,b.z),at:arena.time,chain:arena.score.beginChain(true)}
  const points=r.points
  run(4)
  assert.equal(arena.score.total,0)
  assert.equal(arena.score.counts.tower,0)
  assert.equal(r.points,points)
  assert.ok(!arena.unpaid)
})

test('a round of the machine gun and a blast nearby both stop a missile',t=>{
  const {arena,player,r,run,jet}=sky(t)
  r.reinforcements=()=>{}
  const u=jet()
  u.p.set(0,900,-500)
  u.v.set(0,0,150)
  u.phase='home'
  launchMissile(r,u)
  run(1)
  const [m]=r.missiles,gap=m.p.distanceTo(player.eye)
  const flight=gap/(371+m.v.length())
  const aim=m.p.clone().addScaledVector(m.v,flight).add(vec(0,4.905*flight*flight,0)).sub(player.eye).normalize()
  arena.projectiles.push({kind:'auto',p:player.eye.clone(),v:aim.multiplyScalar(371),life:1.26})
  run(1.5,()=>r.missiles.length>0)
  assert.equal(r.missiles.length,0)
  assert.equal(r.hp,100,'it went off far away')
  assert.equal(arena.score.total>=450,true)
  launchMissile(r,Object.assign(u,{p:vec(0,900,-500),stores:3}))
  run(.8)
  arena.blast(r.missiles[0].p.clone().add(vec(0,4,0)),9.65,vec(0,0,-1))
  run(.05)
  assert.equal(r.missiles.length,0)
  assert.equal(r.hp,100)
})

test('a jet that is shot down burns, falls, breaks something and counts once',t=>{
  const {arena,r,run,jet,count}=sky(t,vec(0,1.7,0))
  r.reinforcements=()=>{}
  const u=jet()
  u.p.set(-330,150,-300)
  u.v.set(0,0,150)
  r.damage(u,u.p.clone(),70,vec(0,0,1))
  assert.ok(u.failing&&u.hp>0&&!u.wrecked)
  assert.equal(r.contact.kind,'fighter')
  const start=u.p.y
  u.load=7
  run(.05)
  assert.ok(u.load<.6,'its wings hardly carry it any more')
  run(12,()=>!u.wrecked)
  assert.ok(u.wrecked&&u.p.y<start-40,'it came down')
  assert.ok(count('blast')>=2)
  assert.equal(arena.score.counts.fighter,1)
  assert.ok(arena.score.total>=1500)
  run(.05)
  assert.ok(!r.units.includes(u))
  r.damage(u,u.p.clone(),70,vec(0,0,1))
  assert.equal(arena.score.counts.fighter,1)
})

test('a fresh X prefers an incoming missile over a close jet, and ignores a receding missile',t=>{
  const {arena,player,r}=sky(t)
  const targets=new Targets({getContext:()=>null})
  const at=(kind,p,extra)=>({kind,p,v:vec(),hp:100,maxHp:100,...extra})
  const tank=at('tank',vec(0,900,-120)),jet=at('fighter',vec(60,940,-700))
  const missile={kind:'missile',p:vec(-90,930,-800),v:vec(0,0,-200),homing:true}
  arena.physics.ray=()=>null
  r.units.push(tank,jet)
  r.missiles.push(missile)
  const press=()=>{arena.time+=.1;targets.focus(arena,player,true);return targets.lock}
  assert.ok(press()===tank)
  jet.p.set(60,940,-300)
  assert.ok(press()===jet)
  // The missile turns back and triggers a warning before reaching 380 m.
  missile.p.set(-90,930,-580)
  missile.v.subVectors(player.eye,missile.p).setLength(240)
  assert.ok(press()===missile)
  missile.p.set(-90,930,-250)
  assert.ok(press()===missile)
  missile.v.negate()
  assert.ok(press()===jet)
  r.units.length=r.missiles.length=0
})

test('the aim leads a crossing jet to where the round meets it',t=>{
  const {arena,player,r}=sky(t)
  const targets=new Targets({getContext:()=>null})
  arena.physics.ray=()=>null
  const jet={kind:'fighter',p:vec(-150,960,-260),v:vec(160,0,0),hp:110,maxHp:110}
  r.units.push(jet)
  player.weapon=4
  const point=targets.focus(arena,player),dir=point.clone().sub(player.eye).normalize()
  let nearest=Infinity
  for(let time=0;time<1.26;time+=.002){
    const round=player.eye.clone().addScaledVector(dir,371*time).add(vec(0,-4.905*time*time,0))
    nearest=Math.min(nearest,round.distanceTo(jet.p.clone().addScaledVector(jet.v,time)))
  }
  assert.ok(nearest<8,'misses by '+nearest)
  r.units.length=0
})

test('the name of a missile never covers the stars',t=>{
  const {arena,player,r}=sky(t),labels=[],noop=()=>{}
  const ctx=new Proxy({measureText:()=>({width:45}),fillRect:(x,y,w,h)=>labels.push({left:x,top:y,right:x+w,bottom:y+h})},
    {get:(o,k)=>o[k]??noop,set:()=>true})
  const stars={left:860,top:20,right:1010,bottom:75,width:150,height:55}
  const view={eye:player.eye,q:rot(),fov:67},shown=panels=>{
    const targets=new Targets({width:1024,height:720,clientWidth:1024,clientHeight:720,getContext:()=>ctx},panels)
    labels.length=0
    targets.draw(arena,view,player)
    assert.equal(targets.visible.length,1)
    assert.ok(labels.length>0,'the missile has a label')
    return labels.some(b=>b.left<stars.right&&b.right>stars.left&&b.top<stars.bottom&&b.bottom>stars.top)
  }
  // It comes in just below the stars, where a label above it would cover them.
  r.missiles.push({kind:'missile',hp:1,p:player.eye.clone().add(vec(230.5,148.9,-300)),v:vec()})
  assert.ok(shown([]),'without knowing the HUD it would')
  assert.ok(!shown([{getBoundingClientRect:()=>stars}]))
})

test('a jet that hits the city breaks up: its burnt tail stays, the rest flies on',t=>{
  const {arena,r,run,jet}=sky(t,vec(12,1.7,30))
  r.reinforcements=()=>{}
  const u=jet(),roof=arena.city.towers.filter(b=>b.rows.length>12)[0]
  u.p.set(roof.x,roof.top+60,roof.z+150)
  u.v.set(0,-40,-140)
  const mass=u.mass,length=u.s.z
  r.damage(u,u.p.clone(),80,vec(0,1,0))
  assert.ok(u.failing)
  let pieces=[]
  run(14,()=>{
    if(!u.wrecked)return
    pieces=arena.objects.filter(o=>o.wreckOf===u)
    return false
  })
  assert.ok(u.wrecked)
  assert.equal(pieces.length,9)
  assert.ok(u.s.z<length*.6,'what stays is '+u.s.z+' m long')
  const sum=pieces.reduce((m,o)=>m+o.mass,0)
  assert.ok(Math.abs(u.mass+sum-mass)<.01,'no mass appears or vanishes')
  assert.ok(u.parts===u.full&&u.parts===u.distant&&!u.parts.some(a=>a.shape==='jetSides'))
  assert.ok(u.colliders.length===u.hulls.length&&!u.body.isKinematic())
  assert.ok(pieces.every(o=>o.body&&o.body.linvel().y>-60&&vec().copy(o.body.linvel()).length()<95))
  run(1.5)
  const far=pieces.map(o=>o.p.distanceTo(u.p))
  assert.ok(Math.max(...far)>9&&far.filter(d=>d>3).length>5,'they lie around it, up to '+Math.max(...far)+' m away')
})
