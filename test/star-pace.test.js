import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Score} from '../src/game/score.js'
import {Response} from '../src/game/response.js'
import {Player} from '../src/game/player.js'
import {Terms} from '../src/game/missions-terms.js'
import {hurt} from '../src/game/response-fire.js'

const dt=1/60
// Seconds that a star lasts at least before star 2, 3, 4, 5 and 6.
const LASTS=[20,25,30,35,40]
const near=(a,b,message)=>assert.ok(Math.abs(a-b)<=dt*1.5,`${message??''} ${a} instead of ${b}`)

// Only the stars, without a city and without anybody who comes. `seen` says whether they see the player.
function hunt({rules,boss}={}){
  const events=[],player=new Player(),score=new Score()
  const arena={score,rules,boss,time:0,emit(kind,p,size){events.push({kind,size,at:arena.time})}}
  const r=arena.response=new Response(arena,player)
  const run={
    arena,player,score,r,seen:true,
    of:kind=>events.filter(e=>e.kind===kind),
    times:()=>run.of('alert').map(e=>e.at),
    fell(n,floors=12){for(let i=0;i<n;i++)score.destroy({kind:'tower'},floors)},
    step(seconds,done=()=>false){
      for(let i=Math.round(seconds/dt);i>0&&!done();i--){
        arena.time+=dt
        r.updateLevel()
      }
      return run
    },
    // Until the star with this number has come.
    until(level,seconds=400){
      run.step(seconds,()=>r.level===level)
      assert.equal(r.level,level,`not at ${level} stars after ${seconds} s`)
      return arena.time
    }
  }
  r.sighted=()=>{
    r.hadObservers=true
    return run.seen
  }
  return run
}

test('whoever tears down half the city at once still gets to know every star',()=>{
  const run=hunt()
  run.fell(11)
  run.step(200)
  const times=run.times()
  assert.equal(times.length,6)
  near(times[0],5,'the first star')
  for(const [i,lasts] of LASTS.entries())near(times[i+1]-times[i],lasts,`star ${i+2} after`)
})

test('the seventh star keeps its own wait',()=>{
  const run=hunt({boss:{ready:true}})
  run.r.report(4500)
  run.until(6)
  const from=run.arena.time
  near(run.until(7)-from,90/(1+(4500/2600-1)*.78))
})

test('less damage than that waits as long as ever',()=>{
  const run=hunt()
  // Two buildings are enough for two stars, and both take their ordinary time.
  run.fell(2)
  const {points}=run.r
  near(run.until(1),15)
  near(run.until(2)-15,30/(1+(points/205-1)*.78))
})

test('hiding for a moment does not hold up the next star',()=>{
  const run=hunt()
  run.fell(11)
  run.until(2)
  const from=run.arena.time
  run.step(3)
  run.player.vanished=true
  run.step(2)
  run.player.vanished=false
  run.step(4)
  assert.ok(!run.r.searching&&run.of('reacquire').length===1,'they have found the player again')
  near(run.until(3)-from,25)
})

test('after a star that has lasted long enough the next comes as soon as they find the player again',()=>{
  const run=hunt()
  run.fell(11)
  run.until(2)
  run.player.vanished=true
  run.step(60)
  run.player.vanished=false
  const back=run.arena.time
  run.step(8,()=>run.of('reacquire').length)
  const found=run.arena.time
  assert.ok(found>back&&run.r.level===2)
  // Just long enough for the three beeps.
  near(run.until(3)-found,3)
  assert.deepEqual(run.of('dispatchWarning').slice(-3).map(e=>e.size),[1,2,3])
  // From then on every star has its time again.
  const from=run.arena.time
  near(run.until(4)-from,30)
})

test('whoever hides behind every corner and goes on shooting still gets the star that is due',()=>{
  const run=hunt()
  run.fell(11)
  run.until(2)
  const from=run.arena.time
  // Nobody sees the player. Only the shots give him away, two bolts and then a way of
  // three seconds in cover.
  run.seen=false
  const shoot=()=>run.r.event('shoot',run.player.eye,1)
  for(let i=0;i<20&&run.r.level<3;i++){
    shoot()
    run.step(.6)
    shoot()
    run.step(5.6)
  }
  assert.equal(run.r.level,3)
  const late=run.times()[2]-from
  assert.ok(late>=25&&late<25+6.2+3.1,'star 3 after '+late)
})

test('a journey by map does not put off the first star, or nothing would ever be at stake',()=>{
  const still=hunt(),moving=hunt()
  for(const run of [still,moving])run.fell(1)
  const due=still.until(1)
  for(let i=0;i<4&&!moving.r.level;i++){
    moving.r.event('arrival',moving.player.eye,3)
    moving.step(6,()=>moving.r.level>0)
  }
  near(moving.arena.time,due)
  // Whoever hides before that and comes back much later is still told in time.
  const late=hunt()
  late.fell(1)
  late.step(2)
  late.player.vanished=true
  late.step(60)
  late.player.vanished=false
  const back=late.arena.time
  assert.ok(Math.abs(late.until(1)-back-3)<dt*3)
  assert.equal(late.of('dispatchWarning').length,3)
  // From then on a journey gives a break, as before.
  moving.fell(6)
  moving.step(19)
  moving.r.event('arrival',moving.player.eye,3)
  const second=moving.until(2)
  assert.ok(second>due+19+5,`the second star came after ${second-due} s`)
})

test('reports wait while nobody knows where the player is, and no star comes meanwhile',()=>{
  const run=hunt()
  run.fell(11)
  run.until(2)
  const {points}=run.r
  run.seen=false
  run.step(18,()=>run.r.searching)
  assert.ok(run.r.searching&&run.r.pending===0)
  run.step(10)
  assert.deepEqual([run.r.level,run.r.points],[2,points])
  run.seen=true
  run.step(1)
  assert.ok(run.r.pending>0)
})

test('the time begins anew for the star to which one has faded',()=>{
  const run=hunt()
  run.fell(11)
  run.until(4)
  run.seen=false
  run.step(60,()=>run.r.level===3)
  const faded=run.arena.time
  run.seen=true
  run.step(1)
  assert.ok(!run.r.searching)
  run.fell(9)
  near(run.until(4)-faded,30)
})

test('three beeps announce every star, in its last three seconds and at no other time',()=>{
  const run=hunt()
  run.fell(11)
  run.until(6)
  const beeps=run.of('dispatchWarning'),stars=run.of('alert')
  assert.equal(beeps.length,18)
  for(const [i,star] of stars.entries()){
    const own=beeps.slice(i*3,i*3+3)
    assert.deepEqual(own.map(e=>e.size),[1,2,3])
    for(const [n,beep] of own.entries())near(star.at-beep.at,3-n,`beep ${n+1} before star ${i+1}`)
  }
})

test('stars that the sandbox or a mission holds never wait',()=>{
  const rules={stars:5},run=hunt({rules})
  run.step(dt)
  assert.equal(run.r.level,5)
  rules.stars=2
  run.step(dt)
  assert.equal(run.r.level,2)
  rules.stars=6
  run.step(dt)
  assert.equal(run.r.level,6)
  rules.stars=-1
  const terms=new Terms(run.arena,run.player,{stars:4})
  run.step(dt)
  assert.equal(run.r.level,4)
  assert.equal(run.of('dispatchWarning').length,0)
  terms.release()
})

test('after the armor broke the first star comes as quickly as at the beginning',()=>{
  const run=hunt()
  run.fell(11)
  run.until(3)
  // As much of a city as it takes to set the player down somewhere else.
  run.arena.physics={ray:()=>null,sync(){},scene:{intersectionWithShape:()=>null}}
  run.r.hp=.01
  hurt(run.r,{power:20,v:{x:0,y:0,z:1}})
  assert.equal(run.r.level,0)
  assert.equal(run.r.label,'','nothing but the truth: nobody is after the player')
  run.step(2)
  assert.equal(run.r.label,'')
  run.step(1.1)
  run.fell(11)
  const from=run.arena.time,first=run.until(1)
  near(first-from,5)
  near(run.until(2)-first,20)
})

test('the seconds until the last star is gone are right from every star on',()=>{
  for(let level=1;level<=6;level++){
    const run=hunt(),{r}=run
    run.fell(11)
    run.until(level)
    assert.equal(r.unseen,Infinity,'they see the player')
    run.seen=false
    run.step(30,()=>r.searching)
    assert.ok(r.unseen<Infinity)
    const end=run.arena.time+r.unseen
    run.step(200,()=>{
      // It only ever counts down, past every star that fades on the way.
      if(r.level)assert.ok(Math.abs(run.arena.time+r.unseen-end)<=dt*level,`${r.unseen} s at ${r.level} stars`)
      return !r.level
    })
    assert.equal(r.level,0)
    assert.ok(Math.abs(run.arena.time-end)<=dt*level,`from ${level} stars: gone at ${run.arena.time} instead of ${end}`)
    assert.equal(r.unseen,Infinity)
  }
})

test('there is no such number while it would not be true',()=>{
  const run=hunt(),{r}=run
  assert.equal(r.unseen,Infinity,'without a star')
  run.fell(11)
  run.until(2)
  // For the first moments out of sight nobody has given up yet. Without this the
  // number would flash up behind every lamp post.
  run.seen=false
  run.step(2)
  assert.ok(!r.searching&&r.unseen===Infinity)
  run.step(1)
  assert.ok(r.searching&&r.unseen<Infinity)
  run.player.vanished=true
  run.step(1)
  assert.equal(r.unseen,Infinity,'stars do not fade while the player is invisible')
  run.player.vanished=false
  run.step(1)
  near(r.unseen,38-1+9,'after the map')
  r.arena.rules={stars:2}
  assert.equal(r.unseen,Infinity,'held stars stay')
})
