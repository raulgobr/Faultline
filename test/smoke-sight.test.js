import test from 'node:test'
import assert from 'node:assert/strict'
import {vec,rot,UP} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {MOOD} from '../src/game/crowd-mood.js'
import {noticeStall} from '../src/game/crowd-walk.js'

// Avenues run along z, 56 m apart. The fixture's towers leave them open, so
// smoke at one end of an avenue is in sight along its whole length and hidden
// from the next one.
const dt=1/60
const eye=vec(0,2,0)
const block=(x,z,floors=12)=>({kind:'tower',x,z,w:31.2,d:31.2,base:.22,top:.22+floors*4,nx:6,nz:6,dx:5.2,dz:5.2,
  rows:Array.from({length:floors},(_,f)=>({f}))})
const canyon=()=>[-84,-28,28,84].flatMap(x=>[-140,-84,-28,28,84,140].map(z=>block(x,z)))
function city(towers=canyon(),keep=false){
  const arena={city:{towers,props:[]},cars:[],ruins:[],falling:[],physics:{ray:()=>null},
    response:{units:[],hidden:true},fx:{fires:[]}}
  const c=arena.crowd=new Crowd(arena)
  if(!keep)while(c.people.length)c.remove(c.people.length-1)
  c.refreshBins()
  return {arena,c}
}
const blaze=(x,z,r=4)=>({p:vec(x,.4,z),r,life:9,fuel:90,obj:null})
// Somebody who walks along the pavement beside x, away from or towards -z.
function walker(c,x,z,north=true){
  const a=c.add(vec(x,.22,z)),side=c.nodes.filter(n=>Math.abs(n.p.x-x)<1).sort((m,n)=>m.p.z-n.p.z)
  const back=side.findLast(n=>n.p.z<z),on=side.find(n=>n.p.z>z)
  a.from=north?on:back
  a.dest=north?back:on
  a.face.set(0,0,north?-1:1)
  return a
}
const row=(c,n,x,z,north)=>Array.from({length:n},(_,i)=>walker(c,x,z+i*1.7-n*.85,north))
const run=(c,seconds,each)=>{for(let i=0;i<Math.round(seconds/dt);i++){c.step(dt,eye);each?.()}}
const flees=a=>a.panic>0&&a.speed>2.2
const away=(a,p)=>Math.hypot(a.p.x-p.x,a.p.z-p.z)

test('SMOKE-01 people run from smoke at the far end of the street, people behind a building do not',()=>{
  const {arena,c}=city(),fire=blaze(0,-64)
  const inView=row(c,12,10.74,56+28),hidden=row(c,12,45.26,28)
  run(c,1)
  assert.ok(inView.every(a=>!a.panic))
  arena.fx.fires.push(fire)
  const before=inView.map(a=>away(a,fire.p))
  assert.ok(Math.min(...before)>118,'nobody is near')
  run(c,9)
  assert.ok(inView.filter(flees).length>=10,inView.filter(flees).length+' of 12 run')
  assert.ok(inView.every((a,i)=>away(a,fire.p)>before[i]+4),'and they run away from it')
  assert.ok(hidden.every(a=>!a.panic),'who sees nothing walks on')
  let toward=0
  run(c,11)
  run(c,10,()=>{for(const a of inView)if(a.speed>.5&&a.v.z<-.5&&c.smoke.visible(a.p.x,1.8,a.p.z))toward++})
  assert.ok(toward<30,'nobody walks towards it later on: '+toward)
})

test('SMOKE-02 the reaction takes longer from afar and with the smoke behind them',()=>{
  const {arena,c}=city()
  const near=row(c,12,10.74,-20),far=row(c,12,-10.74,80),turned=row(c,12,10.74,80,false)
  const ran=new Map(),started=new Map()
  arena.fx.fires.push(blaze(0,-64))
  run(c,12,()=>{for(const a of c.people){
    if(a.mood===MOOD.STARTLED&&!started.has(a))started.set(a,c.time)
    if(flees(a)&&!ran.has(a))ran.set(a,c.time)
  }})
  const mean=list=>list.reduce((sum,a)=>sum+(ran.get(a)??12),0)/list.length
  assert.ok(mean(near)<mean(far)-.3&&mean(far)<mean(turned)-.4,[near,far,turned].map(l=>mean(l).toFixed(2)).join(' '))
  assert.ok(mean(turned)<6)
  // A start at first, at different moments and never for long.
  assert.ok(far.filter(a=>started.has(a)).length>8)
  const times=far.map(a=>ran.get(a))
  assert.ok(Math.max(...times)-Math.min(...times)>.4,'they do not all start at the same moment')
})

test('SMOKE-03 a building that has come down hides nothing any more',()=>{
  const towers=canyon(),{arena,c}=city(towers),fire=blaze(0,-28)
  const people=row(c,8,45.26,8)
  arena.fx.fires.push(fire)
  run(c,3)
  assert.ok(people.every(a=>!a.panic))
  for(const b of towers)if(b.x===28&&Math.abs(b.z)===28){b.rows.length=0;b.top=b.base}
  run(c,4)
  assert.ok(people.filter(a=>a.panic>0).length>=7)
})

test('SMOKE-04 whoever comes round a corner and sees the smoke turns round, and out of its sight they calm down',()=>{
  const {arena,c}=city(),fire=blaze(0,-90)
  arena.fx.fires.push(fire)
  // From the side street towards the avenue on which it burns.
  const corner=c.nodes.find(n=>Math.abs(n.p.x-10.74)<.1&&Math.abs(n.p.z-45.26)<.1)
  const start=c.nodes.find(n=>Math.abs(n.p.x-45.26)<.1&&Math.abs(n.p.z-45.26)<.1)
  const people=Array.from({length:6},(_,i)=>{
    const a=c.add(vec(26+i*2.4,.22,45.26))
    a.from=start
    a.dest=corner
    a.face.set(-1,0,0)
    return a
  })
  let frightened=0
  const nearest=people.map(()=>999)
  run(c,60,()=>{
    if(people.some(a=>a.panic>0))frightened++
    // Later on, calm again, some take the next street, where nobody sees it.
    people.forEach((a,i)=>{if(Math.abs(a.p.x)<14)nearest[i]=Math.min(nearest[i],away(a,fire.p))})
  })
  assert.ok(frightened>0,'they notice it at the corner')
  assert.ok(nearest.every(d=>d>112),'nobody walks up the avenue: '+nearest.map(d=>d.toFixed(0)))
  assert.ok(people.filter(a=>!a.panic&&!c.smoke.visible(a.p.x,1.8,a.p.z)).length>=5,'round the corner they are calm again')
})

test('SMOKE-05 nobody films, crouches or stands at a cordon with smoke in sight',()=>{
  const {arena,c}=city(),idle=row(c,9,10.74,20)
  idle.forEach((a,i)=>{
    a.act=[MOOD.FILMING,MOOD.WATCHING,MOOD.STARTLED][i%3]
    a.wait=60
    a.look.set(0,5,-60)
    if(a.act===MOOD.WATCHING){a.show={watchers:1};a.from=null}
  })
  run(c,2)
  assert.ok(idle.every(a=>a.act))
  arena.fx.fires.push(blaze(0,-64))
  run(c,5)
  assert.ok(idle.every(a=>!a.act&&a.panic>0&&!a.show))
  const node=c.nodes.find(n=>Math.abs(n.p.x-10.74)<.1&&Math.abs(n.p.z-10.74)<.1)
  assert.ok(c.smoke.exposure(node)>0)
})

test('SMOKE-06 the cloud of a collapse frightens the whole street, police and firefighters stay',()=>{
  const towers=canyon(),b=towers.find(b=>b.x===28&&b.z===28),{arena,c}=city(towers)
  const crowd=[...row(c,14,10.74,-110),...row(c,14,-10.74,140,true)]
  const car={p:vec(-4,.9,-70),kind:'patrol',hp:95,stopped:true,q:rot(),s:vec(2,1.6,4.6)}
  arena.response.units.push(car)
  run(c,2)
  const crew=c.people.filter(a=>a.role==='patrol')
  assert.ok(crew.length===2)
  const section={kind:'falling',tower:b,materialVolume:1900,s:vec(28,30,40),dir:vec(-1,0,0),p:vec(28,30,28)}
  c.event('collapse',vec(28,30,28),14,section.dir,section)
  c.event('crushFront',vec(28,26,28),14,section.dir,{volume:300})
  run(c,7)
  assert.ok(crowd.filter(a=>a.panic>0).length>=25,crowd.filter(a=>a.panic>0).length+' of 28')
  assert.ok(crew.every(a=>a.role==='patrol'&&!a.panic&&away(a,car.p)<14))
  // The dust settles. Then the streets are quiet again.
  run(c,60)
  assert.ok(!c.smoke.plumes.length&&crowd.every(a=>!a.panic))
})

test('SMOKE-07 a small fire frightens the block, a car that burns 80 m and mist hides what is far away',()=>{
  const seen=(r,z,clarity=1)=>{
    const {arena,c}=city()
    c.smoke.clarity=clarity
    arena.fx.fires.push(blaze(0,0,r))
    run(c,6)
    return !!c.smoke.visible(10.74,1.8,z)
  }
  assert.ok(seen(2.1,72)&&!seen(2.1,92))
  assert.ok(!seen(1.4,60)&&seen(1.4,30))
  assert.ok(seen(4.2,150)&&!seen(4.2,150,.6)&&seen(4.2,95,.6))
})

test('SMOKE-08 the cloud of an explosion hangs in the air for a while and is gone after that',()=>{
  const {c}=city(),people=row(c,10,10.74,-28)
  c.event('blast',vec(0,1,56),9.65)
  run(c,5)
  assert.ok(people.filter(a=>a.panic>0).length>=8,'85 m away')
  assert.equal(c.smoke.plumes.length,1)
  c.event('blast',vec(6,3,50),9.65)
  run(c,.5)
  assert.equal(c.smoke.plumes.length,1,'two shots into one place are one cloud')
  run(c,16)
  assert.equal(c.smoke.plumes.length,0)
  for(let i=0;i<30;i++)c.event('blast',vec(-200+i*14,1,-200+(i%5)*90),12)
  run(c,.5)
  assert.ok(c.smoke.plumes.length<=10)
})

test('SMOKE-09 a driver who gets out runs round the own car instead of into it',()=>{
  const {arena,c}=city([])
  // Behind the car lies the nearest corner, and further on the danger.
  const car={p:vec(1.82,.81,69.4),s:vec(2,1.6,4.56),q:rot(0,Math.PI),axis:0,sign:1,velocity:0,speed:10,vehicle:true,kind:'hatch',abandoned:true}
  arena.cars.push(car)
  c.refreshBins()
  const a=c.add(vec(-.1,.02,69.4)),danger=vec(27,4,28)
  c.alarm(a,danger)
  assert.ok(away(a.dest,danger)>away(a,danger),'the first way leads away from the danger')
  run(c,4)
  assert.ok(away(a,car.p)>12,'only '+away(a,car.p).toFixed(1)+' m away')
  // Even with a goal straight across the car nobody is held against it.
  const b=c.add(vec(.1,.02,68.6))
  b.dest={p:vec(10.7,.22,68.7),links:[],block:{}}
  b.panic=9
  b.threat.set(-60,0,68)
  run(c,3)
  assert.ok(b.p.x>4.5,'still at '+b.p.x.toFixed(1))
})

test('SMOKE-10 whoever trembles on the spot tries another way, and may squeeze through a gap',()=>{
  const {c}=city([]),a=c.add(vec(2,.02,68))
  c.alarm(a,vec(40,0,10))
  const first=a.dest
  // Pushed to and fro between two wrecks: fast, and still getting nowhere.
  for(let i=0;i<130;i++){
    a.speed=2.2
    a.p.set(2+i%2*.15,.02,68)
    noticeStall(c,a,dt)
  }
  assert.ok(a.dest!==first&&a.squeeze>c.time)
  // Somebody who walks slowly is not held.
  const slow=c.add(vec(9,.22,30)),goal=slow.dest
  for(let i=0;i<400;i++){
    slow.p.z+=.4*dt
    noticeStall(c,slow,dt)
  }
  assert.ok(slow.dest===goal&&!slow.squeeze)
})

test('SMOKE-15 a car that stands on the crosswalk holds nobody, whether they run or walk',()=>{
  for(const [panic,limit] of [[30,5],[0,11]])for(const cars of [[[57.82,9.1]],[[57.82,10.7]],[[57.82,10],[54.18,11]],[[57.82,7.2],[57.82,13.7]]]){
    const {arena,c}=city([])
    for(const [x,z] of cars)arena.cars.push({p:vec(x,.81,z),s:vec(2,1.6,4.56),q:rot(),axis:0,sign:1,velocity:0,speed:10,vehicle:true,kind:'car'})
    c.refreshBins()
    const at=(x,z)=>c.nodes.find(n=>Math.abs(n.p.x-x)<.1&&Math.abs(n.p.z-z)<.1)
    const people=[[52,10.7],[51,10],[50,11.5]].map(([x,z])=>{
      const a=c.add(vec(x,.02,z))
      a.from=at(45.26,10.74)
      a.dest=at(66.74,10.74)
      a.crossing=true
      a.panic=panic
      a.threat.set(28,4,28)
      return a
    })
    const turns=people.map(()=>0),way=people.map(()=>0)
    run(c,limit,()=>people.forEach((a,i)=>{
      if(a.p.x>60.5||Math.abs(a.v.z)<.6)return
      if(way[i]&&Math.sign(a.v.z)!==way[i])turns[i]++
      way[i]=Math.sign(a.v.z)
    }))
    assert.ok(people.every(a=>a.p.x>60.5),'across: '+people.map(a=>a.p.x.toFixed(1)))
    assert.ok(Math.max(...turns)<=4,'changes of direction: '+turns)
  }
})

test('SMOKE-11 one step looks at a small share of the crowd, the same way in every session',()=>{
  const session=()=>{
    const {arena,c}=city(canyon(),true)
    let looks=0,most=0
    const inner=c.smoke.look
    c.smoke.look=function(...args){looks++;return inner.apply(this,args)}
    arena.fx.fires.push(blaze(0,-64),blaze(60,30,3))
    for(let i=0;i<300;i++){looks=0;c.step(dt,eye);most=Math.max(most,looks)}
    assert.ok(most>0&&most<=c.people.length/20)
    return c.people.map(a=>a.mood+':'+a.p.x.toFixed(4)+':'+a.p.z.toFixed(4)).join()
  }
  assert.ok(session()===session())
})

test('SMOKE-18 between two fires people turn back once for each at most and find a way out',()=>{
  const {arena,c}=city(),people=[...row(c,6,-10.74,-28),...row(c,6,10.74,-28,false)]
  // One down the avenue, the other in the side street that leads away from it.
  arena.fx.fires.push(blaze(-3,-85,2.6),blaze(-53,5,2.6))
  const way=new Map(),turns=new Map(people.map(a=>[a,0]))
  run(c,40,()=>{
    for(const a of people){
      const was=way.get(a)
      if(was&&a.from&&was[0]===a.dest&&was[1]===a.from)turns.set(a,turns.get(a)+1)
      way.set(a,[a.from,a.dest])
    }
  })
  assert.ok(Math.max(...turns.values())<=3,'turned back '+[...turns.values()])
  const caught=people.filter(a=>Math.abs(a.p.x)<13&&a.p.z>-50&&a.p.z<-6)
  assert.ok(caught.length<=1,caught.length+' of '+people.length+' still run to and fro')
})
test('SMOKE-19 a runner turns back when new smoke rises in front',()=>{
  const {arena,c}=city(),{fires}=arena.fx,a=walker(c,-10.74,-22)
  fires.push(blaze(0,-90))
  run(c,3)
  assert.ok(flees(a)&&a.v.z>0)
  fires.push(blaze(0,14,5))
  run(c,3)
  assert.ok(a.v.z<0||Math.abs(a.v.x)>1,'runs on towards it')
})
