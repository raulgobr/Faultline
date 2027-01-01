import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Career,careerKey} from '../src/game/career.js'
import {UPGRADES,createUpgrades,perksOf,priceAt} from '../src/game/upgrades.js'
import {createDeeds} from '../src/game/deeds.js'
import {clearedIn,watchVacancy} from '../src/game/vacancy.js'
import {Score} from '../src/game/score.js'
import {BASE} from '../src/game/pay.js'
import {vec} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {Effects} from '../src/game/effects.js'
import {shoreCity} from './helpers/shore-city.js'

// A storage that several tabs share. `broken` refuses to be written.
function drive(saved){
  const disk={text:typeof saved==='string'?saved:JSON.stringify(saved),broken:false,getItem:key=>key===careerKey?disk.text:null,setItem(key,text){
    if(disk.broken)throw new Error('QuotaExceededError')
    disk.text=text
  }}
  return disk
}
// What 0.16.0 does when its tab writes: it drops every field that it does not know, and
// keeps the numbers in `owned`, up to 20.
function oldTab(disk,work=()=>{}){
  const {points=0,earned=0,owned={},missions={}}=JSON.parse(disk.text)
  const record={points,earned,owned:Object.fromEntries(Object.entries(owned).map(([id,n])=>[id,Math.min(20,n)])),off:{},missions}
  work(record)
  disk.text=JSON.stringify(record)
}
const ALL={impulse:4,cutter:3,well:3,meteor:3,barrel:4,shells:4,blades:3,armor:5,repair:4,flight:4,grapple:3,charges:4,hull:4,loader:4}

// --- the refund ------------------------------------------------------------------------

test('what was spent on the old upgrades comes back once, and the seven start at nothing',()=>{
  const disk=drive({points:400,earned:60000,owned:{impulse:2,barrel:1,shells:1},off:{barrel:1},missions:{pier:{medal:2,best:10,done:1}}})
  const first=new Career(disk),back=10000+25000+6000+8000
  assert.deepEqual([first.points,first.earned,first.owned,first.back],[400+back,60000,{},back])
  assert.equal(first.missions.pier.medal,2)
  for(let i=0;i<3;i++)assert.equal(new Career(disk).points,400+back,'not again with every start')
  // The new steps have some of the old names, and are never taken for the old ones.
  assert.ok(first.buy('impulse',5000))
  assert.deepEqual([new Career(disk).points,new Career(disk).owned],[back-4600,{impulse:1}])
  assert.equal(new Career(drive({points:0,owned:ALL})).points,1811000,'the price of all fourteen')
  assert.equal(new Career(drive({points:70,earned:90})).back,0,'nothing was bought, so nothing comes back')
})

test('two tabs, a broken record and a full disk never make it pay twice',()=>{
  const disk=drive({points:0,owned:{well:2}}),first=new Career(disk),second=new Career(disk)
  second.credit(50)
  second.save()
  first.refresh()
  assert.deepEqual([first.points,second.points,JSON.parse(disk.text).points],[35050,35050,35050])
  // A tab of 0.16.0 that is still open writes too, and knows nothing of all this.
  assert.ok(first.buy('well',5000)&&first.deed('well'))
  first.fell('docks')
  oldTab(disk,record=>{record.points+=7})
  const after=new Career(disk)
  assert.deepEqual([after.points,after.owned,after.deeds,after.fallen],[30057,{well:1},{well:1},{docks:1}])
  oldTab(disk,record=>{record.points-=8000;record.owned.shells=1})
  assert.deepEqual([new Career(disk).points,new Career(disk).owned],[30057,{well:1}],'what it sells is paid back too')
  // Neither numbers that make no sense nor a storage that refuses to be written.
  const wild=new Career(drive('{"points":-5,"owned":{"armor":1e99,"blades":"x","impulse":-2,"from2029":3,"__proto__":{"x":1}},"deeds":[1],"records":7}'))
  assert.deepEqual([wild.points,wild.owned,wild.records.floors],[400000,{from2029:3},0])
  const full=drive({points:1,owned:{blades:1}})
  full.broken=true
  const held=new Career(full)
  held.credit(9)
  held.save()
  assert.equal(held.points,6010)
  full.broken=false
  held.save()
  assert.deepEqual([held.points,new Career(full).points],[6010,6010])
  full.text='{"points":12'
  held.refresh()
  assert.equal(held.points,6010,'a damaged record leaves what is known')
})

// --- seven upgrades with three steps ---------------------------------------------------

test('seven upgrades have three steps at 5,000, 20,000 and 60,000, and the third asks for its deed',()=>{
  assert.equal(UPGRADES.length,7)
  for(const u of UPGRADES){
    assert.deepEqual([0,1,2,3].map(step=>priceAt(u,step)),[5000,20000,60000,null],u.id)
    for(const {text} of u.steps)assert.match(text,/^[A-Z].*\.$/)
  }
  const career=new Career(drive({points:200000})),buy=step=>career.buy('impulse',priceAt(UPGRADES[0],step),step)
  assert.deepEqual([buy(0),buy(1),buy(2)],[true,true,false],'points alone are not enough')
  assert.deepEqual([career.deed('impulse'),career.deed('impulse')],[true,false])
  assert.deepEqual([buy(2),buy(3),career.points],[true,false,115000])
  const {blast,pierce,meteor,pellets,slow}=perksOf(id=>career.level(id))
  assert.deepEqual([blast,pierce,meteor,pellets,slow],[1.3,true,1.3,18,6],'tools without an upgrade have their best')
})

test('the free sandbox has everything, pays nothing and never writes to the career',()=>{
  const disk=drive({points:30,owned:{seven:1,flight:1}}),arena={score:new Score('sandbox'),career:new Career(disk)},perks=createUpgrades(arena,null)
  perks.refresh()
  const {blast,sweep,drag,charges,hull,speed,disguise,haven}=perks,{text}=disk
  assert.deepEqual({blast,sweep,drag,charges,hull,speed,disguise,haven},{blast:1.3,sweep:true,drag:2,charges:15,hull:1.8,speed:1.4,disguise:180,haven:true})
  arena.score.add(1e6)
  perks.step(2)
  perks.dispose()
  assert.deepEqual([arena.score.total>1e6,arena.career.points,disk.text===text],[true,30,true])
  // The next run of the same player has what he has bought.
  arena.score=new Score()
  const next=createUpgrades(arena,null)
  next.refresh()
  assert.deepEqual([next.speed,next.sweep],[1.14,false])
})

// --- deeds -----------------------------------------------------------------------------

test('each deed is heard in the city, told once and kept',()=>{
  const told=[],career=new Career(null),craft={wings:'helicopter',hp:50,flight:{down:true}}
  const crane={p:vec(0,0,-50),obj:{kind:'structure',structure:{kind:'crane'}}}
  const arena={time:0,score:new Score(),career,response:{level:0,fixed:-1},boss:{broken:0},physics:{ray:()=>crane},beam:null,
    emit:(kind,p,size,dir,obj)=>told.push(obj.text+'. '+obj.sub+'.')}
  const player={eye:vec(),dir:vec(0,0,-1),craft:null},deeds=createDeeds(arena,player)
  const run=(seconds,work)=>{work?.();for(let i=0;i<seconds*60;i++){arena.time+=1/60;deeds.step(1/60)}}
  const only=(id,work)=>{
    const before=Object.keys(career.deeds)
    work()
    assert.deepEqual(Object.keys(career.deeds).filter(key=>!before.includes(key)),id?[id]:[],id)
  }
  only('impulse',()=>run(1,()=>{arena.score.bestChain=3}))
  only(null,()=>{deeds.event('wellCaught',vec(),2);run(1,()=>{arena.score.counts.crane++})})
  only('well',()=>deeds.event('wellCaught',vec(),3))
  only('charges',()=>deeds.event('cleanCut',vec(),1))
  only('armor',()=>run(1,()=>{arena.boss.broken=1}))
  only('cutter',()=>{
    run(1,()=>{arena.beam=vec(0,0,-50)})
    run(1,()=>{arena.beam=null;arena.score.counts.crane++})
  })
  only(null,()=>{run(1,()=>{player.craft=craft});run(1,()=>{craft.flight.down=false});run(1,()=>{craft.flight.down=true})})
  only('flight',()=>{run(5,()=>{craft.flight.down=false});run(1,()=>{craft.flight.down=true})})
  only(null,()=>{run(1,()=>{arena.response.level=6});deeds.event('disabled');run(1,()=>{arena.response.level=0})})
  only('getaway',()=>{run(1,()=>{arena.response.level=6});run(1,()=>{arena.response.level=2});run(1,()=>{arena.response.level=0})})
  run(3)
  assert.equal(told.length,7)
  assert.equal(told[0],'Deed done: three buildings in one chain. Impulse step 3 is open.')
})

// --- empty buildings -------------------------------------------------------------------

test('a building that everybody has left pays double and brings half the danger, one with people in it the usual',()=>{
  const fall=(seconds,district)=>{
    const b={kind:'tower',x:0,z:0,base:0,rows:Array(14),floorsAtStart:14},score=new Score(),shares=[],told=[]
    const arena={time:500,score,emit:(kind,p,size,dir,obj)=>told.push(obj.text),districts:{at:()=>district},
      crowd:{time:300,occupants:{walls:new Map([[b,{alarm:300-seconds}]])}}}
    watchVacancy(arena)
    score.onIncident=(kind,n,share)=>shares.push(share)
    const chain=score.beginChain()
    score.add(1000,'structure',chain,b)
    b.rows.length=9
    score.destroy(b,5,chain)
    score.add(1000,'collapse',chain,b)
    b.rows.length=4
    score.destroy(b,5,chain)
    return {paid:score.total/BASE,shares,told}
  }
  const time=clearedIn({floorsAtStart:14})
  assert.ok(time>45&&time<65,time+' seconds for a tower')
  assert.deepEqual(fall(time-1),{paid:2000,shares:[1,1,1],told:[]})
  assert.deepEqual(fall(time+1),{paid:4000,shares:[.5,.5,.5],told:['Empty building']})
  assert.equal(fall(-Infinity,{down:true,at:400}).paid,4000,'a fallen district empties too')
  assert.equal(fall(-Infinity,{down:false,at:0}).paid,2000)
  const score=new Score()
  score.evacuate({role:'civilian'},{kind:'tower'})
  assert.equal(score.total,500,'five points for everybody who gets out of a building')
})

test('whoever had time to leave is not missing when the house falls',()=>{
  const missing=seconds=>{
    const score=new Score(),city=shoreCity(['docks'],{houses:[[-640,60]]})
    const arena={time:0,fx:new Effects(),city,score,projectiles:[],wells:[],cars:[],physics:{ray:()=>null},response:{units:[],shots:[]},emit(){}}
    const crowd=arena.crowd=new Crowd(arena),rooms=crowd.occupants,[{b}]=rooms.addresses
    watchVacancy(arena)
    rooms.alarm(b,0)
    crowd.time=seconds
    b.rows.length=0
    rooms.detach(b,seconds)
    return score.displaced
  }
  assert.ok(missing(5)>4)
  assert.equal(missing(60),0)
})
