import {test,before} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {createFirstTarget} from '../src/game/first-target.js'

before(()=>Physics.ready())
const LENS=Math.tan(36*Math.PI/180)       // half the height of the picture, one metre ahead

// The real city without people and police. Nothing but the first target runs in it.
function open(t){
  const player=new Player(),arena=new Arena('free',()=>{},false)
  t.after(()=>arena.dispose())
  const target=createFirstTarget(arena,player)
  arena.systems=[target]
  return {arena,player,target,marks:()=>marksOf(target)}
}
// A tower of six bays by five and nothing else: enough for all the ways in which it ends.
function plain(more={}){
  const bays=()=>Array.from({length:30},(_,k)=>({alive:true,p:{x:0,y:22,z:k%5}}))
  const tower={x:84,z:28,w:31.2,d:26,rows:Array.from({length:25},()=>({scar:0,tiles:bays()}))}
  const arena={time:1,revision:0,score:{mode:'free',counts:{tower:0}},city:{towers:[tower]},...more}
  const player={eye:{x:3,y:66,z:96}},target=createFirstTarget(arena,player)
  return {arena,player,target,tower}
}
function marksOf(target){
  const list=[]
  target.marks((p,text,tone)=>list.push({p:p.clone(),text,tone}))
  return list
}
const gone=({target})=>!target.active&&!marksOf(target).length

test('the first picture shows one mark on a wall that a bolt reaches',t=>{
  const {arena,player,target,marks}=open(t),[mark,...rest]=marks()
  assert.ok(target.active&&mark&&!rest.length)
  assert.ok(mark.text&&mark.tone==='warn'&&target.line.length<=70)
  const to=mark.p.clone().sub(player.eye),far=to.length(),hit=arena.physics.ray(player.eye,to.clone().normalize(),far+3,null,true)
  assert.ok(hit.obj===target.tower&&Math.abs(hit.dist-far)<1.5)
  // Inside of the picture, away from the crosshair and from the panels at its edges.
  const local=to.applyQuaternion(player.q.clone().invert()),x=-local.x/local.z/LENS,y=-local.y/local.z/LENS
  assert.ok(Math.abs(x)<1&&Math.abs(y)<.6&&Math.hypot(x,y)>.15,[x,y].join())
})

test('two bolts at the mark bring the tower down, and it takes the next one along',t=>{
  const {arena,player,target,marks}=open(t),{tower}=target
  const next=arena.city.towers.find(b=>b.x===28&&b.z===28),floors=next.rows.length,first=target.line
  const run=(seconds,until=()=>false)=>{
    for(let i=0;i<seconds/stepSize&&!until();i++)arena.step(stepSize,{origin:player.eye,dir:player.dir})
  }
  const shoot=()=>arena.step(stepSize,{origin:player.eye,dir:marks()[0].p.sub(player.eye).normalize(),weapon:0,fire:true})
  shoot()
  run(1)
  assert.ok(target.active&&target.line!==first&&tower.rows.length===25)
  shoot()
  run(3,()=>!target.active)
  assert.ok(!target.active&&tower.rows.length<25)
  run(9,()=>next.rows.length<floors)
  assert.ok(next.rows.length<floors)
})

test('whoever shoots through the same hole again still needs only two bolts, and never one',t=>{
  const {arena,player,target,marks}=open(t),{tower}=target
  // A little beside the mark, where an ordinary tower stands after both.
  const spot=marks()[0].p.clone().add({x:0,y:-1.4,z:2.3}),dir=spot.sub(player.eye).normalize()
  const shoot=seconds=>{
    for(let i=0;i<seconds/stepSize;i++)arena.step(stepSize,{origin:player.eye,dir,weapon:0,fire:!i})
  }
  shoot(2.1)
  assert.ok(target.active&&tower.rows.length===25,'one is not enough')
  shoot(3)
  assert.ok(!target.active&&tower.rows.length<25,'two are')
  assert.equal(tower.frail,0,'what is left of it is a tower like the others')
})

test('the mark stays on the wall when it is hit and the tower still stands',()=>{
  const {arena,target,tower}=plain(),row=tower.rows[5],at=()=>marksOf(target)[0].p.z
  const first=at()
  const hit=(...bays)=>{for(const j of bays)row.tiles[j].alive=false;row.scar+=bays.length;arena.revision++;target.step()}
  hit(2,3,4)
  assert.ok(target.active&&at()<first-5)
  hit(0,1)
  assert.ok(target.active&&at()>tower.z-13&&at()<tower.z+13)
})

test('it is over for good once something else counts',()=>{
  const ends={
    'the tower falls':({tower})=>tower.rows.length=5,
    'another building is down':({arena})=>arena.score.counts.tower=1,
    'somebody hunts him':({arena})=>arena.response={level:1},
    'he has flown away':({player})=>player.eye.x=-200,
    'he has had his time':({arena})=>arena.time=91,
    'a mission runs':({arena})=>arena.missions={run:{}}
  }
  for(const [name,happens] of Object.entries(ends)){
    const game=plain()
    game.target.step()
    assert.ok(game.target.active,name)
    happens(game)
    game.target.step()
    assert.ok(gone(game),name)
    Object.assign(game.arena,{time:1,response:null,missions:null})
    Object.assign(game.player.eye,{x:3})
    game.target.step()
    assert.ok(gone(game),name+', and it does not come back')
  }
})

test('stars for the first hole in the tower do not take the mark away',()=>{
  const {arena,target,tower}=plain()
  tower.rows[5].scar=4
  arena.revision++
  arena.response={level:1}
  target.step()
  assert.ok(target.active)
})

test('the free sandbox, a mission, another gravity and a city without the tower have none',()=>{
  assert.ok(gone(plain({score:{mode:'sandbox',counts:{tower:0}}})))
  assert.ok(gone(plain({missions:{run:{}}})))
  assert.ok(gone(plain({rules:{gravity:1/6}})))
  assert.ok(gone(plain({rules:{gravity:1,disasters:true}})),'an earthquake would spoil it')
  assert.equal(createFirstTarget({city:{towers:[]}},{}),null)
  assert.equal(createFirstTarget(plain().arena,null),null,'nobody is there to shoot')
})
