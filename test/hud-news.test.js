import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {districtAt,makeNews,readingTime} from '../src/hud-news.js'
import {Reactor,SPEED} from '../src/game/reactor.js'

const PICTURE=.1          // seconds
const fuel={text:'Cinder Point burns',sub:'Half as many tanks come, and late',tone:'good'},FUEL='Cinder Point burns · Half as many tanks come, and late'
const falls={text:'Tower about to fall',sub:'Keep your distance',tone:'bad'},FALLS='Tower about to fall · Keep your distance'
const stairs={kind:'hint',text:'The stairs lead up to the roof'}

// The line on the real page, in a run in which nothing happens by itself.
function open(t,mode='free'){
  t.mock.timers.enable({apis:['setTimeout']})
  const page=openPage(t),node=page.getElementById('news'),news=makeNews()
  const reactor={blinds:false},score={mode,chain:null,chainTime:0},firstTarget={active:false,line:''}
  const state={time:10,view:{eye:{x:0,z:0}},tip:false,mask:false,score,response:{arena:{reactor,firstTarget}}}
  const read=()=>node.shown?[...node.children].filter(n=>n.shown).map(n=>n.textContent).join(' · '):''
  // Goes on for so many seconds and returns what stood there, one after the other.
  const play=(seconds=PICTURE)=>{
    const seen=[]
    for(let i=Math.round(seconds/PICTURE);i--;){
      state.time+=PICTURE
      news.step(state,false,code=>code.replace('Key',''))
      if(read()!==seen.at(-1))seen.push(read())
    }
    return seen.filter(Boolean)
  }
  const chain=(buildings,floors=buildings*9)=>Object.assign(score,buildings?{chain:{buildings,floors},chainTime:4.5}:{chain:null,chainTime:0})
  play()
  return {page,node,news,reactor,firstTarget,score,state,read,play,chain}
}

test('danger comes first, then what follows from something, then hints, then the name of a district',t=>{
  const {news,play}=open(t)
  for(const note of [stairs,fuel,falls])news.add(note)
  assert.deepEqual(play(20),[FALLS,FUEL,stairs.text])
  news.add({kind:'place',text:'Ironside Docks'})
  news.add(stairs)
  assert.deepEqual(play(20),[stairs.text,'Ironside Docks'])
})

test('a danger interrupts, and what it covers comes back with all of its time, unless it has been read',t=>{
  const {news,play,read}=open(t),long=readingTime(FUEL.replace('·',''))
  news.add(fuel)
  play(1)
  assert.equal(read(),FUEL)
  news.add(falls)
  play()
  assert.equal(read(),FALLS)
  while(read()===FALLS)play()
  play(long-.3)
  assert.equal(read(),FUEL)
  // Now everybody has read it.
  news.add(falls)
  assert.deepEqual(play(20),[FALLS])
})

test('an answer to a key stands at once, over a danger and without a run, and what it covered comes back',t=>{
  const {news,play,read,node}=open(t)
  news.answer('Fullscreen unavailable')
  assert.equal(read(),'Fullscreen unavailable')
  assert.ok(node.dataset.kind==='answer'&&node.dataset.tone==='')
  t.mock.timers.tick(2300)
  assert.equal(read(),'')
  news.add(falls)
  play(.5)
  news.answer('Screenshot captured',2400)
  assert.equal(read(),'Screenshot captured')
  play(2)
  assert.equal(read(),'Screenshot captured')
  t.mock.timers.tick(2400)
  play()
  assert.equal(read(),FALLS)
  // The newest answer counts, and one without an end waits for the next.
  news.answer('Restoring graphics',Infinity)
  t.mock.timers.tick(60000)
  assert.equal(read(),'Restoring graphics')
  news.answer('Graphics restored')
  assert.equal(read(),'Graphics restored')
})

test('a text stands for as long as it takes to read it, also when something no more important waits',t=>{
  const words=n=>Array(n).fill('word').join(' ')
  assert.deepEqual([1,2,8,40].map(n=>+readingTime(words(n)).toFixed(1)),[2.2,2.2,3.5,6])
  const {news,play,read}=open(t),stood=()=>{
    let seconds=0
    for(play();read()===FUEL;play())seconds+=PICTURE
    return seconds
  }
  news.add(fuel)
  const alone=stood()
  assert.ok(Math.abs(alone-readingTime(FUEL.replace('·','')))<.25,alone+' s')
  news.add(fuel)
  news.add({text:'Power out'})
  assert.ok(Math.abs(stood()-alone)<.25)
})

test('few things wait, nothing waits twice, and old news is no news',t=>{
  const {news,play}=open(t)
  for(const text of ['a','b','c','d','e','e'])news.add({text})
  assert.deepEqual(play(20),['c','d','e'])
  // By the time the danger is over, nobody is in that district any more.
  news.add({...falls,sub:'Its frame is burnt out and it will come down at any moment, so keep your distance'})
  play()
  news.add({kind:'place',text:'Ironside Docks'})
  play(3)
  news.add(falls)
  news.add(fuel)
  assert.deepEqual(play(30).slice(1),[FALLS,FUEL])
  news.add(null)
  news.add({sub:'no words'})
  assert.deepEqual(play(1),[])
})

test('the map stops the line but not the city, so what was told meanwhile is as old as it is',t=>{
  const {news,play,state}=open(t)
  let wall=performance.now()
  play()
  t.mock.method(performance,'now',()=>wall)
  play()
  wall+=1000
  news.add(falls)
  wall+=58000
  news.add(fuel)
  wall+=1000
  state.time+=60
  assert.deepEqual(play(20),[FUEL])
})

test('a chain counts up in its place and writes one line, not one for each building',t=>{
  const {node,play,read,chain,news}=open(t)
  chain(2)
  play(.5)
  assert.equal(read(),'Chain of 2 buildings · double pay')
  for(let n=3;n<=9;n++){
    chain(n)
    play(.5)
    assert.equal(read(),`Chain of ${n} buildings · triple pay`)
  }
  assert.equal(node.dataset.kind,'chain')
  // Everybody has read of it: others may come, and it goes on counting afterwards.
  news.add(fuel)
  play()
  assert.equal(read(),FUEL)
  play(8)
  assert.equal(read(),'Chain of 9 buildings · triple pay')
  chain(0)
  assert.deepEqual(play(10),[])
})

test('a chain that was covered until it was over is told afterwards, once and with its last number',t=>{
  const {play,chain,news}=open(t)
  news.add(falls)
  play()
  chain(2)
  play()
  chain(7)
  play()
  chain(0)
  assert.deepEqual(play(20),[FALLS,'Chain of 7 buildings · triple pay'])
})

test('a time attack counts the floors of a chain',t=>{
  const {play,read,chain}=open(t,'rush')
  chain(3,41)
  play()
  assert.equal(read(),'Chain of 3 buildings · 41 floors')
})

test('the explosion of the reactor is left alone, and what happened meanwhile is told afterwards',t=>{
  const {news,play,read,reactor,chain}=open(t),dead={text:'Dynamo Flats is dead',sub:'In dark streets they lose you sooner',tone:'good'}
  news.add(falls)
  play(1)
  reactor.blinds=true
  news.add(dead)
  news.add({text:'Goldfield in danger',tone:'bad'})
  chain(40)
  assert.deepEqual(play(6),[])
  // Whoever presses a key wants to know all the same.
  news.answer('No vehicle in reach')
  assert.equal(read(),'No vehicle in reach')
  t.mock.timers.tick(5000)
  play()
  assert.equal(read(),'')
  reactor.blinds=false
  const seen=play(20)
  for(const text of ['Goldfield in danger','Dynamo Flats is dead · In dark streets they lose you sooner','Chain of 40 buildings · triple pay'])
    assert.equal(seen.filter(line=>line===text).length>0,true,text)
  assert.equal(seen[0],FALLS)
})

test('the explosion is left alone for its first seconds only, however long the wave has work',()=>{
  const at=(state,seconds)=>Object.assign(Object.create(Reactor.prototype),{state,front:seconds*SPEED}).blinds
  assert.deepEqual([at('running',0),at('critical',0),at('after',5)],[false,false,false])
  assert.deepEqual([0,4,5.5,6.5,30].map(seconds=>at('blast',seconds)),[true,true,true,false,false])
})

test('the mask and the first target stand until they are done, and make room for everything else',t=>{
  const {news,play,read,state,firstTarget,node}=open(t)
  Object.assign(firstTarget,{active:true,line:'Two shots bring down the marked tower'})
  play(60)
  assert.equal(read(),'Fire · Two shots bring down the marked tower')
  news.add({kind:'place',text:'Ironside Docks'})
  play()
  assert.equal(read(),'Ironside Docks')
  play(5)
  assert.equal(read(),'Fire · Two shots bring down the marked tower')
  state.tip=true
  play()
  assert.equal(read(),'N · Put on the mask')
  state.mask=true
  play()
  assert.equal(read(),'Fire · Two shots bring down the marked tower')
  firstTarget.active=false
  play()
  assert.ok(!node.shown)
})

test('a line that stays the same writes nothing to the page',t=>{
  const {news,play,node,firstTarget}=open(t)
  Object.assign(firstTarget,{active:true,line:'Two shots'})
  play()
  const {total}=node
  play(10)
  assert.equal(node.total,total)
  firstTarget.active=false
  news.add(fuel)
  play()
  const later=node.total
  play(2)
  assert.equal(node.total,later)
})

test('a new run begins with an empty line, and what it has to say itself is told',t=>{
  const {news,play,state,node,chain}=open(t)
  news.add(falls)
  news.add(fuel)
  chain(4)
  play()
  news.clear()
  assert.ok(!node.shown)
  chain(0)
  state.time=-PICTURE
  news.add(stairs)
  assert.deepEqual(play(20),[stairs.text])
})

test('the name of a district appears on entering it, not at the start and not at once again',t=>{
  const {news,state,play}=open(t)
  const go=(x,z,seconds)=>{
    Object.assign(state.view.eye,{x,z})
    return play(seconds).join()
  }
  assert.equal(districtAt(616,0),'Lantern Quarter')
  assert.equal(districtAt(0,0),'Breakwater')
  assert.equal(districtAt(56,-600),'Northbank')
  assert.equal(districtAt(-350,0),'')
  state.time=0
  assert.equal(go(0,0,5),'')
  assert.equal(go(-350,0,3),'')
  assert.equal(go(-616,0,5),'Ironside Docks')
  assert.equal(go(-616,0,3),'')
  // One step over the border and back is not worth a word.
  go(-616,-200,.3)
  assert.equal(go(-616,0,2),'')
  assert.equal(go(-616,-300,5),'Fort Calder')
  assert.equal(go(-616,0,2),'')
  state.time+=35
  assert.equal(go(-616,-300,2),'Fort Calder')
  news.clear()
  state.time=0
  assert.equal(go(616,0,3),'')
})
