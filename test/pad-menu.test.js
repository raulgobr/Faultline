import {test} from 'node:test'
import assert from 'node:assert/strict'
import {A,B,LB,RB,RT,BACK,START,DOWN,RIGHT,Pad} from '../src/game/gamepad.js'
import {page,standardPad} from './helpers/pad.js'

test('In a menu stick and cross go from button to button, and repeat when held',t=>{
  const {world,seen,press,play,stick,input}=page(t)
  input.disable()
  world.place='menu';play()
  press(DOWN);press(RIGHT)
  assert.deepEqual(seen.ways,['down','right'])
  seen.ways.length=0
  stick('left',.2,1);play(.3)
  assert.deepEqual(seen.ways,['down'],'one step first')
  play(.5)
  assert.ok(seen.ways.length>=4&&seen.ways.length<=7,'then several: '+seen.ways.length)
  stick('left',0,.2);play()
  stick('left',-1,0);play()
  assert.equal(seen.ways.at(-1),'left')
  stick('left',0,0);play()
  seen.ways.length=0
  press(A);press(B);press(RB);press(LB)
  assert.deepEqual(seen.ways,['press','back','next','previous'])
  press(START)
  assert.equal(seen.starts,1)
  stick('right',0,1);play(.5)
  assert.ok(seen.scrolled>300)
  assert.deepEqual([seen.presses,input.stickX,input.lookX,input.held('Fire')],[[],0,0,false])
})

test('A stick that is still pushed when the menu opens moves nothing, and the button that closed it does not jump',t=>{
  const {world,seen,play,stick,input,pads,press}=page(t)
  stick('left',0,-1);play(.2)
  press(START)
  assert.equal(seen.pauses,1)
  play(1)
  assert.deepEqual(seen.ways,[])
  stick('left',0,0);play()
  stick('left',0,-1);play()
  assert.deepEqual(seen.ways,['up'])
  pads[0].set(A);play()
  world.place='play';input.enable()
  play(.2)
  assert.deepEqual([seen.ways,seen.presses],[['up','press'],[]])
  assert.ok(!input.held('Space'))
  assert.equal(input.stickY,-1,'the stick walks on at once')
})

test('On the map the stick moves the marker, A reappears and B closes',t=>{
  const {world,seen,press,play,stick,input}=page(t)
  input.disable()
  world.place='map';play()
  stick('left',1,0);play(1)
  const way=seen.map.reduce((sum,[kind,x])=>sum+(kind==='move'?x:0),0)
  assert.ok(way>.9&&way<1.1,'about a second of travel: '+way)
  stick('left',0,0);play()
  seen.map.length=0
  press(DOWN);press(A);press(RB);press(BACK);press(B);press(START)
  assert.deepEqual(seen.map,[['down'],['go'],['region',1],['close'],['close'],['close']])
  assert.deepEqual([seen.ways,seen.starts],[[],0])
})

test('A pad that loses its connection pauses the game of whoever holds it, and lets go of everything',t=>{
  const {pads,play,seen,win,input,pad}=page(t)
  pads[0].set(RT);play()
  pads.length=0
  win.send('gamepaddisconnected')
  assert.ok(seen.pauses===1&&!pad.active&&!input.held('Fire'))
  // With the mouse in hand nothing happens.
  pads.push(standardPad())
  input.enable()
  win.send('gamepadconnected');play()
  pads.length=0
  win.send('gamepaddisconnected')
  assert.equal(seen.pauses,1)
})

test('Another window has the focus: the pad plays there',t=>{
  const {pads,play,seen,focus,input,press,world}=page(t)
  pads[0].set(RT);play()
  assert.ok(input.held('Fire'))
  focus(false)
  play()
  assert.ok(!input.held('Fire'))
  press(A)
  world.place='menu';press(A)
  world.place='play'
  assert.deepEqual([seen.presses,seen.ways],[['Fire'],[]])
  pads[0].set(RT,0);play()
  focus(true)
  pads[0].set(RT);play()
  assert.ok(input.held('Fire'))
})

test('A pad that was touched while the page was still loading is found without its event',t=>{
  const {input,pads}=page(t)
  assert.ok(new Pad(input,{where:()=>''},()=>pads).plugged)
  assert.ok(!new Pad(input,{where:()=>''},()=>[null,null]).plugged)
})

test('A second pad takes over with the press of a button',t=>{
  const first=standardPad(0),second=standardPad(2,'054c-0ce6-DualSense Wireless Controller')
  const {play,pad,press,seen}=page(t,{pads:[first,null,second]})
  press(A)
  assert.equal(pad.index,0)
  second.axes[0]=.4;play(.2)
  assert.equal(pad.index,0)
  second.set(A);play()
  assert.ok(pad.index===2&&pad.active)
  assert.deepEqual(seen.presses,['Space','Space'])
})
