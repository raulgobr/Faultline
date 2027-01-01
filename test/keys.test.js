import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {vec} from '../src/game/common.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {KEYS} from '../src/game/input.js'
import {OLD,inputLabel,labelOn} from '../src/game/input-names.js'
import {mindMask} from '../src/game/mask.js'
import {promptOf} from '../src/game/prompt.js'
import {calling} from '../src/game/car-horn.js'
import {controlsPage} from '../src/help.js'
import {page} from './helpers/pad.js'
import {atTheWheel,stand,town} from './helpers/wheels.js'

await Physics.ready()
const silent={play(){},notify(){}}

test('Tab opens the window and never moves the focus of the page, the right button is a key of its own, Q and Ctrl are gone',t=>{
  const p=page(t),{win,doc,canvas,input,seen}=p,key=(code,more={})=>win.send('keydown',{code,...more})
  assert.ok(key('Tab').defaultPrevented&&key('Tab',{shiftKey:true}).defaultPrevented)
  win.send('keyup',{code:'Tab'})
  assert.ok(key('Tab',{ctrlKey:true}).defaultPrevented)
  assert.deepEqual(seen.presses,['Tab'])
  // Held for longer than a moment: the window is open by then, and the key still goes down.
  win.send('keyup',{code:'Tab'})
  key('Tab')
  input.disable()
  assert.ok(key('Tab',{repeat:true}).defaultPrevented)
  win.send('keyup',{code:'Tab'})
  assert.ok(!key('Tab').defaultPrevented)
  input.enable()
  seen.presses.length=0
  for(const code of ['KeyQ','ControlLeft','ControlRight'])assert.ok(!key(code).defaultPrevented)
  doc.pointerLockElement=canvas
  doc.send('mousedown',{button:2})
  assert.deepEqual([seen.presses,input.held('Second')],[['Second'],true])
  doc.send('mouseup',{button:2})
  assert.ok(!input.held('Second'))
})

// What main.js does with a key, cut out of it and played with a city made of nothing. The
// pages of the window have tests of their own.
test('right click sets charges off while they are in hand, G is for the free sandbox, Shift + K hides the screen',()=>{
  const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  const cut=pattern=>source.match(pattern)?.[0]??assert.fail(pattern+' is not in main.js any more')
  const code=`${cut(/const igniting=.*/)}\n${cut(/\nfunction hides\(\)\{[^]*?\n\}/)}
    return ${cut(/(?<=\n {2}action:)key=>\{\n[^]*?\n {2}\}(?=,\n {2}cycle)/)}`
  const did=[],player={vanished:false,cleanView:false,action:key=>{did.push(key)}},arena={held:null,charges:{inHand:true},score:{mode:'free'}}
  const input={keys:new Set()},names={arena,player,input,pages:{},pageOf(){},ui:{cycleLighting(){did.push('light')}},audio:silent,
    capture:{request:clean=>{did.push(clean?'clean picture':'picture')}},vanish(on){player.vanished=on},
    pressSystems:(arena,key)=>key==='KeyY'&&!!did.push('blow')}
  const press=new Function(...Object.keys(names),code)(...Object.values(names))
  const after=(...keys)=>{did.length=0;keys.forEach(press);return did.join(' ')}
  assert.equal(after('Second','KeyE'),'blow KeyE')
  arena.held={}
  player.vanished=true
  assert.equal(after('Second'),'Second')
  assert.ok(!player.vanished)
  assert.equal(after('KeyG'),'')
  arena.score.mode='sandbox'
  assert.equal(after('KeyG'),'light')
  assert.equal(after('KeyK'),'picture')
  input.keys.add('ShiftLeft')
  assert.equal(after('KeyK'),'')
  assert.ok(player.cleanView)
  input.keys.clear()
  assert.equal(after('KeyK'),'clean picture')
})

test('seven slots: the key of close combat goes through its tools and remembers, 8, 9 and 0 still work, the wheel takes seven steps',()=>{
  const player=new Player(),arena={},press=(...keys)=>keys.map(k=>{player.action('Digit'+k,arena,silent,silent);return player.weapon})
  assert.deepEqual(press(1,2,3,4,5,6,7),[0,1,2,3,4,5,9])
  assert.deepEqual(press(6,6,6,6,6),[5,6,7,8,5])
  assert.deepEqual(press(6,1,6),[6,0,6])
  assert.deepEqual(press(8,9,0),[7,8,9])
  const way=Array.from({length:7},()=>{player.cycle(1,arena,silent);return player.weapon})
  assert.deepEqual(way,[0,1,2,3,4,8,9])
  player.cycle(-1,arena,silent)
  assert.equal(player.weapon,8)
})

test('E does what its line says: get in, get out, an operation, grab, throw, and the vehicles are only searched four times a second',t=>{
  const world=town(t),{arena,player}=world,line=()=>promptOf(arena,player)?.text,press=()=>player.action('KeyE',arena,silent,silent)
  const car=atTheWheel(world),grabs=[]
  assert.equal(line(),'Get out')
  world.run(5.1)
  assert.equal(line(),'')
  press()
  assert.ok(!player.craft)
  // Away from it, with the car in sight.
  player.eye.copy(car.p).add(vec(0,3,14))
  player.dir.subVectors(car.p,player.eye).normalize()
  player.seek=null
  assert.equal(line(),'Grab car')
  press()
  assert.ok(arena.held===car)
  assert.equal(line(),'Throw')
  press()
  assert.equal(arena.held,null)
  player.dir.set(0,1,0)
  assert.equal(line(),undefined)
  // The place of an operation comes before the vehicle beside it, and that before grabbing.
  const other=arena.cars.find(c=>c.kind==='car'&&!c.active&&!c.speed&&!c.deck)
  stand(player,other)
  player.seek=null
  assert.equal(line(),'Get in')
  arena.missions={offer:{text:'Start: Lights out',act(){grabs.push('started')}}}
  assert.equal(line(),'Start: Lights out')
  press()
  assert.deepEqual(grabs,['started'])
  arena.missions=null
  let looked=0
  const {cars}=arena
  Object.defineProperty(arena,'cars',{configurable:true,get(){looked++;return cars}})
  player.seek=null
  for(let i=0;i<60;i++){arena.time+=1/60;line()}
  assert.ok(looked>0&&looked<=8,looked+' looks at the cars in a second')
})

test('slow motion lasts six real seconds, ends softly, comes back within a minute, and a falling building fills it',()=>{
  const player=new Player(),arena={},run=seconds=>{let ended=0;for(let t=0;t<seconds-1e-6;t+=.05)ended+=player.runSlow(.05,arena);return ended}
  const said=[],ui={notify:text=>{said.push(text)}},T=()=>player.action('KeyT',arena,ui,silent)
  T()
  assert.equal(player.rate,.25)
  assert.equal(run(5.9),0)
  assert.equal(run(.2),1)
  assert.ok(!player.slow&&player.rate>.25&&player.rate<.5)
  T()
  assert.ok(!player.slow&&said.length===1)
  run(1)
  assert.equal(player.rate,1)
  run(29)
  assert.ok(player.slowLeft>2.8&&player.slowLeft<3.2)
  T()
  run(1)
  player.fillSlow()
  assert.equal(player.slowLeft,6)
  // The upgrade holds for the run in which it is bought.
  arena.perks={slow:12}
  run(.05)
  assert.ok(player.slowMost===12&&player.slowLeft>11.9)
})

test('the mask goes on by itself after a second in thick dust and off in clear air, the key wins until then, and a setting turns it off',()=>{
  const cloud={kind:'dust',x:0,z:0,r:30,top:40,foot:0,reach:1,far:1}
  const arena={crowd:{smoke:{plumes:[cloud]}},emit(){}}
  const wear=(seconds,wanted=true)=>{for(let t=0;t<seconds;t+=1/60)mindMask(player,arena,1/60,wanted);return player.mask}
  let player=new Player()
  player.eye.set(0,2,0)
  assert.ok(!wear(.9)&&wear(.7))
  player.action('KeyN',arena,silent,silent)
  assert.ok(!wear(5))
  cloud.r=0
  wear(2)
  cloud.r=30
  assert.ok(wear(1.7))
  cloud.r=0
  assert.ok(!wear(2))
  // By hand in clear air, for the night.
  player.action('KeyN',arena,silent,silent)
  assert.ok(wear(5))
  player=new Player()
  player.eye.set(0,2,0)
  cloud.r=30
  assert.ok(!wear(5,false))
})

test('the horn clears the road ahead for a moment, like the siren',t=>{
  const world=town(t),{arena}=world,car=atTheWheel(world)
  arena.trafficGrid.player=world.player
  assert.equal(calling(arena),null)
  world.run(.1,'Second')
  assert.ok(calling(arena)===car)
  world.run(3)
  assert.ok(calling(arena)===car)
  world.run(1.5)
  assert.equal(calling(arena),null)
})

test('the page with the controls names all 24 inputs on one screen and no old key, and the same for a gamepad',()=>{
  const [keyboard,gamepad]=controlsPage(false,()=>'',[]).split('<div class="guide pad-guide">')
  const named=html=>new Set([...html.matchAll(/<kbd>(.*?)<\/kbd>/g)].map(a=>a[1])),rows=html=>html.match(/<li>/g).length
  const wanted=new Set([...KEYS.map(code=>/^Key[WASD]$/.test(code)?'Move':code),'Fire','Second','Wheel','Look'].map(code=>labelOn(null,code)))
  assert.deepEqual([...named(keyboard)].sort(),[...wanted].sort())
  assert.ok(rows(keyboard)<=26&&rows(gamepad)<=24,rows(keyboard)+' and '+rows(gamepad)+' rows')
  // Shift stands twice among the codes, and W A S D are four of the inputs.
  assert.equal(KEYS.length-1+3,24)
  assert.ok(Object.keys(OLD).every(code=>!KEYS.includes(code)))
  assert.equal(inputLabel('KeyZ'),'E')
  assert.equal(inputLabel('KeyY'),'Right click')
})
