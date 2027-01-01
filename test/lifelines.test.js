import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {Score} from '../src/game/score.js'
import {stockGarage} from '../src/game/garage.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {vec} from '../src/game/common.js'
import {LONGER,Lifelines,SHARE,SOONER} from '../src/game/lifelines.js'
import {GONE} from '../src/game/areas/refinery-fire.js'
import {blast} from './helpers/meltdown.js'

await Physics.ready()
const dt=1/60,IDS=['command','fuel','power']

// The old city with its three hearts and a player far away from them. Calls are only
// counted, and nobody who was called ever comes.
function city(t,areas=['fort','refinery','power']){
  const news=[],arena=new Arena('free',(kind,p,size,dir,obj)=>{
    if(kind==='notice')news.push(obj)
    if(arena.listeners)hearSystems(arena,kind,p,size,dir,obj)
  },false,{areas}),player=new Player()
  t.after(()=>arena.dispose())
  player.eye.set(0,2,0)
  const r=arena.response=new Response(arena,player),{lines}=r
  stockGarage(arena)
  createSystems(arena,player)
  const pass=seconds=>{for(let i=0;i<seconds*2;i++){arena.time+=.5;lines.step()}}
  const strike=m=>arena.structures.strike(m,1e6,m.p.clone(),vec(1,0,0))
  // A transformer burns for a moment before it goes up.
  const burst=m=>{strike(m);arena.structures.dismount(m)}
  const steel=name=>arena.structures.list.find(s=>s.area==='fort'&&s.name===name)
  const kill={
    command(){for(const [name,id] of [['Search radar','m0'],['Radome','house'],['Radio mast','m0']])strike(steel(name).ids.get(id))},
    fuel(){
      const {refinery}=arena,{vessels}=refinery
      refinery.gone=Math.ceil(vessels.length*SHARE)
      for(const v of vessels.slice(0,refinery.gone))Object.assign(v,{state:GONE,unpaid:!!arena.unpaid})
    },
    power(){for(const i of [0,1,2])burst(arena.plant.bank.ids.get('tank#'+i));arena.plant.step(dt)}
  }
  const count=asked=>{
    r.deploy=kind=>{
      asked[kind]=(asked[kind]??0)+1
      const u={kind,hp:100,p:vec()}
      r.units.push(u)
      return u
    }
  }
  const call=()=>{
    const {time}=arena
    for(let i=0;i<60;i++){arena.time+=.001;r.dispatch=0;r.reinforcements()}
    arena.time=time
  }
  // How many of each kind the wave of so many stars asks for.
  const wave=(level,difficulty='easy')=>{
    arena.difficulty=difficulty
    r.updateDifficulty()
    Object.assign(r,{level,points:3000,coolAt:1e9,advance:1e9,dispatch:0,reserve:{},rejected:{},units:[],convoy:null})
    const asked={}
    count(asked)
    call()
    return asked
  }
  // Seconds until the police send somebody for a shot.
  const firstCar=()=>{
    const asked={},from=arena.time
    Object.assign(r,{level:0,points:0,units:[],dispatch:0,coolAt:0,starAt:from,since:from,sighted:()=>true})
    count(asked)
    r.event('auto',player.eye.clone(),1)
    for(let i=0;i<40/dt&&!r.units.length;i++){arena.time+=dt;r.updateLevel();r.reinforcements()}
    assert.deepEqual(asked,{patrol:1})
    return arena.time-from
  }
  const parked=kind=>arena.garage.filter(e=>e.kind===kind&&e.obj.hp>0).map(e=>e.obj)
  const told=text=>news.filter(a=>a.text===text),heart=id=>lines.hearts.find(h=>h.id===id)
  pass(1)
  return {arena,player,r,lines,news,pass,strike,burst,steel,kill,wave,call,firstCar,parked,told,heart}
}
const LINES={
  command:['Fort Calder is silent','No more tanks or helicopters'],
  fuel:['Cinder Point burns','Half as many tanks come, and late'],
  power:['Dynamo Flats is dead','In dark streets they lose you sooner']
}
// The waves of Easy and Hard, what each heart leaves of them, and the line under the stars.
const WAVES={
  easy:{4:{patrol:2,helicopter:1,apc:2,tank:1},5:{patrol:2,helicopter:2,apc:2,tank:2,truck:2},6:{fighter:2,patrol:2,helicopter:3,apc:2,tank:3,truck:2}},
  hard:{4:{patrol:4,helicopter:1,apc:2,tank:3},6:{fighter:4,patrol:4,helicopter:3,apc:2,tank:5,truck:2}}
}
const AFTER={
  command:{
    easy:{4:{patrol:2,apc:2},5:{patrol:2,apc:2,truck:2},6:{fighter:2,patrol:2,apc:2,truck:2}},
    hard:{4:{patrol:4,apc:2},6:{fighter:4,patrol:4,apc:2,truck:2}}
  },
  fuel:{
    easy:{4:{patrol:2,helicopter:1,apc:1},5:{patrol:2,helicopter:2,apc:1,tank:1,truck:1},6:{fighter:1,patrol:2,helicopter:3,apc:1,tank:1,truck:1}},
    hard:{4:{patrol:4,helicopter:1,apc:1,tank:1},6:{fighter:1,patrol:4,helicopter:3,apc:1,tank:2,truck:1}}
  },
  power:WAVES
}
const USUAL={3:'Military support',4:'Tank division',5:'Army deployed',6:'F-16 air strike'}
const LABELS={
  command:{easy:{...USUAL,3:'No helicopters: the fort is down',4:'No tanks: Fort Calder is down'},hard:{4:'No tanks: Fort Calder is down'}},
  fuel:{easy:{...USUAL,4:'No tanks: the refinery burns',5:'Few trucks: the refinery burns',6:'Few jets: the refinery burns'},hard:{4:'Few tanks: the refinery burns'}},
  power:{easy:USUAL,hard:USUAL}
}
const sorted=o=>Object.entries(o).sort(([a],[b])=>a<b?-1:1)
const same=(a,b,message)=>assert.deepEqual(sorted(a),sorted(b),message)

for(const id of IDS)test(`${LINES[id][0]}: its part is missing for the rest of the run, and one line says so`,t=>{
  const {arena,r,lines,news,pass,kill,wave,told}=city(t)
  const all=waves=>{for(const [difficulty,levels] of Object.entries(waves))for(const [n,units] of Object.entries(levels))same(wave(+n,difficulty),units,`${n} stars on ${difficulty}`)}
  all(WAVES)
  assert.ok(!IDS.some(a=>lines.dead(a)))
  assert.equal(news.length,0)
  kill[id]()
  pass(1)
  assert.deepEqual(IDS.filter(a=>lines.dead(a)),[id])
  assert.deepEqual(news.filter(a=>Object.values(LINES).some(([text])=>a.text===text)).map(a=>[a.text,a.sub,a.tone]),[[...LINES[id],'good']])
  all(AFTER[id])
  // Under the stars stands why, as long as nobody of them is there.
  for(const [difficulty,levels] of Object.entries(LABELS[id]))for(const [n,text] of Object.entries(levels)){
    wave(+n,difficulty)
    r.units=[]
    assert.equal(r.label,text)
    assert.ok(r.label.length<=34)
  }
  // Twenty minutes later, and with stars that are held.
  pass(1200)
  arena.rules={stars:6}
  all(AFTER[id])
  assert.equal(told(LINES[id][0]).length,1)
  for(const old of ['Radar dome down','Fuel runs short','Fort Calder weakened','City blackout'])assert.equal(told(old).length,0)
  // The map shows all three, and what has become of them.
  assert.deepEqual(lines.hearts.map(h=>h.id),IDS)
  for(const h of lines.hearts)assert.ok(h.name&&h.feeds.length<=48&&h.p.x**2+h.p.z**2>1e5&&h.dead===(h.id===id)&&h.share===(h.id===id?1:0),h.id)
})

test('the truck that follows a lost one brings a carrier of its own, but not on rations',t=>{
  const {arena,r,lines,kill,pass,wave,call}=city(t,['refinery']),army=()=>['apc','truck'].map(kind=>r.units.filter(u=>u.kind===kind).length)
  const lose=()=>{r.units=r.units.filter(u=>u.kind!=='truck');arena.time+=60;call()}
  wave(5)
  assert.deepEqual(army(),[2,2])
  lose()
  assert.deepEqual(army(),[3,2])
  kill.fuel()
  pass(1)
  assert.ok(lines.dead('fuel'))
  wave(5)
  assert.deepEqual(army(),[1,1])
  lose()
  assert.deepEqual(army(),[1,1])
  // The carrier of four stars is in the street already when the fifth comes.
  wave(4)
  r.level=5
  call()
  assert.deepEqual(army(),[1,1])
  // Under the stars stands the refinery only for what it has taken away itself.
  const jet=()=>lines.lose({kind:'fighter',p:vec(-755,1,-525)})
  lines.parked.fighter={all:2,gone:0}
  const label=difficulty=>{wave(6,difficulty);r.units=[];return r.label}
  jet()
  jet()
  assert.equal(label('easy'),'No jets: lost at the fort')
  assert.equal(label('hard'),'Few jets: the refinery burns')
})

test('whoever is in the street already goes on, and the line under the stars does not deny it',t=>{
  const {r,pass,kill,wave}=city(t,['fort'])
  kill.command()
  pass(1)
  wave(4,'hard')
  const tanks=n=>Array.from({length:n},()=>({kind:'tank',hp:100,p:vec()}))
  r.units=tanks(1)
  assert.equal(r.label,'Few tanks: Fort Calder is down')
  r.units=tanks(3)
  assert.equal(r.label,USUAL[4])
  Object.assign(r,{level:1,units:[]})
  assert.equal(r.label,'Patrol dispatched')
  r.searching=true
  assert.equal(r.label,'Searching')
  Object.assign(r,{searching:false,level:7})
  r.arena.boss={alive:true}
  assert.equal(r.label,'Goliath deployed')
})

test('the map tells how far each of them is, and two aerials of the fort are not enough',t=>{
  const {arena,lines,pass,strike,burst,steel,told,heart}=city(t),{refinery,plant}=arena
  const step=()=>{plant.step(dt);pass(1)}
  strike(steel('Radome').ids.get('ball'))
  refinery.gone=Math.floor(refinery.vessels.length*SHARE)-1
  burst(plant.bank.ids.get('tank#0'))
  step()
  assert.ok(!IDS.some(a=>lines.dead(a)))
  assert.equal(heart('command').share,1/3)
  assert.ok(heart('fuel').share>.8&&heart('fuel').share<1)
  assert.ok(Math.abs(heart('power').share-1/3)<1e-9)
  plant.halls[0].rows.length=2
  step()
  assert.ok(Math.abs(heart('power').share-.5)<1e-9)
  strike(steel('Radio mast').ids.get('m3'))
  step()
  assert.ok(heart('command').share===2/3&&!lines.dead('command'))
  strike(steel('Search radar').ids.get('deck'))
  for(const s of plant.yard)for(const m of s.members)if(m.id.startsWith('beam'))strike(m)
  step()
  assert.ok(lines.dead('command')&&told(LINES.command[0]).length===1)
  assert.ok(heart('power').share===1&&lines.dead('power')&&!plant.live)
})

test('with all three dead, and not by the player, the police come as soon as ever and the rest of a wave is filled',t=>{
  const {arena,lines,pass,kill,wave,firstCar,told}=city(t),whole=firstCar()
  arena.unpaid=true
  for(const id of IDS)kill[id]()
  arena.unpaid=false
  pass(1)
  for(const id of IDS)assert.deepEqual(told(LINES[id][0]).map(a=>[lines.dead(id),a.tone]),[[true,'info']],id)
  const dead=firstCar()
  assert.ok(Math.abs(whole-dead)<.1,`${dead} s instead of ${whole} s`)
  same(wave(1),{patrol:1})
  same(wave(3),{patrol:2,apc:1})
  same(wave(6),{fighter:1,patrol:2,apc:1,truck:1})
  same(wave(7),{fighter:1,patrol:1,apc:1,truck:1})
})

test('a city without these places hunts as before, and in a storm no helicopter takes off',t=>{
  const {arena,r,lines,news,pass,wave}=city(t,false),whole=WAVES.easy[6]
  pass(200)
  assert.ok(!lines.hearts.length&&!news.length)
  for(const n of [4,5,6])same(wave(n),WAVES.easy[n])
  arena.weather={storm:.8}
  same(wave(6),{fighter:2,patrol:2,apc:2,tank:3,truck:2})
  // One that is up already goes on.
  r.units.push({kind:'helicopter',hp:100,p:vec(0,40,0)})
  r.dispatch=0
  r.reinforcements()
  assert.ok(r.units.some(u=>u.kind==='helicopter'&&!u.leaving))
  arena.weather.storm=.3
  same(wave(6),whole)
})

test('the blast of the reactor kills the station with one line',async t=>{
  const {a,player,run,boom}=await blast(t,vec(0,40,900)),news=[],{emit}=a
  a.emit=(kind,p,size,dir,obj)=>{if(kind==='notice')news.push(obj);emit(kind,p,size,dir,obj)}
  const lines=new Lifelines(a)
  Object.assign(a.response,{player,lines,step(){lines.step()}})
  run(.5)
  boom()
  const before=news.length
  run(6)
  assert.ok(lines.dead('power')&&!a.plant.live)
  // What the wave does to the woods and the bridges is news of its own.
  const about=news.slice(before).filter(n=>/Dynamo|grid|blackout|current/i.test(n.text+' '+n.sub))
  assert.deepEqual(about.map(n=>[n.text,n.tone]),[[LINES.power[0],'good']])
})

// --- what stands at the fort ------------------------------------------------------
test('what is blown up in the fort is missing for the rest of the run, and nothing else is',t=>{
  const {r,lines,news,parked,pass,wave}=city(t,['fort']),whole=WAVES.easy[6],tanks=parked('tank')
  // One that the player lost in the city, or a patrol car, costs the army nothing.
  lines.lose({kind:'tank',p:vec(30,1,30)})
  lines.lose({kind:'patrol',p:vec(-680,1,-252)})
  pass(1)
  same(wave(6),whole)
  assert.equal(news.length,0)
  assert.equal(tanks.length,7)
  r.damage(tanks[0],tanks[0].p.clone(),1e5)
  same(wave(6),{...whole,tank:2})
  pass(1)
  for(const u of tanks.slice(1,4))r.damage(u,u.p.clone(),1e5)
  pass(1200)
  same(wave(6),{...whole,tank:1})
  assert.deepEqual(news.map(a=>[a.text,a.sub,a.tone]),[['Fort Calder','Fewer tanks from now on','good']])
  Object.assign(r,{level:4,units:[]})
  assert.equal(r.label,'No tanks: lost at the fort')
})
test('one raid makes one line, and the silent fort none for what it does not send anyway',t=>{
  const {lines,news,parked,pass,wave,kill}=city(t,['fort'])
  for(const u of parked('truck').slice(0,3))lines.lose({kind:'truck',p:u.p})
  pass(1)
  // Aircraft stand in the hangar. Their end is the same.
  for(let i=0;i<6;i++)lines.lose({kind:'helicopter',p:vec(-657,1,-416)})
  pass(1)
  for(let i=0;i<2;i++)lines.lose({kind:'fighter',p:vec(-755,1,-525)})
  assert.equal(news.length,0)
  pass(2)
  assert.deepEqual(news.map(a=>[a.sub,a.tone]),[['Fewer trucks, helicopters and jets from now on','good']])
  const now=wave(6)
  assert.ok(!now.helicopter&&!now.fighter&&!now.truck&&now.tank===3&&now.patrol===2,JSON.stringify(now))
  for(const u of parked('tank').slice(0,2))lines.lose({kind:'tank',p:u.p})
  kill.command()
  pass(5)
  assert.deepEqual(news.slice(1).map(a=>a.text),[LINES.command[0]])
})
test('what a tornado does at the fort is told in another tone, and so is a raid only if nobody helped it',()=>{
  for(const [blames,tone] of [[[true],'info'],[[true,false],'good'],[[false,true],'good']]){
    const run=hunt(),{arena,r:{lines}}=run,at=vec(-680,1,-252)
    lines.parked={tank:{all:7,gone:0},truck:{all:5,gone:0}}
    blames.forEach((unpaid,i)=>{
      arena.unpaid=unpaid
      lines.lose({kind:['tank','truck'][i],p:at})
    })
    arena.unpaid=false
    for(let i=0;i<8;i++){arena.time+=.5;lines.step()}
    assert.deepEqual(run.news().map(a=>a.tone),[tone])
  }
})

// --- stars and search -----------------------------------------------------
// Only the stars, without a city and without anybody who comes. `dead` are hearts that are.
function hunt({dead=[],dark=()=>false}={}){
  const events=[],player=new Player(),score=new Score()
  const arena={score,time:0,power:{lit:(x,z)=>!dark(x,z)},emit(kind,p,size,dir,obj){events.push({kind,size,at:arena.time,obj})}}
  const r=arena.response=new Response(arena,player),run={arena,player,r,seen:true,
    times:()=>events.filter(e=>e.kind==='alert').map(e=>e.at),
    news:()=>events.filter(e=>e.kind==='notice').map(e=>e.obj),
    fell(n){for(let i=0;i<n;i++)score.destroy({kind:'tower'},12)},
    step(seconds,done=()=>false){
      for(let i=Math.round(seconds/dt);i>0&&!done();i--){arena.time+=dt;r.updateLevel()}
      return run
    },
    until(level){
      run.step(600,()=>r.level===level)
      assert.equal(r.level,level)
      return arena.time
    }
  }
  r.lines.hearts=dead.map(id=>({id,dead:true,left:{}}))
  r.sighted=()=>{r.hadObservers=true;return run.seen}
  return run
}
const near=(a,b,by,message)=>assert.ok(Math.abs(a-b)<=by,`${message??''} ${a} instead of ${b}`)

test('without the fort every star lasts ten seconds longer, the one of the moment as well',()=>{
  const [whole,silent]=[[],['command']].map(dead=>{
    const run=hunt({dead})
    run.fell(11)
    run.step(300)
    return run.times()
  })
  assert.equal(silent.length,6)
  near(silent[0],whole[0],dt*1.5,'the first one comes as ever')
  for(let i=1;i<6;i++)near(silent[i]-silent[i-1],whole[i]-whole[i-1]+LONGER,dt*1.5,`star ${i+1} after`)
  const run=hunt(),{r}=run
  run.fell(11)
  run.until(2)
  run.step(3)
  const due=r.advance
  r.warning=2
  r.lines.hearts=[{id:'command',lost:()=>1,hit:()=>[],left:{}}]
  r.lines.step()
  near(r.advance,due+LONGER,1e-9)
  assert.equal(r.warning,0,'the three beeps come again')
})

test('without the fort nobody widens the search, neither for a lost player nor for one who reappears',()=>{
  for(const dead of [[],['command']]){
    const run=hunt({dead}),{r,player}=run
    run.fell(3)
    run.until(2)
    run.seen=false
    run.step(12)
    assert.ok(r.searching)
    assert.equal(r.areaReported,!dead.length)
    const spot=vec(300,2,-180),was=r.lastKnown.clone()
    player.vanished=true
    run.step(1)
    player.vanished=false
    player.eye.copy(spot)
    r.event('arrival',spot.clone(),3)
    run.step(8)
    assert.ok(r.searching)
    assert.equal(r.areaReported,!dead.length)
    assert.equal(r.lastKnown.distanceTo(was)>100,!dead.length)
  }
})

test('in a block without current they lose the player half as fast again, and the seconds are right',()=>{
  const gone=(level,dark)=>{
    const run=hunt({dark:()=>dark}),{r,arena}=run
    run.fell(11)
    run.until(level)
    run.seen=false
    const from=arena.time
    run.step(30,()=>r.searching)
    const search=arena.time-from,end=arena.time+r.unseen
    assert.ok(r.unseen<Infinity)
    run.step(200,()=>{
      if(r.level)near(arena.time+r.unseen,end,.3,`${level} stars`)
      return !r.level
    })
    near(arena.time,end,.3,`from ${level} stars`)
    return {search,fade:arena.time-from-search}
  }
  for(let level=1;level<=6;level++){
    const light=gone(level,false),dark=gone(level,true)
    near(light.search/dark.search,SOONER,.12)
    near(light.fade/dark.fade,SOONER,.03)
  }
})
test('only the block where the player is counts, by day as well, and only while nobody sees him',()=>{
  const run=hunt({dark:x=>x>100}),{r,arena,player}=run
  run.fell(11)
  run.until(3)
  player.eye.x=200
  const cool=r.coolAt
  run.step(5)
  assert.ok(r.coolAt>=cool&&r.unseen===Infinity,'in sight the darkness changes nothing')
  run.seen=false
  run.step(10,()=>r.searching)
  const dark=r.unseen
  player.eye.x=0
  near(r.unseen,dark*SOONER,1e-6,'back in the light')
  const end=arena.time+r.unseen
  run.step(5)
  near(arena.time+r.unseen,end,dt*2)
})
