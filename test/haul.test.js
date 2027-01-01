import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Arena} from '../src/game/arena.js'
import {Career} from '../src/game/career.js'
import {createHaul} from '../src/game/haul.js'
import {SHARE} from '../src/game/pay.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {closeSystems,createSystems} from '../src/game/systems.js'
import {createUpgrades} from '../src/game/upgrades.js'

// A run without a city: a score, the stars, and a career on a storage.
function run({mode='free',saved={}}={}){
  const disk={text:JSON.stringify(saved),getItem:()=>disk.text,setItem(key,text){disk.text=text}}
  const career=new Career(disk),news=[]
  const arena={career,time:0,score:{mode,total:0,counts:{tower:0}},response:{level:0,fixed:-1},
    emit(kind,p,size,dir,obj){
      if(kind==='notice')news.push(obj)
      for(const a of arena.systems)a.event?.(kind,p,size,dir,obj)
    }}
  const player={eye:new Vector3()}
  arena.perks=createUpgrades(arena,player)
  const haul=arena.haul=createHaul(arena,player)
  arena.systems=[arena.perks,haul]
  arena.perks.refresh()
  const earn=points=>{arena.score.total+=points/SHARE}
  const stars=level=>{arena.response.level=level;haul.step()}
  // As the pursuit does it: the stars are gone before anybody hears of it.
  const defeat=()=>{arena.response.level=0;arena.emit('disabled',player.eye.clone(),1)}
  const close=()=>{const before=arena.systems;closeSystems(arena);return before}
  return {arena,player,career,haul,news,earn,stars,defeat,close,saved:()=>JSON.parse(disk.text)}
}

test('without a star every point is safe at once',()=>{
  const {arena,haul,earn,stars}=run()
  earn(400)
  stars(0)
  assert.deepEqual([haul.hunted,haul.worth,haul.safe],[false,0,400])
  arena.perks.settle()
  assert.equal(arena.career.points,400)
})

test('with a star it is the haul, and the highest star of the hunt sets the factor for all of it',()=>{
  const {haul,earn,stars}=run(),factors=[]
  earn(200)
  stars(0)
  for(let level=1;level<=7;level++){
    earn(100)
    stars(level)
    factors.push(haul.factor)
    assert.equal(haul.points,level*100)
    assert.equal(haul.worth,Math.floor(level*100*haul.factor))
  }
  assert.deepEqual(factors,[1,1.25,1.5,1.75,2,2.25,2.5])
  assert.equal(haul.safe,200,'what was safe before stays as it is')
  stars(3)
  assert.equal(haul.factor,2.5,'a star that fades takes nothing away')
  assert.ok(haul.hunted)
})

test('the haul is safe when the last star is gone, and only then it reaches the career',()=>{
  const {arena,career,haul,news,earn,stars}=run()
  stars(1)
  earn(1000)
  stars(4)
  arena.perks.settle()
  assert.equal(career.points,0,'not safe yet')
  for(const level of [3,2,1])stars(level)
  arena.perks.settle()
  assert.equal(career.points,0)
  arena.time=70
  stars(0)
  assert.deepEqual([haul.hunted,haul.points,haul.worth,haul.factor,haul.safe],[false,0,0,1,1750])
  assert.deepEqual(haul.last,{kind:'safe',points:1750,at:70})
  arena.perks.settle()
  assert.equal(career.points,1750)
  assert.deepEqual(news,[{text:'Haul safe',sub:'1,750 points at ×1.75',tone:'good'}])
  // The next hunt begins at the bottom again.
  earn(10)
  stars(1)
  assert.deepEqual([haul.worth,haul.factor,news.length],[10,1,1])
})

test('a hunt that brought nothing ends without a word',()=>{
  const {haul,news,stars}=run()
  stars(1)
  stars(0)
  assert.deepEqual([news.length,haul.last,haul.safe],[0,null,0])
})

test('half of the haul is lost when the armor breaks, and nothing that was safe',()=>{
  const {arena,haul,news,earn,stars,defeat}=run()
  earn(300)
  stars(0)
  earn(1000)
  stars(5)
  // Something falls in the very step in which the last bullet hits.
  earn(200)
  defeat()
  assert.equal(haul.safe,300+1200)
  assert.deepEqual(news,[{text:'You were stopped',sub:'Half the haul is lost: 1,200 points',tone:'bad'}])
  assert.deepEqual([haul.hunted,haul.worth,haul.last.kind,haul.last.points],[false,0,'half',1200])
  haul.step()
  assert.equal(haul.safe,1500,'nobody is paid twice for it')
  arena.perks.settle()
  assert.equal(arena.career.points,1500)
  stars(1)
  defeat()
  assert.deepEqual(news[1],{text:'You were stopped',sub:'You are back with full armor',tone:'bad'})
})

test('leaving is no way out: half of the haul is lost, once',()=>{
  const {arena,career,haul,news,earn,stars,saved}=run()
  stars(2)
  earn(1000)
  stars(2)
  haul.leave()
  haul.leave()
  arena.perks.settle()
  assert.deepEqual([career.points,haul.worth,news.length],[625,0,0],'without a banner that nobody would see')
  // The page was only put aside and comes back: the hunt goes on.
  earn(100)
  haul.step()
  assert.deepEqual([haul.worth,haul.factor],[125,1.25])
  career.save()
  assert.equal(saved().points,625)
})

test('closing the city pays half of the haul and never all of it',()=>{
  const {career,earn,stars,close,saved}=run()
  stars(6)
  earn(4000)
  stars(6)
  close()
  assert.equal(career.points,4500)
  assert.equal(saved().points,4500)
})

test('whoever turns to something else while hunted loses half and is told so',()=>{
  const {haul,news,earn,stars}=run()
  stars(1)
  earn(500)
  stars(1)
  haul.giveUp('A mission ends the hunt')
  assert.deepEqual(news,[{text:'A mission ends the hunt',sub:'Half the haul is lost: 250 points',tone:'warn'}])
  haul.giveUp('A mission ends the hunt')
  assert.equal(news.length,1,'there is nothing left to lose')
})

test('stars that the sandbox or a mission holds are no hunt',()=>{
  const {arena,haul,news,earn,stars,defeat}=run()
  arena.response.fixed=6
  earn(700)
  stars(6)
  assert.deepEqual([haul.hunted,haul.worth,haul.safe],[false,0,700])
  defeat()
  assert.deepEqual([haul.safe,news[0].text,news[0].sub],[700,'You were stopped','You are back with full armor'])
  // The switch is turned in the middle of a hunt.
  arena.response.fixed=-1
  stars(3)
  earn(1000)
  stars(3)
  arena.response.fixed=0
  stars(0)
  assert.equal(haul.safe,700+750)
  assert.deepEqual(news[1],{text:'The hunt is called off',sub:'Half the haul is lost: 750 points',tone:'warn'})
})

// A hunt with four stars and 1,750 points in an arena with all its systems and no city.
async function hunt(){
  await Physics.ready()
  const player=new Player(),arena=new Arena('free',()=>{},false)
  arena.response={level:4,fixed:-1,fix(level){this.level=level}}
  createSystems(arena,player)
  arena.haul.step()
  arena.score.total=1000/SHARE
  arena.haul.step()
  assert.equal(arena.haul.worth,1750)
  return arena
}
test('the star switch of the sandbox is no way out, not even while the game stands still',async()=>{
  for(const turn of [rules=>rules.set('stars',-1),rules=>rules.reset()]){
    const arena=await hunt()
    arena.rules.set('stars',3)
    turn(arena.rules)
    arena.haul.step()
    assert.equal(arena.response.level,0)
    assert.deepEqual([arena.haul.safe,arena.haul.last.kind],[875,'half'])
    closeSystems(arena)
  }
})

test('a mission that finds no place for the player leaves the hunt as it is',async()=>{
  const arena=await hunt(),{scene}=arena.physics
  const mission={id:'trial',find:()=>({}),scene:()=>({x:0,z:0,mode:'street'}),goals:()=>[],time:60}
  // Something solid is everywhere.
  scene.intersectionWithShape=()=>({})
  assert.equal(arena.missions.begin(mission),false)
  delete scene.intersectionWithShape
  assert.deepEqual([arena.response.level,arena.haul.worth],[4,1750])
  assert.ok(arena.missions.begin({...mission,scene:undefined}))
  assert.deepEqual([arena.response.level,arena.haul.safe],[0,875])
  closeSystems(arena)
})

test('a mission tells a defeat itself',()=>{
  const {arena,news,defeat,stars}=run()
  arena.missions={run:{}}
  stars(1)
  defeat()
  assert.equal(news.length,0)
})

test('the free sandbox pays nothing and knows no haul',()=>{
  const {arena,haul,news,earn,stars,defeat}=run({mode:'sandbox'})
  stars(4)
  earn(900)
  stars(4)
  assert.deepEqual([haul.hunted,haul.worth,haul.safe,haul.add(500)],[false,0,0,0])
  defeat()
  arena.perks.settle()
  assert.deepEqual([arena.career.points,news[0].sub],[0,'You are back with full armor'])
  haul.leave()
  assert.equal(arena.career.last,undefined,'the title page tells of ordinary runs only')
})

test('fractions of points add up over many hits',()=>{
  const {arena,haul,stars}=run()
  for(let i=0;i<1000;i++){
    arena.score.total+=30
    stars(i%2?1:2)
  }
  assert.equal(haul.points,300)
  assert.equal(haul.worth,375)
})

test('the number on the screen, the banner and the career agree to the point',()=>{
  const {arena,haul,news,earn,stars,defeat}=run()
  earn(.6)
  stars(0)
  earn(10.6)
  stars(1)
  assert.equal(haul.worth,10)
  stars(0)
  assert.deepEqual([haul.safe,news[0].sub],[10,'10 points at ×1.00'])
  earn(5)
  stars(1)
  defeat()
  assert.deepEqual([haul.safe,news[1].sub],[12,'Half the haul is lost: 3 points'])
  arena.perks.settle()
  assert.equal(arena.career.points,12)
})

test('the title page is told how the last run went',()=>{
  const first=run()
  first.haul.leave()
  assert.equal(first.career.last,undefined,'nothing has happened in it')
  const {arena,career,earn,stars,close,saved}=run({saved:{points:40}})
  earn(100)
  stars(0)
  earn(1000)
  stars(3)
  stars(0)
  arena.score.counts.tower=9
  close()
  assert.deepEqual(career.last,{points:1600,stars:3,buildings:9})
  assert.deepEqual(saved().last,{points:1600,stars:3,buildings:9})
  const again=new Career({getItem:()=>JSON.stringify(saved()),setItem(){}})
  assert.deepEqual(again.last,{points:1600,stars:3,buildings:9})
  const odd=new Career({getItem:()=>'{"last":{"points":"x","stars":99,"buildings":-4}}',setItem(){}})
  assert.equal(odd.last,undefined)
})

test('a real city closes in the right order: half of the haul, not all of it and not nothing',async()=>{
  await Physics.ready()
  const career=new Career({getItem:()=>null,setItem(){}}),player=new Player(),arena=new Arena('free',()=>{},false)
  arena.response={level:2,fixed:-1}
  createSystems(arena,player)
  arena.career=career
  arena.perks.refresh()
  arena.score.total=1000/SHARE
  for(const name of ['perks','haul'])arena[name].step(2)
  assert.equal(career.points,0)
  closeSystems(arena)
  assert.equal(career.points,625)
  assert.equal(career.last.stars,2)
})
