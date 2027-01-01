import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Cloak,FILLS,HOLDS} from '../src/game/cloak.js'

const DT=1/60
// A run with nothing but the hunt and the charge. `eyes` tells whether somebody has a clear
// line of sight. `watched` is what the pursuit makes of it: nobody has an invisible player in
// sight, nor one who has just come back.
function run({mode='free',level=3,watched=true}={}){
  const arena={time:10,score:{mode},response:{level,eyes:watched,blindUntil:-1,
    sighted(){return this.eyes},
    get watched(){return !!this.level&&this.eyes&&!player.vanished&&arena.time>=this.blindUntil}}}
  const player={vanished:false},cloak=arena.cloak=new Cloak(arena,player),told=[]
  const appear=()=>{told.push(arena.time);show()}
  function show(){
    player.vanished=false
    arena.response.blindUntil=arena.time+2.6
  }
  // As vanish() and openMap() in main.js do it.
  const hide=()=>{cloak.hide(appear);player.vanished=true}
  const openMap=()=>{if(!player.vanished&&!cloak.readyIn)hide();cloak.open()}
  const jump=()=>{const costs=cloak.seen;show();if(costs)cloak.spend()}
  const wait=seconds=>{for(let i=Math.round(seconds*60);i>0;i--){arena.time+=DT;cloak.step(DT)}}
  return {arena,player,cloak,told,hide,show,openMap,jump,wait}
}
const near=(a,b,by=.05)=>assert.ok(Math.abs(a-b)<=by,`${a} instead of ${b}`)

test('a run starts with the full charge of 8 seconds, and a new one refills in 40',()=>{
  const {cloak}=run()
  assert.deepEqual([HOLDS,FILLS],[8,40])
  assert.deepEqual([cloak.left,cloak.counting,cloak.jumpIn,cloak.readyIn],[8,false,0,0])
})

test('without stars nobody pays, and nothing ever runs out',()=>{
  const {cloak,player,told,hide,openMap,wait,jump}=run({level:0,watched:false})
  hide()
  wait(60)
  assert.deepEqual([player.vanished,cloak.left,cloak.counting,told.length],[true,8,false,0])
  openMap()
  assert.equal(cloak.jumpIn,0)
  jump()
  wait(1)
  assert.equal(cloak.left,8)
})

test('seen, V holds for 8 seconds, second by second, and then they see the player again',()=>{
  const {cloak,player,told,hide,wait}=run()
  hide()
  assert.ok(cloak.counting)
  wait(3)
  near(cloak.left,5,.001)
  wait(4.9)
  assert.ok(player.vanished)
  wait(.2)
  assert.deepEqual([player.vanished,cloak.counting,told.length],[false,false,1])
  near(told[0],18,.02)
  wait(20)
  assert.equal(told.length,1,'it is told once')
})

test('not seen at the moment of V, nobody pays and there is no limit',()=>{
  const {cloak,player,told,hide,wait,arena}=run({watched:false})
  hide()
  // Whether somebody would see him now does not matter any more.
  arena.response.eyes=true
  wait(90)
  assert.deepEqual([player.vanished,cloak.left,cloak.counting,cloak.jumpIn,told.length],[true,8,false,0,0])
})

test('the charge refills in 40 seconds from empty, seen or not, and never above 8',()=>{
  const {cloak,hide,wait}=run()
  hide()
  wait(8.02)
  assert.equal(cloak.left<.1,true)
  wait(20)
  near(cloak.left,4)
  wait(20.1)
  assert.equal(cloak.left,8)
  wait(30)
  assert.equal(cloak.left,8)
})

test('half a charge holds half as long, and coming back early keeps the rest',()=>{
  const {cloak,player,hide,show,wait}=run()
  hide()
  wait(6)
  show()
  wait(10)
  near(cloak.left,4)
  hide()
  wait(3.9)
  assert.ok(player.vanished)
  wait(.2)
  assert.ok(!player.vanished)
})

test('with less than a second left V does not work, and says when it will',()=>{
  const {cloak,hide,wait}=run()
  hide()
  wait(8.02)
  near(cloak.readyIn,5)
  wait(2)
  near(cloak.readyIn,3)
  wait(3.1)
  assert.equal(cloak.readyIn,0)
})

test('a jump while seen needs the full charge and takes all of it',()=>{
  const {cloak,openMap,jump,wait}=run()
  openMap()
  assert.equal(cloak.jumpIn,0)
  wait(5)
  assert.equal(cloak.jumpIn,0,'the charge was full when the map opened')
  jump()
  assert.equal(cloak.left,0)
  wait(4)
  near(cloak.jumpIn,36)
  openMap()
  near(cloak.jumpIn,36)
})

test('with half a charge the map hides as long as it lasts, and the jump waits until it is full again',()=>{
  const {cloak,player,hide,show,openMap,wait}=run()
  hide()
  wait(4)
  show()
  wait(5)
  near(cloak.left,5)
  openMap()
  assert.ok(player.vanished&&cloak.counting)
  near(cloak.jumpIn,45)
  wait(5.1)
  assert.ok(!player.vanished)
  near(cloak.jumpIn,40,.15)
  wait(40)
  assert.equal(cloak.jumpIn,0,'he is seen, and the charge is full')
})

test('V first and then the map gives no free jump',()=>{
  const {cloak,hide,openMap,wait}=run()
  hide()
  wait(1)
  openMap()
  near(cloak.jumpIn,47)
})

test('the charge runs out behind the open map, and the jump is ready 40 seconds later',()=>{
  const {cloak,player,told,openMap,wait}=run()
  openMap()
  wait(7.9)
  assert.equal(cloak.jumpIn,0)
  wait(.2)
  assert.deepEqual([player.vanished,told.length],[false,1])
  near(cloak.jumpIn,40,.15)
  wait(25)
  near(cloak.jumpIn,15,.15)
})

test('an unseen jump is free, also with an empty charge',()=>{
  const {arena,cloak,hide,openMap,jump,wait}=run()
  hide()
  wait(8.1)
  arena.response.eyes=false
  wait(3)
  const {left}=cloak
  openMap()
  assert.deepEqual([cloak.jumpIn,cloak.counting],[0,false])
  jump()
  assert.ok(cloak.left>=left&&left<1)
})

// For 2.6 seconds after every return nobody has had the time to look. Without this the charge
// could be had for nothing by pressing V twice.
test('whoever comes back in plain sight is seen, although they have not looked yet',()=>{
  const {arena,cloak,player,hide,show,openMap,wait}=run()
  hide()
  wait(2)
  show()
  assert.ok(!arena.response.watched)
  hide()
  wait(1)
  assert.ok(cloak.counting)
  near(cloak.left,5,.01)
  show()
  wait(.5)
  openMap()
  assert.ok(cloak.counting&&cloak.jumpIn>40)
  wait(6)
  assert.ok(!player.vanished)
  assert.ok(cloak.readyIn>0,'nor right after it has run out')
  arena.response.eyes=false
  assert.deepEqual([cloak.readyIn,cloak.jumpIn],[0,0],'behind cover he pays nothing, at once')
})

test('a free hiding from behind cover does not make the next one in plain sight free',()=>{
  const {arena,cloak,player,hide,show,wait}=run({watched:false})
  hide()
  wait(5)
  assert.ok(!cloak.counting)
  // Invisible he flies out into the open, comes back there, and wants to be gone again at once.
  arena.response.eyes=true
  show()
  hide()
  assert.ok(cloak.counting,'even within the same step')
  show()
  wait(2)
  hide()
  wait(7.9)
  assert.ok(player.vanished&&cloak.counting)
  wait(.3)
  assert.ok(!player.vanished)
})

test('a free hiding that ends behind cover leads to another free one',()=>{
  const {cloak,hide,show,wait}=run({watched:false})
  for(let i=0;i<3;i++){
    hide()
    wait(1)
    show()
    wait(.5)
  }
  hide()
  wait(30)
  assert.deepEqual([cloak.counting,cloak.left],[false,8])
})

test('after a paid jump V and the map are free at once where nobody sees him, and only there',()=>{
  for(const eyes of [false,true]){
    const {arena,cloak,player,hide,openMap,jump,wait}=run()
    openMap()
    wait(1)
    jump()
    arena.response.eyes=eyes
    wait(.5)
    assert.equal(cloak.readyIn>0,eyes)
    assert.equal(cloak.jumpIn>0,eyes)
    if(eyes)continue
    hide()
    wait(20)
    assert.ok(player.vanished&&!cloak.counting)
  }
})

test('stars that are taken away while he is invisible take the limit away',()=>{
  const {arena,cloak,player,hide,wait}=run()
  hide()
  wait(3)
  arena.response.level=0
  wait(30)
  assert.ok(player.vanished&&!cloak.counting&&cloak.jumpIn===0)
  assert.equal(cloak.left,8)
})

test('time attack has no charge',()=>{
  const {cloak,player,hide,show,openMap,jump,wait}=run({mode:'rush'})
  hide()
  wait(30)
  assert.ok(player.vanished&&!cloak.counting)
  show()
  openMap()
  assert.equal(cloak.jumpIn,0)
  jump()
  assert.deepEqual([cloak.left,cloak.readyIn],[8,0])
})
