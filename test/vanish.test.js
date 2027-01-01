import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {vec} from '../src/game/common.js'
import {createCloak} from '../src/game/cloak.js'
import {stepSize as dt} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'

// main.js needs a page and a graphics card. What it does with V and with the map is cut out
// of it and played with a real player, a real pursuit and a real charge.
const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
const cut=pattern=>{
  const found=source.match(pattern)
  assert.ok(found,pattern+' is not in main.js any more')
  return found.at(-1)
}
const functions=['vanish','exposed','openMap','leaveMap'].map(name=>cut(new RegExp(`\\nfunction ${name}\\([^]*?\\n\\}`))).join('\n')
const code=`let stance=null;const screen='playing';${functions}
  return {openMap,leaveMap,pressV(){${cut(/if\(key==='KeyV'\)\{([^]*?)\n {4}\}/)}},jump(target){${cut(/jump:target=>\{([^]*?)\n {2}\}/)}}}`
const silent=()=>new Proxy({},{get:()=>()=>{}})

function play({level=4,mode='free',lands=true}={}){
  const news=[],said=[],player=new Player(),map={visible:false,refreshed:0,show(){this.visible=true},hide(){this.visible=false},refresh(){this.refreshed++}}
  // Nothing in the way, neither of a look nor of a landing.
  const physics={ray:()=>null,attach(a){a.body={}},hold(){},sync(){},scene:{intersectionWithShape:()=>null}}
  const arena={objects:[],city:{towers:[]},ruins:[],physics,score:{multiplier:1,mode},time:0,held:null,
    emit(kind,p,size,dir,obj){kind==='notice'?news.push(obj):this.response?.event(kind,p,size)}}
  player.eye.set(0,2,0)
  Object.assign(player,{flying:false,grounded:true,seats:0,dismount(){this.seats++}})
  const response=arena.response=new Response(arena,player),cloak=arena.cloak=createCloak(arena,player)
  // A tank on an open field: it sees the player as soon as anybody looks.
  if(level){
    Object.assign(response,{level,coolAt:1e9,points:810})
    response.units.push({hp:190,kind:'tank',s:vec(3,3,7),p:vec(0,1.5,-19)})
  }
  const ui={notify:text=>{said.push(text)}}
  const pressR=()=>player.action('KeyR',arena,ui,silent())
  // What relocate() leaves behind, see navigation.js.
  const relocate=(arena,player,{p})=>{
    if(!lands)return false
    if(p)player.eye.copy(p)
    Object.assign(player,{vanished:false,flying:true,arrival:1.5})
    arena.emit('arrival',player.eye.clone(),3)
    return true
  }
  const names={arena,player,map,relocate,input:silent(),audio:silent(),budget:silent(),motion:silent(),
    document:{body:{classList:silent()}},ui,inputLabel:key=>key.slice(3)}
  const keys=new Function(...Object.keys(names),code)(...Object.values(names))
  const wait=seconds=>{
    for(let i=Math.round(seconds/dt);i>0;i--){
      arena.time+=dt
      response.updateLevel()
      cloak.step(dt)
    }
  }
  wait(.5)
  return {arena,player,response,cloak,map,news,said,wait,pressR,...keys}
}

test('seen, V hides for 8 seconds, then the tank finds the player again, and it is told once',()=>{
  const {player,response,news,said,pressV,wait}=play()
  assert.ok(response.watched)
  pressV()
  assert.ok(player.vanished&&player.flying&&!response.watched)
  wait(7.9)
  assert.ok(player.vanished&&!news.length)
  wait(.2)
  assert.ok(!player.vanished&&player.arrival>=1.5)
  assert.deepEqual(news,[{text:'You are visible again',sub:'The charge is full again in 40 seconds',tone:'bad'}])
  wait(3)
  assert.ok(response.watched)
  assert.deepEqual([news.length,said.length],[1,0])
})

test('with an empty charge V says when it is ready, and throws nobody out of a vehicle',()=>{
  const {player,said,pressV,wait}=play()
  pressV()
  wait(8.1)
  const {seats}=player
  pressV()
  assert.ok(!player.vanished)
  assert.deepEqual(said,['They see you: vanishing is ready in 5 s'])
  wait(3)
  pressV()
  assert.equal(said.at(-1),'They see you: vanishing is ready in 2 s')
  assert.equal(player.seats,seats)
  wait(2.1)
  pressV()
  assert.ok(player.vanished)
  assert.equal(player.seats,seats+1)
})

test('V and V again is the same hiding, not a free one',()=>{
  const {cloak,player,pressV,wait}=play()
  for(let i=0;i<4;i++){
    pressV()
    wait(1)
    pressV()
    assert.ok(!player.vanished)
  }
  assert.ok(cloak.left>3.9&&cloak.left<4.2,cloak.left+' s left')
})

test('out of cover, invisible for nothing, and back in front of the tank: the next V costs',()=>{
  const {arena,player,cloak,pressV,wait}=play()
  arena.physics.ray=()=>({dist:3})
  wait(3)
  pressV()
  wait(4)
  assert.ok(player.vanished&&!cloak.counting)
  arena.physics.ray=()=>null
  pressV()
  wait(1)
  assert.ok(!player.vanished&&!arena.response.watched,'nobody has looked yet')
  pressV()
  assert.ok(cloak.counting)
  wait(8.1)
  assert.ok(!player.vanished)
})

test('after a paid jump far away nothing says that they see him, and V and the map are free',()=>{
  const {player,cloak,said,openMap,leaveMap,jump,pressV,wait}=play(),far={p:vec(1200,60,900)}
  openMap()
  jump(far)
  wait(1)
  assert.equal(Math.round(cloak.left*5),1,'the charge is used up')
  openMap()
  assert.ok(player.vanished&&!cloak.counting&&cloak.jumpIn===0)
  leaveMap(false)
  pressV()
  wait(20)
  assert.ok(player.vanished&&!said.length)
  // A few steps to the side, still in front of the tank, is no way out.
  const near=play()
  near.openMap()
  near.jump({p:vec(9,2,0)})
  near.wait(1.1)
  near.pressV()
  assert.ok(!near.player.vanished)
  assert.deepEqual(near.said,['They see you: vanishing is ready in 4 s'])
})

test('when the charge runs out behind the map he stands there as before, and closing it changes nothing',()=>{
  const {player,response,map,news,openMap,leaveMap,wait}=play()
  openMap()
  assert.ok(player.vanished&&player.flying)
  wait(8.1)
  assert.ok(map.visible,'the map stays open')
  assert.deepEqual([player.vanished,player.flying,player.arrival],[false,false,1.5])
  assert.equal(news.length,0,'the map itself tells it')
  wait(3)
  assert.ok(response.watched)
  player.arrival=0
  leaveMap(false)
  assert.deepEqual([map.visible,player.vanished,player.flying,player.arrival],[false,false,false,0])
})

test('V, then the map, and the charge runs out there: closing the map does not hide him again',()=>{
  const {player,cloak,pressV,openMap,leaveMap,wait}=play()
  pressV()
  wait(2)
  openMap()
  assert.ok(cloak.jumpIn>45)
  wait(6.1)
  assert.ok(!player.vanished)
  leaveMap(false)
  assert.ok(!player.vanished)
})

test('closing the map in time gives back what was before, and keeps the rest of the charge',()=>{
  const {player,cloak,pressV,openMap,leaveMap,wait}=play()
  openMap()
  wait(3)
  leaveMap(false)
  assert.deepEqual([player.vanished,player.flying,player.arrival],[false,false,0])
  assert.ok(Math.abs(cloak.left-5)<.05)
  pressV()
  wait(1)
  openMap()
  wait(1)
  leaveMap(false)
  assert.ok(player.vanished&&cloak.counting,'he was invisible before')
  assert.ok(Math.abs(cloak.left-3)<.05)
})

test('seen with an empty charge, the map opens and he stays visible',()=>{
  const {player,cloak,pressV,openMap,leaveMap,wait}=play()
  pressV()
  wait(8.1)
  player.flying=false
  openMap()
  assert.ok(!player.vanished&&!player.flying)
  assert.ok(Math.ceil(cloak.jumpIn)===40)
  leaveMap(false)
  assert.ok(!player.vanished&&!player.flying)
})

test('whoever lost the armor behind the open map is where that has put him',()=>{
  const {player,openMap,leaveMap,wait}=play()
  openMap()
  wait(8.1)
  // Over the plaza, in the air, see hurt() in response-fire.js.
  Object.assign(player,{vanished:false,flying:true,arrival:4})
  leaveMap(false)
  assert.deepEqual([player.vanished,player.flying,player.arrival],[false,true,4])
})

test('a mission that moves somebody invisible behind the map is not undone either',()=>{
  const {player,pressV,openMap,leaveMap}=play({level:0})
  pressV()
  openMap()
  Object.assign(player,{vanished:false,flying:false,arrival:1.5})
  leaveMap(false)
  assert.deepEqual([player.vanished,player.flying,player.arrival],[false,false,1.5])
})

test('a jump takes the whole charge when they see him, and nothing when it fails',()=>{
  const {player,cloak,map,openMap,jump,wait}=play()
  openMap()
  wait(2)
  jump({})
  assert.ok(!map.visible&&!player.vanished)
  assert.equal(cloak.left,0)
  assert.ok(Math.ceil(cloak.jumpIn)===40)
  const other=play({lands:false})
  other.openMap()
  other.wait(2)
  other.jump({})
  assert.ok(other.map.visible&&other.map.refreshed===1)
  assert.ok(Math.abs(other.cloak.left-6)<.05)
})

test('unseen, without stars and in a time attack V and the jump are free',()=>{
  const unseen=play()
  unseen.arena.physics.ray=()=>({dist:3})
  unseen.wait(3)
  assert.ok(unseen.response.searching)
  for(const run of [unseen,play({level:0}),play({mode:'rush'})]){
    const {player,cloak,pressV,openMap,jump,wait}=run
    pressV()
    wait(20)
    assert.ok(player.vanished&&!cloak.counting)
    openMap()
    assert.equal(cloak.jumpIn,0)
    jump({})
    assert.equal(cloak.left,8)
  }
})

// R brings the player back to the plaza, over the same distance as a jump on the map.
const PLAZA=vec(3,66,96)
test('R in their sight takes the whole charge, and waits until it is full again',()=>{
  const {player,cloak,said,pressR,wait}=play()
  pressR()
  assert.ok(player.eye.equals(PLAZA))
  assert.deepEqual([cloak.left,said.at(-1)],[0,'Back at the plaza'])
  // The tank stands on an open field and sees as far as the plaza.
  wait(4.1)
  player.eye.set(0,2,0)
  const {seats}=player
  pressR()
  assert.ok(!player.eye.equals(PLAZA))
  assert.deepEqual([said.at(-1),player.seats],['They see you: the jump is ready in 36 s',seats],'and nobody is thrown out of a vehicle')
  wait(36.1)
  pressR()
  assert.ok(player.eye.equals(PLAZA))
  assert.equal(cloak.left,0)
})

test('whoever vanished in their sight gets no jump with R either',()=>{
  const {player,cloak,said,pressV,pressR,wait}=play()
  pressV()
  wait(1)
  pressR()
  assert.ok(player.vanished&&cloak.counting&&!player.eye.equals(PLAZA))
  assert.equal(said.at(-1),'They saw you vanish: the jump is ready in 47 s')
})

test('an R that finds no room costs nothing',()=>{
  const {arena,cloak,said,pressR}=play()
  arena.physics.scene.intersectionWithShape=()=>({})
  pressR()
  assert.deepEqual([said.at(-1),cloak.left],['Plaza obstructed',8])
})

test('R is free unseen, without stars and in a time attack, and what the city does to him always is',()=>{
  const unseen=play()
  unseen.arena.physics.ray=()=>({dist:3})
  unseen.wait(3)
  for(const run of [unseen,play({level:0}),play({mode:'rush'})]){
    for(let i=0;i<2;i++){
      run.player.eye.set(0,2,0)
      run.pressR()
      assert.ok(run.player.eye.equals(PLAZA))
    }
    assert.equal(run.cloak.left,8)
  }
  // Broken armor puts him there as well, see hurt() in response-fire.js.
  const {arena,player,cloak}=play()
  player.respawn(arena)
  assert.ok(player.eye.equals(PLAZA))
  assert.equal(cloak.left,8)
})
