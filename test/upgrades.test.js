import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Career,careerKey} from '../src/game/career.js'
import {SHARE,UPGRADES,createUpgrades,priceAt,valueAt} from '../src/game/upgrades.js'

// A run without a city: a score that grows, and a career on a storage that counts
// how often it is written.
function run(t,saved={}){
  let now=100000
  t.mock.method(performance,'now',()=>now)
  const disk={text:JSON.stringify(saved),writes:0,getItem:()=>disk.text,setItem(key,text){
    assert.equal(key,careerKey)
    disk.writes++
    disk.text=text
  }}
  const career=new Career(disk),arena={career,score:{total:0}},credits=[]
  const credit=career.credit
  career.credit=n=>{credits.push(n);credit.call(career,n)}
  const perks=arena.perks=createUpgrades(arena,null)
  // Sixty steps a second, as in the game. `earn` is called before each of them.
  const play=(seconds,earn=()=>{})=>{
    for(let i=0;i<Math.round(seconds*60);i++){
      now+=1000/60
      earn(i)
      perks.step(1/60)
    }
  }
  return {arena,career,perks,disk,credits,play,saved:()=>JSON.parse(disk.text)}
}

test('every upgrade has three to five levels, each dearer and further from neutral than the last',()=>{
  assert.ok(UPGRADES.length>=12)
  const perks=createUpgrades({score:{total:0}},null)
  for(const list of [UPGRADES.map(u=>u.id),UPGRADES.map(u=>u.perk),UPGRADES.map(u=>u.name)])assert.equal(new Set(list).size,UPGRADES.length)
  for(const u of UPGRADES){
    const most=u.values.length,neutral=valueAt(u,0),steps=u.values.map(v=>Math.abs(v-neutral))
    assert.ok(most>=3&&most<=5,u.id)
    assert.equal(neutral,perks[u.perk],u.id+' starts where the weapon is without it')
    for(let level=1;level<=most;level++){
      assert.ok(steps[level-1]>(steps[level-2]??0),u.id)
      assert.ok(priceAt(u,level-1)>(priceAt(u,level-2)??0),u.id)
    }
    assert.equal(priceAt(u,most),null)
    assert.equal(valueAt(u,most+9),u.values.at(-1),'a level of a newer version counts as the highest')
    const texts=[neutral,...u.values].map(u.effect)
    assert.equal(new Set(texts).size,most+1,u.id)
    for(const text of texts.slice(1))assert.match(text,/^[A-Z\d].*\.$/)
    for(const text of texts.slice(1))assert.match(text,/\d/,'a sentence with a real number')
  }
})

test('the first upgrade takes about three minutes of play and all of them about ten hours',()=>{
  // What a tower brought in the measured runs: one a minute by somebody who is new
  // here, and one and a half later on, or missions that pay as much.
  const tower=200000*SHARE
  const all=UPGRADES.reduce((sum,u)=>sum+u.values.reduce((s,_,i)=>s+priceAt(u,i),0),0)
  const first=Math.min(...UPGRADES.map(u=>priceAt(u,0)))/tower,hours=all/(1.5*tower)/60
  assert.ok(first>=2.5&&first<=3.5,first+' minutes')
  assert.ok(hours>=9&&hours<=11,hours+' hours')
})

test('points are credited once in a while and saved every half minute, never with each hit',t=>{
  const {arena,career,credits,disk,play,saved}=run(t)
  play(100,()=>{arena.score.total+=50})
  assert.ok(credits.length>=60&&credits.length<=67,credits.length+' payments in 100 seconds')
  assert.equal(disk.writes,3)
  assert.ok(career.points>=2950&&career.points<=3000,career.points+' points for 300,000 of damage')
  assert.ok(career.points-saved().points<=950,'closing the page now loses half a minute at most')
  play(40)
  const {writes}=disk,{length}=credits
  play(90)
  assert.deepEqual([credits.length,disk.writes],[length,writes],'nothing happens while nothing is hit')
})

test('every point is paid once: small hits add up, the end of a run brings the rest, a new run starts at zero',t=>{
  const {arena,career,perks,play,saved}=run(t,{points:5})
  play(4,()=>{arena.score.total+=1})
  assert.equal(career.points,6)
  arena.score.total=99999
  perks.settle()
  perks.settle()
  assert.equal(career.points,5+999)
  arena.score.total+=2500
  perks.dispose()
  assert.equal(saved().points,5+1024,'also when the city is left without a menu')
  perks.settle()
  assert.equal(career.points,1029)
  const next={career,score:{total:0}}
  next.perks=createUpgrades(next,null)
  next.perks.step(2)
  next.score.total=400
  next.perks.settle()
  assert.equal(career.points,1033)
  assert.equal(saved().points,1029,'whoever settles decides when to write')
})

test('perks follow the career at once, and stay neutral without one',t=>{
  const {arena,career,perks}=run(t,{points:1e6,owned:{impulse:2,cutter:9}})
  const other=createUpgrades({score:{total:9e9}},null)
  other.refresh()
  other.step(2)
  other.settle()
  for(const u of UPGRADES)assert.equal(other[u.perk],valueAt(u,0))
  perks.refresh()
  const bolts=UPGRADES.find(u=>u.id==='impulse')
  assert.deepEqual([perks.blast,perks.cutter,perks.pellets],[valueAt(bolts,2),4,9])
  assert.ok(career.buy('shells',5000))
  career.toggle('impulse',false)
  assert.deepEqual([perks.blast,perks.cutter,perks.pellets],[1,4,11])
  career.reset()
  for(const u of UPGRADES)assert.equal(perks[u.perk],valueAt(u,0))
  // After the run nobody listens any more.
  perks.dispose()
  assert.equal(career.watchers.size,0)
  assert.ok(arena.perks===perks)
})
