import {test} from 'node:test'
import assert from 'node:assert/strict'
import {A,B,X,Y,LB,RB,LT,RT,BACK,START,LS,RS,UP,DOWN,LEFT,RIGHT,Sweep,readPad,tilt} from '../src/game/gamepad.js'
import {inputLabel,padName,showDevice} from '../src/game/input-names.js'
import {Rumble} from '../src/game/pad-rumble.js'
import {Player} from '../src/game/player.js'
import {vec} from '../src/game/common.js'
import {page,rawPad,standardPad} from './helpers/pad.js'

const state=()=>({down:0,lx:0,ly:0,rx:0,ry:0,calm:0})
const near=(a,b,by)=>assert.ok(Math.abs(a-b)<by,a+' is not about '+b)

test('A stick has a round dead zone, aims finely near the middle and gathers speed at the rim',()=>{
  assert.equal(tilt(.1,-.1),0)
  assert.equal(tilt(.7,.7),1)
  assert.ok(tilt(.3,.3)===tilt(-.3,.3)&&tilt(.3,.3)>0)
  const speed=(x,y,seconds)=>{
    const sweep=new Sweep()
    for(let t=0;t<seconds;t+=1/60)sweep.turn(x,y,1/60)
    return sweep
  }
  assert.ok(!new Sweep().turn(.12,0,1/60),'at rest')
  const fine=speed(.35,0,1).yaw,full=speed(1,0,.05).yaw,fast=speed(1,0,1).yaw
  assert.ok(fine>.05&&fine<.35,'a light push turns slowly: '+fine)
  near(full,2.6,.05)
  assert.ok(fast>5,'and the rim turns round in about a second: '+fast)
  assert.ok(speed(-1,0,1).yaw===-fast)
  assert.ok(speed(0,1,1).pitch>0&&speed(0,1,1).pitch<2,'up and down gathers no speed')
  // Whoever lets go begins slowly again.
  const sweep=speed(1,0,1)
  sweep.turn(0,0,1/60)
  sweep.turn(1,0,1/60)
  near(sweep.yaw,2.6,.05)
})

test('Both layouts that browsers report on Linux become the same buttons and sticks',()=>{
  const a=standardPad(),b=rawPad(),one=state(),two=state()
  readPad(a,one);readPad(b,two)
  for(const i of [A,X,LB,START,RS])a.set(i)
  for(const i of [0,2,4,7,10])b.buttons[i]={pressed:true,value:1}
  a.set(RT,.8);a.set(UP);a.set(LEFT)
  b.axes[5]=.6;b.axes[6]=-1;b.axes[7]=-1
  a.axes.splice(0,4,.5,-.6,.7,-.8)
  Object.assign(b.axes,{0:.5,1:-.6,3:.7,4:-.8})
  readPad(a,one);readPad(b,two)
  assert.equal(two.down.toString(2),one.down.toString(2))
  assert.deepEqual([two.lx,two.ly,two.rx,two.ry],[.5,-.6,.7,-.8])
  assert.deepEqual([one.lx,one.ly,one.rx,one.ry],[.5,-.6,.7,-.8])
})

test('A trigger holds on until it is clearly let go, and an axis that never rests is ignored',()=>{
  const pad=standardPad(),s=state(),pulls=[]
  pad.axes[2]=-1 // an unused axis of something that is no gamepad
  for(const value of [.2,.35,.45,.33,.3,.2,.35]){
    pad.set(RT,value)
    pulls.push(readPad(pad,s).down>>RT&1)
  }
  assert.deepEqual(pulls,[0,0,1,1,1,0,0])
  assert.equal(s.rx,0)
  pad.axes[2]=.1
  readPad(pad,s)
  pad.axes[2]=-1
  assert.equal(readPad(pad,s).rx,-1)
})

test('Every button presses the key that does the same, for as long as it is held',t=>{
  const {input,press,pads,play,seen}=page(t)
  const keys=[[A,'Space'],[B,'KeyC'],[X,'KeyE'],[RT,'Fire'],[LT,'Second'],[BACK,'Tab'],[UP,'KeyT'],[DOWN,'KeyK'],[LEFT,'KeyN'],[RIGHT,'KeyG']]
  for(const [button,key] of keys){
    pads[0].set(button)
    play(.2)
    assert.ok(input.held(key),key)
    pads[0].set(button,0)
    play()
    assert.ok(!input.held(key),key)
  }
  assert.deepEqual(seen.presses,keys.map(([,key])=>key),'once each')
  press(LB);press(RB);press(RB)
  assert.deepEqual(seen.cycles,[-1,1,1])
  press(START)
  assert.equal(seen.pauses,1)
})

test('A tap on the trigger between two steps still fires, and the keyboard keeps its own keys',t=>{
  const {input,pads,play,win}=page(t)
  pads[0].set(RT);play()
  pads[0].set(RT,0);play()
  assert.ok(input.consumeFire()&&!input.consumeFire())
  // Both hold the same key. Letting go of one does not take it from the other.
  win.send('keydown',{code:'Space'})
  pads[0].set(A);play()
  pads[0].set(A,0);play()
  assert.ok(input.held('Space'))
  win.send('keyup',{code:'Space'})
  assert.ok(!input.held('Space'))
})

test('The left stick walks like the stick on a touch screen, and leaves that one alone',t=>{
  const {input,stick,play}=page(t)
  stick('left',0,-1);play()
  assert.ok(input.stickX===0&&input.stickY===-1)
  stick('left',.3,0);play()
  assert.ok(input.stickX>.05&&input.stickX<.25,'slow steps: '+input.stickX)
  stick('left',0,0);play()
  assert.ok(input.stickX===0&&input.stickY===0)
  input.stickX=.7
  play(.1)
  assert.equal(input.stickX,.7)
})

test('The right stick turns the view at a steady speed, scaled by the sensitivity',t=>{
  const {input,stick,play}=page(t),player=new Player()
  const turned=(sensitivity,seconds)=>{
    const from=player.yaw
    play(seconds,()=>player.look(1/60,input,{sensitivity}))
    return from-player.yaw
  }
  stick('right',1,0)
  const once=turned(1,.1)
  near(once,.26,.03)
  stick('right',0,0);turned(1,.1)
  stick('right',1,0)
  near(turned(2,.1),once*2,.03)
  stick('right',0,0);turned(1,.1)
  stick('right',1,0)
  assert.ok(turned(1,1)>4,'a full turn takes little more than a second')
})

test('Whoever moved last is in charge: names of buttons, the arrow and the capture of the mouse',t=>{
  const {input,pad,press,stick,play,doc,win,canvas,seen}=page(t)
  assert.equal(inputLabel('KeyE'),'E')
  input.lock()
  assert.equal(seen.locks,1)
  doc.pointerLockElement=null
  press(A)
  assert.ok(pad.active&&input.padded&&doc.body.classList.contains('padded'))
  assert.equal(inputLabel('KeyE'),'Ⓧ')
  input.lock()
  assert.equal(seen.locks,1,'no message about a captured mouse')
  doc.send('mousemove',{target:canvas,buttons:0,clientX:3,clientY:200})
  assert.ok(input.atEdge&&!input.edgeAim)
  // A knock against the table, then a hand.
  const mouse=(movementX,timeStamp)=>win.send('mousemove',{movementX,movementY:0,timeStamp})
  mouse(4,100);mouse(4,2000)
  assert.ok(pad.active)
  for(let i=0;i<4;i++)mouse(4,3000+i*16)
  assert.ok(!pad.active&&!input.padded&&input.edgeAim)
  assert.equal(inputLabel('KeyE'),'E')
  // A pad that lies on the table drifts a little.
  stick('left',.3,0);play(.5)
  assert.ok(!pad.active&&input.stickX===0)
  stick('left',.9,0);play()
  assert.ok(pad.active&&input.stickX>.8)
  // Mouse in one hand, stick in the other: the names stay with the mouse.
  win.send('keydown',{code:'KeyT'});play(.2)
  assert.ok(!pad.active&&input.stickX>.8)
  press(A)
  win.send('pointerdown',{button:0})
  canvas.closest=()=>null
  doc.send('pointerdown',{target:canvas,pointerType:'mouse',pointerId:1,button:0,clientX:500,clientY:300})
  assert.equal(seen.locks,2,'the first click takes the mouse')
})

test('Prompts name the buttons of the pad in hand, and keys that no button has',()=>{
  const names=id=>{showDevice(padName(id));return ['Space','KeyE','Fire','Second','ShiftLeft','KeyK','Move','Tab','KeyJ'].map(inputLabel)}
  assert.deepEqual(names('Xbox Wireless Controller'),['Ⓐ','Ⓧ','RT','LT','LS','D-pad ↓','Left stick','Back','J'])
  assert.deepEqual(names('054c-0ce6-DualSense Wireless Controller'),['✕','□','R2','L2','L3','D-pad ↓','Left stick','Create','J'])
  // An old key goes by the name of the one that does the same today.
  assert.deepEqual(['KeyZ','KeyY','KeyM','KeyP'].map(inputLabel),['□','L2','Create','Options'])
  assert.deepEqual(names('Pro Controller (Vendor: 057e Product: 2009)').slice(0,4),['Ⓑ','Ⓨ','ZR','ZL'])
  // The foot of the console tells how to steer it.
  const foot=()=>['Escape','Arrows','Enter'].map(inputLabel)
  assert.deepEqual(foot(),['Ⓐ','D-pad','Ⓑ'])
  showDevice('xbox')
  assert.deepEqual(foot(),['Ⓑ','D-pad','Ⓐ'])
  showDevice(null)
  assert.deepEqual(foot(),['Esc','Arrows','Enter'])
  assert.deepEqual(['Fire','Second','Move','Look','Tools','Escape','ShiftLeft','Digit1','KeyM'].map(inputLabel),['Click','Right click','WASD','Mouse','1–7','Esc','Shift','1','Tab'])
})

test('Y takes the next tool, and held it opens a wheel with the seven slots',t=>{
  const {press,pads,play,stick,seen,input}=page(t)
  press(Y,.1)
  assert.deepEqual([seen.cycles,seen.wheel],[[1],[]])
  pads[0].set(Y)
  play(.4)
  assert.deepEqual(seen.wheel,['open'])
  stick('right',-1,0)
  play(.1)
  assert.equal(input.lookX,0,'the view stands still')
  stick('right',0,0)
  pads[0].set(Y,0)
  play()
  assert.deepEqual([seen.presses,seen.cycles,seen.wheel],[['Digit7'],[1],['open','close']])
  // Nobody who only had a look gets another tool.
  pads[0].set(Y)
  play(.4)
  pads[0].set(Y,0)
  play()
  assert.deepEqual([seen.presses,seen.wheel.length],[['Digit7'],4])
})

test('The shoulder buttons change the tool, and throw flares in an aircraft, where the tools rest',t=>{
  const {press,play,seen,world}=page(t)
  press(LB);press(RB)
  assert.deepEqual([seen.cycles,seen.presses],[[-1,1],[]])
  world.seated=world.winged=true
  press(LB);press(RB)
  assert.deepEqual([seen.cycles,seen.presses],[[-1,1],['KeyF','KeyF']])
  play()
  assert.equal(inputLabel('KeyF'),'LB')
})

test('One press of the left stick runs until it is let go, in a vehicle until the next press',t=>{
  const {input,press,play,stick,world}=page(t),boosts=()=>input.held('ShiftLeft')
  stick('left',0,-1)
  press(LS)
  play(1)
  assert.ok(boosts())
  stick('left',0,0);play(.1)
  stick('left',1,0);play(.1)
  assert.ok(boosts(),'a change of direction goes through the middle')
  stick('left',0,0);play(.4)
  assert.ok(!boosts())
  world.seated=true;play()
  press(LS)
  play(1)
  assert.ok(boosts())
  press(LS)
  assert.ok(!boosts())
  press(LS)
  world.seated=false;play()
  assert.ok(!boosts(),'getting out ends it')
})

test('One press of the right stick locks on until the next, a look away or the end of all targets',t=>{
  let answer
  const {input,press,play,stick,world,pads}=page(t,{action:key=>key==='KeyX'?answer:undefined}),locks=()=>input.held('KeyX')
  press(RS);play(3)
  assert.ok(locks())
  press(RS)
  assert.ok(!locks())
  press(RS)
  stick('right',.4,0);play(.5)
  assert.ok(locks()&&input.lookX===0,'an unsteady thumb does not break it')
  stick('right',1,0);play(.3)
  assert.ok(!locks()&&input.lookX>0)
  stick('right',0,0);play()
  press(RS)
  world.marked=false;play(.5)
  assert.ok(locks(),'the next target may take a moment')
  play(1)
  assert.ok(!locks())
  world.marked=true
  press(RS,.6)
  assert.ok(!locks(),'held like the key, it ends like the key')
  answer=false
  press(RS)
  assert.ok(!locks(),'nobody to lock on to')
  answer=undefined
  pads[0].set(RS);play()
  assert.ok(locks())
})

test('Own shots, blasts nearby and hits move the motors, others and a pad on the table do not',async t=>{
  const {pad,press,pads}=page(t),effects=[]
  let on=true,now=0
  pads[0].vibrationActuator={playEffect(kind,effect){effects.push(effect);return Promise.reject(new Error('no motor'))}}
  const rumble=new Rumble(pad,()=>on),mine={},player={eye:vec(0,2,0),craft:{obj:mine}}
  const feel=(...a)=>{
    effects.length=0
    rumble.feel(...a,player,now+=5000)
    return effects[0]
  }
  assert.ok(!feel('shoot',vec(),1,null),'the mouse is in use')
  press(A)
  const shot=feel('shoot',vec(),1,null)
  assert.ok(shot.duration<200&&shot.strongMagnitude+shot.weakMagnitude>.2&&shot.strongMagnitude<.5)
  const close=feel('blast',vec(6,2,0),10,null),far=feel('blast',vec(35,2,0),10,null)
  assert.ok(close.strongMagnitude>far.strongMagnitude*2)
  assert.ok(!feel('blast',vec(200,2,0),10,null))
  assert.ok(feel('armor',vec(),.2,null)&&!feel('siren',vec(),1,null))
  assert.ok(feel('tankShot',vec(),5,mine)&&!feel('tankShot',vec(),5,{}))
  // A light effect does not cut a strong one short.
  effects.length=0
  rumble.feel('blast',vec(3,2,0),14,null,player,now+=5000)
  rumble.feel('auto',vec(),1,null,player,now+20)
  assert.equal(effects.length,1)
  on=false
  assert.ok(!feel('shoot',vec(),1,null))
  pads[0].vibrationActuator=undefined
  on=true
  feel('shoot',vec(),1,null) // a browser without motors
  await new Promise(done=>setImmediate(done))
})
