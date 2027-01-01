import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DESTRUCTION,FATALITIES,Score,blame} from '../src/game/score.js'
import {Response} from '../src/game/response.js'
import {Player} from '../src/game/player.js'
import {inWords} from '../src/game/star-reasons.js'

const LINE=26             // letters that fit under the stars
// Goliath goes home with three of the stars when it falls, see stoodDown().
const KINDS=[...Object.keys(DESTRUCTION).filter(kind=>kind!=='boss'),...Object.keys(FATALITIES)]

// Only the stars. Nobody comes, and nobody loses sight of the player.
function hunt(rules){
  const told=[],player=new Player(),score=new Score()
  const arena={score,rules,time:0,emit(kind,p,size){if(kind==='alert')told.push([size,arena.response.reason,arena.response.reasonAt])}}
  const r=arena.response=new Response(arena,player)
  r.sighted=()=>true
  const run={
    arena,player,score,r,told,
    destroy(kind,n=1,floors=0){for(let i=0;i<n;i++)score.destroy({kind},floors)},
    // Police, soldiers and crews go by the name of their vehicle.
    kill(role,n=1){for(let i=0;i<n;i++)score.casualty({role})},
    pass(seconds){
      for(let i=Math.round(seconds*10);i>0;i--){
        arena.time+=.1
        r.updateLevel()
      }
    },
    // The reason of the next star.
    next(){
      const level=r.level+1
      for(let i=0;i<1000&&r.level<level;i++)run.pass(.1)
      assert.equal(r.level,level,'no star came')
      return r.reason
    }
  }
  return run
}

test('everything that brings stars has words, for one and for many, that fit under them',()=>{
  for(const kind of KINDS){
    for(let n=1;n<=40;n++){
      const text=inWords(kind,n)
      assert.ok(text.length<=LINE+2&&(n>3||text.length<=LINE),`${text} has ${text.length} letters`)
      assert.ok(/^([A-Z]|\d\d )/.test(text)&&!/undefined/.test(text),text)
      assert.equal(/\d/.test(text.replace(/F-16/,'')),n>12,text)
    }
    const run=hunt()
    run.r.report(0)
    run.score.onIncident(kind,1)
    assert.equal(run.next(),inWords(kind,1))
  }
})

test('one is told without a number, up to twelve in words, more in digits',()=>{
  assert.equal(inWords('tower',1),'Building down')
  assert.equal(inWords('tower',2),'Two buildings down')
  assert.equal(inWords('traffic',3),'Three cars wrecked')
  assert.equal(inWords('bridge',12),'Twelve bridges down')
  assert.equal(inWords('floors',13),'13 floors collapsed')
  assert.equal(inWords('patrol',1),'Police car destroyed')
  assert.equal(inWords('helicopter',1),'Helicopter shot down')
  assert.equal(inWords('officer',1),'Officer killed')
  assert.equal(inWords('petrol',1),'Petrol station blown up')
})

test('a star names what weighed the most since the star before',()=>{
  const run=hunt()
  run.destroy('tower',2,12)
  run.destroy('traffic',5)
  assert.equal(run.next(),'Two buildings down')
  run.destroy('bridge')
  run.destroy('patrol',2)
  assert.equal(run.next(),'Bridge down')
  run.destroy('patrol',4)
  run.destroy('helicopter')
  assert.equal(run.next(),'Four police cars wrecked')
})

test('the number counts as much as the kind',()=>{
  const run=hunt()
  run.destroy('tanker')
  run.destroy('traffic',4)
  assert.equal(run.next(),'Four cars wrecked')
})

test('the floors belong to their building and are only named alone',()=>{
  const run=hunt(),tower={kind:'tower'}
  // The 60 floors alone weigh more than the building, and the bridge does too.
  run.score.destroy(tower,60)
  run.destroy('bridge')
  assert.equal(run.next(),'Building down')
  run.score.destroy(tower,9)
  assert.equal(run.next(),'Nine floors collapsed')
})

test('nobody blames the player for people as long as anything else came down',()=>{
  const run=hunt()
  run.kill('civilian',30)
  run.destroy('traffic')
  assert.equal(run.next(),'Car wrecked')
  const other=hunt()
  other.kill('civilian',30)
  other.kill('patrol')
  assert.equal(other.next(),'Officer killed')
})

test('whoever dies in the rubble after the star belongs to the building',()=>{
  const run=hunt()
  run.destroy('tower',1,12)
  assert.equal(run.next(),'Building down')
  run.kill('civilian',9)
  assert.ok(run.r.pending>0)
  assert.equal(run.next(),'Building down')
})

test('without anything else the civilians are the reason',()=>{
  const run=hunt()
  run.r.event('auto',run.player.eye,1)
  run.kill('civilian')
  assert.equal(run.next(),'Civilian killed')
  run.kill('civilian',25)
  assert.equal(run.next(),'25 civilians killed')
})

test('what brought several stars at once is the reason of each, until there is something new',()=>{
  const run=hunt()
  run.destroy('tower',7,12)
  for(let i=0;i<3;i++)assert.equal(run.next(),'Seven buildings down')
  run.r.event('shoot',run.player.eye,1)
  assert.equal(run.next(),'Seven buildings down')
  run.destroy('tank')
  assert.equal(run.next(),'Tank destroyed')
})

test('shots and small damage are a reason while there is no better one',()=>{
  for(const [kind,text] of [['shoot','Shots fired'],['auto','Shots fired'],['shotgun','Shots fired'],['melee','Damage reported'],['throw','Damage reported'],['meteor','Damage reported']]){
    const run=hunt()
    run.r.event('hit',run.player.eye,900)
    run.r.event(kind,run.player.eye,1)
    assert.equal(run.next(),text,kind)
  }
  const run=hunt()
  run.r.event('hit',run.player.eye,900)
  assert.equal(run.next(),'Damage reported')
})

test('the reason is there when the star is announced, with its time',()=>{
  const run=hunt()
  run.destroy('tower',3,12)
  run.next()
  run.destroy('landing')
  run.next()
  assert.deepEqual(run.told.map(([star,text])=>[star,text]),[[1,'Three buildings down'],[2,'Landing craft sunk']])
  assert.ok(run.told[1][2]===run.arena.time&&run.r.reasonAt===run.arena.time)
  assert.ok(run.told[0][2]<run.told[1][2])
})

test('without a star there is no reason, and a faded star takes its own along',()=>{
  const run=hunt(),{r}=run
  run.destroy('tower',2,12)
  assert.equal(r.reason,'')
  assert.equal(r.reasonAt,-Infinity)
  run.next()
  run.next()
  r.sighted=()=>false
  for(let i=0;i<600&&r.level>1;i++)run.pass(.1)
  assert.equal(r.level,1)
  assert.equal(r.reason,'')
  for(let i=0;i<600&&r.level;i++)run.pass(.1)
  assert.equal(r.level,0)
  // The next hunt knows nothing of the last one.
  run.destroy('boat')
  assert.equal(run.next(),'Boat sunk')
  r.level=0
  assert.equal(r.reason,'')
})

test('what nobody reported and what the city did itself is no reason',()=>{
  const run=hunt(),{r,player,arena}=run
  run.destroy('traffic')
  player.vanished=true
  run.destroy('bridge')
  player.vanished=false
  blame(arena,true,()=>run.destroy('reactor'))
  assert.equal(run.next(),'Car wrecked')
  assert.equal(r.points,14)
})

test('nothing has caused the stars that the sandbox or a mission holds',()=>{
  const rules={stars:-1},run=hunt(rules),{r}=run
  run.destroy('tower',1,12)
  run.next()
  rules.stars=4
  run.pass(.1)
  assert.equal(r.level,4)
  assert.equal(r.reason,'')
  run.destroy('bridge',3)
  run.pass(.1)
  assert.equal(r.reason,'')
  // The stars stay when the switch is let go. What comes then has a reason again.
  rules.stars=-1
  run.pass(.1)
  assert.equal(r.reason,'')
  run.destroy('fighter',4)
  assert.equal(run.next(),'Four F-16s shot down')
})

test('a reason goes as well when the sandbox holds just as many stars as there are',()=>{
  const rules={stars:-1},run=hunt(rules),{r}=run
  run.destroy('tower',1,12)
  assert.equal(run.next(),'Building down')
  rules.stars=1
  run.pass(.1)
  assert.equal(r.level,1)
  assert.equal(r.reason,'')
  assert.equal(r.reasonAt,-Infinity)
})

test('a reactor that blows up brings all stars at once, and they know why',()=>{
  // Whoever did it is in plain sight, or has fled from it and they search for him.
  for(const seen of [true,false]){
    const run=hunt(),{r}=run
    run.destroy('tower',1,12)
    run.next()
    r.sighted=()=>seen
    r.hadObservers=true
    run.pass(4)
    assert.equal(r.searching,!seen)
    // As in blow() and stars() of reactor.js.
    run.destroy('reactor')
    r.fix(6)
    r.report(4500)
    assert.deepEqual(run.told.at(-1),[6,'Reactor blown up',run.arena.time])
  }
})

test('the words change nothing about the weight of a report',()=>{
  const run=hunt()
  run.score.destroy({kind:'tower'},10)
  run.destroy('traffic',2)
  run.kill('civilian',3)
  run.kill('ambulance')
  run.r.event('hit',run.player.eye,600)
  run.r.event('shoot',run.player.eye,1)
  assert.equal(run.r.points,125+30+2*14+3*9+13+1)
})
