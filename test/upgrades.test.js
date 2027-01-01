import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Career,careerKey} from '../src/game/career.js'
import {createUpgrades} from '../src/game/upgrades.js'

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

test('perks follow the career at once, and nobody listens after the run',t=>{
  const {career,perks}=run(t,{points:1e6,owned:{seven:1,impulse:2,cutter:9}})
  perks.refresh()
  assert.deepEqual([perks.blast,perks.cutter,perks.sweep,perks.armor],[1.3,3,true,1])
  assert.ok(career.buy('armor',5000))
  assert.equal(perks.armor,1.7)
  career.reset()
  assert.deepEqual([perks.blast,perks.cutter,perks.sweep,perks.armor],[1,1,false,1])
  perks.dispose()
  assert.equal(career.watchers.size,0)
})
