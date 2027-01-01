import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {vec} from '../src/game/common.js'
import {course} from '../src/game/corridor.js'
import {difficultyOf,payOf} from '../src/game/difficulty.js'
import {createHaul} from '../src/game/haul.js'
import {SHARE} from '../src/game/pay.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {hurt} from '../src/game/response-fire.js'
import {Score} from '../src/game/score.js'
import {blockAt,blockShut,lookAtStreets} from '../src/game/street-graph.js'
import {sightRange} from '../src/game/visibility.js'

const dt=1/60
// Only the stars, without a city and without anybody who comes. `seen` says whether they see
// the player.
function hunt(more={}){
  const events=[],player=new Player(),score=new Score()
  const arena={score,time:0,emit(kind,p,size,dir,obj){events.push({kind,size,obj,at:arena.time})},...more}
  const r=arena.response=new Response(arena,player)
  const run={arena,player,score,r,seen:true,of:kind=>events.filter(e=>e.kind===kind),
    step(seconds,done=()=>false){
      for(let i=Math.round(seconds/dt);i>0&&!done();i--){arena.time+=dt;r.updateLevel()}
      return arena.time
    },
    until(level){
      run.step(400,()=>r.level===level)
      assert.equal(r.level,level)
      return arena.time
    }
  }
  r.sighted=()=>{r.hadObservers=true;return run.seen}
  return run
}
const near=(a,b,why='')=>assert.ok(Math.abs(a-b)<.06,`${why} ${a} instead of ${b}`)

test('out of sight they lose the player after 19 to 64 seconds, and in half the time where a district has fallen',()=>{
  const check=(seconds,more)=>{
    for(const [i,expected] of seconds.entries()){
      const run=hunt(more)
      run.r.fix(i+1)
      run.step(1)
      run.seen=false
      const took=-run.arena.time+run.until(0)
      assert.ok(Math.abs(took-expected)<1,`${i+1} stars: ${took} s instead of ${expected} s`)
    }
  }
  check([19,28,37,46,55,64])
  check([10,14,19,23,28,32],{districts:{hides:()=>true},power:{lit:()=>false}})
  check([16,23,30,37,44,52],{districts:{hides:()=>false},perks:{escape:.8}})
})

test('the first car comes 20 seconds later while nobody has seen who it was',()=>{
  const people=[],crowd={armed:[],blocks:new Map(),nearby(p,radius,visit){for(const a of people)visit(a)}}
  const start=()=>{
    people.length=0
    const run=hunt({crowd})
    run.r.event('shoot',run.player.eye,1)
    return run
  }
  const alone=start()
  alone.step(1)
  assert.equal(alone.r.label,'Nobody saw you yet')
  near(alone.until(1),35)
  // Somebody comes around the corner. From then on it is as ever.
  const met=start()
  met.step(6)
  people.push({p:met.player.eye.clone().setY(0).add(vec(200,0,0))})
  met.step(3)
  assert.ok(!met.r.witness.seen,'200 m are too far to know anybody')
  people[0].p.x-=170
  met.step(2)
  assert.equal(met.r.label,'Report pending')
  near(met.until(1),15)
  const late=start()
  late.step(25)
  people.push({p:late.player.eye.clone().setY(0).add(vec(20,0,0))})
  const star=late.until(1)
  assert.ok(star>28&&star<30,'not before the three beeps: '+star)
  assert.deepEqual(late.of('dispatchWarning').map(e=>e.size),[1,2,3])
})

test('without bridges the island gets one police car, without the dam nobody drives past a fire, and helicopters have other work',()=>{
  const bridges=[0,1,2,3].map(k=>({k,roadOpen:k>0})),run=hunt({bridges,reservoir:{broken:false}}),{arena,r,r:{lines}}=run
  r.level=2
  assert.ok(!lines.dead('roads')&&!lines.dead('water')&&lines.left('patrol',4)===4&&r.label==='Police backup')
  for(const b of bridges)b.roadOpen=false
  arena.reservoir.broken=true
  assert.ok(lines.dead('roads')&&lines.dead('water')&&!lines.dead('command'))
  for(const id of ['command','fuel','power','water','roads'])assert.ok(lines.loss(id).length>20&&lines.loss(id).length<=48,id)
  assert.deepEqual([1,2,4].map(n=>lines.left('patrol',n)),[1,1,1])
  assert.equal(r.label,'Few police cars: bridges are down')
  r.lastKnown.set(600,2,0)
  assert.equal(lines.left('patrol',4),4,'on the other shores the roads still lead somewhere')
  arena.cableway={bound:1}
  r.level=3
  assert.deepEqual([lines.left('helicopter',1),lines.left('helicopter',3),r.label],[0,2,'No helicopters: out on a rescue'])
  arena.cableway.bound=0
  assert.equal(lines.left('helicopter',1),1)
  // A house in the block between the first two streets of each kind.
  const shut=(kind,count)=>{
    arena.blaze={fires:[{b:{x:84,z:84},count}]}
    lookAtStreets(arena,[],{kind,s:vec(2,2,5)})
    return [blockAt(0,1,84),blockAt(0,2,84),blockAt(1,1,84),blockAt(1,2,84),blockAt(0,3,84)].map(id=>Number(blockShut(id)))
  }
  assert.deepEqual(shut('patrol',20),[1,1,1,1,0])
  assert.deepEqual(shut('engine',20),[0,0,0,0,0])
  assert.deepEqual(shut('patrol',3),[0,0,0,0,0])
})

test('without the dam no way leads past a burning house, and the first police car still comes',async t=>{
  await Physics.ready()
  const arena=new Arena('free',()=>{},false,{areas:[]}),player=new Player(),r=arena.response=new Response(arena,player)
  t.after(()=>arena.dispose())
  arena.step(dt,{origin:player.eye,dir:vec(0,0,-1)})
  // How many burning houses it drives past in a street beside them, or null if nobody comes.
  const come=(kind,p)=>{
    const u=r.deploy(kind,p),found=new Set()
    if(!u)return null
    for(let d=0;d<u.route.length;d++){
      const {x,z,fx,fz}=course(u.route,d)
      for(const {b} of arena.blaze.fires){
        const dx=Math.abs(x-b.x),dz=Math.abs(z-b.z)
        if(Math.abs(fx)>.9&&dx<1&&dz<42||Math.abs(fz)>.9&&dz<1&&dx<42)found.add(b)
      }
    }
    arena.remove(u)
    r.units.splice(r.units.indexOf(u),1)
    return found.size
  }
  let before=0
  for(const [x,z] of [[56,84],[3,96],[84,56],[-84,140],[56,-56],[-112,-84]]){
    const p=vec(x,1.7,z),fires=arena.city.towers.filter(b=>Math.hypot(b.x-x,b.z-z)<60).map(b=>({b,count:20}))
    arena.blaze={fires}
    arena.reservoir={broken:false}
    before+=come('apc',p)
    arena.reservoir.broken=true
    assert.ok(!come('apc',p),`an armored car drives past a fire to ${x},${z}`)
    assert.notEqual(come('patrol',p),null,`no police car comes to ${x},${z}`)
  }
  assert.ok(before>3,'with water in the pipes they do drive past')
})

test('the seventh star comes with the last act and not for points, and stays until Goliath has fallen',()=>{
  const run=hunt({boss:{ready:true}}),{arena,r}=run
  r.fix(6)
  r.report(4500)
  run.step(200)
  assert.equal(r.level,6)
  arena.ending={state:'act',goliath:false}
  run.step(dt)
  assert.deepEqual([r.level,r.reason],[7,'Nine districts are down'])
  run.seen=false
  run.step(120)
  assert.deepEqual([r.level,r.searching,r.unseen],[7,true,Infinity])
  // Even a defeat takes it away for a moment only.
  arena.physics={ray:()=>null,sync(){},scene:{intersectionWithShape:()=>null}}
  r.hp=.01
  hurt(r,{power:20,v:{x:0,y:0,z:1}})
  assert.equal(r.level,0)
  run.step(3.1)
  assert.equal(r.level,7)
  arena.ending.goliath=true
  r.stoodDown(4)
  run.step(1)
  assert.equal(r.level,4)
  assert.ok(run.until(0))
})

test('a meteor calls the next star, and an empty building brings half as much',()=>{
  const run=hunt(),{r,score,player}=run
  score.onIncident('tower',1,.5)
  assert.equal(r.points,62.5)
  score.onIncident('tower',1)
  score.onIncident('tower',1)
  const second=run.until(2)
  r.event('meteor',player.eye,14)
  r.event('meteor',player.eye,14)
  near(run.until(3)-second,25,'as soon as the second has lasted its time')
  assert.equal(r.reason,'Meteor strike')
  const from=run.step(60)
  assert.equal(r.level,3,'one rock, one star')
  r.event('meteor',player.eye,14)
  near(run.until(4)-from,3)
  assert.deepEqual(run.of('dispatchWarning').slice(-3).map(e=>e.size),[1,2,3])
})

test('every later city of a tour sends one unit more with each star, two at most, and pays a quarter more',()=>{
  for(const id of ['easy','medium','hard']){
    const first=difficultyOf(id),totals=tour=>difficultyOf(id,tour).waves.map((w,i)=>w.total-first.waves[i].total)
    assert.deepEqual(totals(2),[0,1,1,1,1,1,1,1])
    assert.deepEqual(totals(3),[0,2,2,2,2,2,2,2])
    assert.ok(difficultyOf(id,9)===difficultyOf(id,3)&&difficultyOf(id,1)===first)
    const later=difficultyOf(id,3)
    for(const kind of ['patrol','tank','fighter'])assert.ok(later.waves.every(w=>(w.counts[kind]??0)<=later[kind]),kind)
  }
  assert.deepEqual([payOf('easy'),payOf('medium'),payOf('hard'),payOf('easy',3),payOf('hard',5)],[1,1.5,2,1.5,4])
})

test('bought, a stolen vehicle hides whoever got in unseen, until he fires or rams something',()=>{
  const run=hunt({perks:{disguise:180}}),{arena,r,player}=run,range=()=>sightRange(arena,player.eye,76)
  r.fix(3)
  run.step(1)
  r.event('board',player.eye,1)
  assert.equal(range(),76,'they saw him get in')
  run.seen=false
  run.step(1)
  r.event('board',player.eye,1)
  assert.deepEqual([range(),run.of('notice').map(e=>e.obj.text)],[0,['In disguise']])
  run.step(4)
  assert.equal(r.label,'In disguise')
  r.event('crumple',player.eye.clone().add(vec(60,0,0)),5)
  assert.equal(range(),0,'somebody else has crashed')
  r.event('crumple',player.eye.clone().add(vec(3,0,0)),5)
  assert.equal(range(),76)
  for(const end of [()=>r.event('shoot',player.eye,1),()=>r.event('alight',player.eye,1),()=>{arena.time+=181}]){
    run.step(5)
    r.event('board',player.eye,1)
    assert.equal(range(),0)
    end()
    assert.equal(range(),76)
  }
  arena.perks.disguise=0
  r.event('board',player.eye,1)
  assert.equal(range(),76)
})

test('the haul pays by difficulty and tour, takes rewards, and is safe in a fallen district and at the end',()=>{
  const news=[],arena={time:0,difficulty:'hard',tour:3,score:{total:0,counts:{}},response:{level:3,fixed:-1},
    perks:{haven:true},districts:{hides:p=>p.x>0},emit:(kind,p,size,dir,obj)=>news.push(obj)}
  const player={eye:vec(-9,2,0)},haul=createHaul(arena,player)
  const earn=points=>{arena.score.total+=points/SHARE;arena.time++;haul.step()}
  earn(100)
  assert.equal(haul.points,300)
  assert.equal(haul.add(50),150)
  assert.deepEqual([haul.points,haul.worth,haul.safe],[450,675,0])
  player.eye.x=9
  earn(0)
  assert.deepEqual([haul.safe,haul.worth,haul.hunted,haul.factor],[675,0,true,1.5])
  assert.deepEqual(news.map(a=>a.sub),['675 points at ×1.50, and they are still after you'])
  // Inside, the hunt goes on as everywhere. Only reaching it counts.
  earn(100)
  assert.deepEqual([haul.safe,haul.worth],[675,450])
  assert.equal(haul.finish(2),2*(675+450))
  haul.event('disabled')
  earn(100)
  assert.deepEqual([haul.safe,haul.worth,haul.add(10),haul.most],[2250,0,0,675])
})
