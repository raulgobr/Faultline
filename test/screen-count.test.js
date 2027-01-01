import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {createUI} from '../src/ui.js'
import {MOST,ORDER,shown} from '../src/hud-count.js'
import {TOOLS,vec,rot} from '../src/game/common.js'
import {Score} from '../src/game/score.js'
import {createDistricts} from '../src/game/districts.js'
import {createGoal} from '../src/game/goal.js'

// The screen while somebody plays: how much is on it, what has to wait, what it asks for.
const PARTS={sight:'reticle',fps:'fps',danger:'danger',armor:'armor',stars:'response',craft:'craft',goal:'goal',prompt:'prompts',
  news:'news',radar:'mini',tool:'loadout',rules:'rules'}
function city(eye=vec(0,2,0)){
  const arena={time:10,city:{expanded:true},areas:['docks','refinery','fort'].map(id=>({id})),systems:[],emit(kind,p,size,dir,obj){
    for(const a of this.systems)a.event?.(kind,p,size,dir,obj)
  }},player={eye}
  arena.districts=createDistricts(arena,player)
  arena.goal=createGoal(arena,player)
  arena.systems.push(arena.districts,arena.goal)
  const look=(seconds=.5)=>{arena.time+=seconds;arena.goal.step(1/60);return arena.goal.card}
  return {arena,player,look}
}
function open(t,options){
  const page=openPage(t,options),$=id=>page.getElementById(id),nothing=()=>{},{arena,player,look}=city()
  const ui=createUI({start:nothing,pause:nothing,resume:nothing,restart:nothing,menu:nothing,change:nothing,sound:nothing,
    size:()=>({width:1879,height:922})})
  const response={level:0,hp:100,label:'',hit:0,contact:null,lastHurt:-Infinity,incoming:Infinity,reason:'',reasonAt:-Infinity,unseen:Infinity,arena}
  arena.response=response
  const state={view:{eye:vec(0,60,0),q:rot(),fov:72,aspect:2},simTime:10,strikes:[],spread:0,throwState:null,meteor:null,edgeAim:false,fps:60,
    score:new Score('free'),weapon:0,cooldowns:TOOLS.map(()=>0),heat:0,overheat:0,slow:false,holding:false,prompt:null,melee:null,
    targetDistance:Infinity,cleanView:false,hidden:false,response,hit:0,yaw:0,height:66,time:20,locked:true,firing:false,craft:null,rules:''}
  ui.show('playing',state.score)
  const play=change=>ui.update(Object.assign(state,{time:state.time+.3},change))
  const read=id=>$(id).shown?$(id).textContent.replace(/\s+/g,' ').trim():''
  const parts=()=>ORDER.filter(id=>$(PARTS[id]).shown)
  return {$,ui,state,arena,response,look,play,read,parts}
}
const helicopter=()=>({obj:{kind:'helicopter'},wings:'helicopter',name:'Patrol helicopter',speed:58,height:86,hp:88,maxHp:125,
  weapons:[{name:'Rockets',ready:.6,left:6}],flares:{ready:1},lock:null,warning:''})

test('in calm moments there are five things, and no button, number or word that decides nothing',t=>{
  const {$,look,play,read,parts}=open(t)
  look()
  play()
  assert.deepEqual(parts(),['sight','fps','goal','radar','tool'])
  // All seven tools stand there for two seconds after a change, and then only the one in hand.
  assert.ok($('tools').shown)
  for(let i=0;i<7;i++)play()
  assert.ok(!$('tools').shown)
  assert.equal(read('tool'),'Impulse')
  assert.ok(!$('pause-btn').shown&&!$('capture-btn').shown)
  const touch=open(t,{coarse:true,width:844,height:390})
  for(let i=0;i<9;i++)touch.play()
  assert.ok(touch.$('pause-btn').shown&&touch.$('capture-btn').shown&&touch.$('tools').shown)
})

test('however much happens at once, there are never more than ten things, and the least important waits',t=>{
  const all=Object.fromEntries(ORDER.map(id=>[id,true]))
  assert.deepEqual(shown(all),ORDER.slice(0,MOST))
  for(let n=0;n<2**ORDER.length;n++){
    const wants=Object.fromEntries(ORDER.map((id,i)=>[id,!!(n>>i&1)])),list=shown(wants)
    if(list.length>MOST||list.length<MOST&&ORDER.some(id=>wants[id]&&!list.includes(id)))assert.fail(String(n))
  }
  const {ui,arena,response,look,play,parts}=open(t)
  look()
  play()
  arena.haul={hunted:true,worth:4210,factor:1.75,last:null}
  arena.systems.push({name:'flood',hud:()=>({id:'flood',title:'FLOOD WAVE',tone:'bad',timer:8})})
  Object.assign(response,{level:5,hp:61,contact:{kind:'tank',hp:50,maxHp:100,p:vec(0,58,-50),until:99}})
  ui.banner({text:'TORNADO',sub:'It comes from the north',tone:'bad'})
  play({craft:helicopter(),rules:'Nothing hurts you',score:new Score('sandbox')})
  assert.deepEqual(parts(),ORDER.slice(0,MOST))
  play({craft:null,score:new Score('free')})
  assert.deepEqual(parts(),ORDER.filter(id=>id!=='craft'&&id!=='rules'))
})

test('the goal is the last act, then an operation, then the first target, then the district nearby',()=>{
  const {arena,player,look}=city(),{districts}=arena,docks=districts.of('docks')
  player.eye.set((docks.box.left+docks.box.right)/2,2,(docks.box.top+docks.box.bottom)/2)
  let card=look()
  assert.equal(card.title,'Ironside Docks')
  assert.equal(card.text,'Cut 2 more lines. Hit the gantry cranes at the quay.')
  assert.ok(card.lamps===docks.lines)
  districts.cut('docks','power')
  assert.match(look(.02).text,/^Cut 1 more line\. /)
  // A district that falls is told for some seconds. Then the nearest one that still stands is next.
  districts.cut('docks','roads')
  card=look(.02)
  assert.equal(card.title+': '+card.text,'Ironside Docks: Fallen. 1 of 5 down.')
  card=look(7)
  assert.ok(card.title!=='Ironside Docks'&&/^Cut \d more lines?\. Hit /.test(card.text))
  const marks=[]
  arena.goal.marks((p,text)=>marks.push(text))
  assert.deepEqual(marks,[card.title],'he is not there yet')
  arena.firstTarget={active:true,line:'Two shots at the ring'}
  assert.equal(look().text,'Two shots at the ring')
  arena.missions={run:{mission:{district:'fort'}},hud:()=>({id:'mission',title:'Out of the fort',text:'Break the gate',bar:.5,tone:'info'})}
  card=look()
  assert.ok(card.title==='Out of the fort'&&card.bar===.5&&card.lamps===districts.of('fort').lines)
  arena.ending={state:'act'}
  arena.boss={alive:true,hp:700,maxHp:1400,p:vec(),guns:{vents:0},broken:0,box:null}
  card=look()
  assert.ok(card.title==='Goliath'&&/tower on his head/.test(card.text)&&card.bar===.5)
})

test('a lamp burns as long as its line works, and a dead one is another lamp than a cut one',t=>{
  const {$,arena,look,play}=open(t),lamps=()=>[...$('lamps').children].map(lamp=>lamp.dataset.line+' '+lamp.dataset.state)
  look()
  play()
  assert.deepEqual(lamps(),['power on','water on','fuel on','roads on','command on'])
  arena.districts.cut('central','water')
  arena.districts.cut('central','fuel',null,true)
  look(.02)
  play()
  assert.deepEqual(lamps(),['power on','water cut','fuel dead','roads on','command on'])
  assert.equal($('lamps').getAttribute('aria-label'),'Power works, Water is cut, Fuel is dead, Roads works, Command works')
  arena.districts.mend('central','water')
  look(.02)
  play()
  assert.equal(lamps()[1],'water on')
})

test('one card, for the nearest danger, and none for what only reports',t=>{
  const {$,arena,response,play,read}=open(t)
  const card=()=>$('danger').shown?[0,2].map(i=>$('danger').children[i].textContent).join(': '):''
  const say=(...cards)=>{
    arena.systems=cards.map(({name,active,...card})=>({name:name??card.id,active,hud:()=>card}))
    play()
    return card()
  }
  const flood={id:'flood',title:'FLOOD WAVE',text:'80 m away',tone:'bad',timer:9},boss={id:'boss',title:'Goliath',text:'Aim for the knees',tone:'bad'}
  assert.equal(say(boss,flood),'FLOOD WAVE: 80 m away')
  for(const quiet of [{id:'train',title:'Loop Line',text:'Next stop: Harbor',tone:'info'},{id:'mission',title:'Tank farm',tone:'bad'},
    {id:'refinery',title:'REFINERY FIRE',tone:'bad'},{...flood,tone:'good'},{id:'disaster',name:'disasters',active:{kind:'quake'},title:'EARTHQUAKE',tone:'bad'}])
    assert.equal(say(quiet),'',quiet.title)
  response.incoming=318
  assert.equal(say(flood),'Missile 320 m: Hold X and shoot it down.')
  // Whoever flies has that on his own panel, with the flares.
  play({craft:helicopter()})
  assert.equal(card(),'FLOOD WAVE: 80 m away')
  assert.equal(read('craft-warning'),'Missile 318 m • F flares')
  // In the last act the goal itself is about him.
  response.incoming=Infinity
  play({craft:null})
  arena.goal={about:'act',card:null}
  assert.equal(say(boss),'')
  assert.ok(!$('danger').shown)
})

test('a key goes through the four blades of its slot, and the tool in hand tells its heat and its charges',t=>{
  const {$,arena,play,read}=open(t),slot=()=>$('tools').children.findIndex(el=>el.getAttribute('aria-pressed')==='true')+1
  const gauge=()=>$('tool-gauge').shown&&$('tool-gauge').dataset.tone+' '+$('tool-gauge').firstElementChild.style.transform
  assert.equal($('tools').children.length,7)
  for(const [weapon,name] of [[5,'Katana'],[6,'Chainsaw'],[8,'Pump shotgun']]){
    play({weapon})
    assert.ok(slot()===6&&read('tool-name')===name&&$('tools').shown)
  }
  play({weapon:1,cutterHeat:.5,cutterHot:false})
  assert.equal(gauge(),'heat scaleX(0.5)')
  play({cutterHot:true})
  assert.equal(gauge(),'hot scaleX(0.5)')
  arena.charges={list:[1,2],limit:6}
  play({weapon:9})
  assert.ok(slot()===7&&read('tool-count')==='4 left'&&!gauge())
})

test('one line under the crosshair: what blocks the throw, what the shot has done, or what E does',t=>{
  const {$,response,play,read}=open(t),prompt={text:'Get in',act(){}}
  const line=()=>($('prompt-key').shown?read('prompt-key')+' ':'')+read('prompt-text')
  play({prompt})
  assert.equal(line(),'E Get in')
  response.contact={kind:'tank',hp:52,maxHp:100,p:vec(0,58,-50),until:99}
  play()
  assert.equal(line(),'Tank / 52%')
  play({holding:true,prompt:{text:'Throw'}})
  assert.equal(line(),'E Throw')
  play({throwState:'blocked'})
  assert.equal(line(),'No room to throw')
  response.contact=null
  play({holding:false,throwState:null,prompt:{text:''}})
  assert.ok(!$('prompts').shown)
  // Slow motion is a store, so its ring is there only while it empties.
  assert.ok(!$('slow').shown)
  play({slow:true,slowLeft:3,slowMost:6})
  assert.ok($('slow').shown&&$('slow-arc').getAttribute('stroke-dasharray')==='50 100')
})
