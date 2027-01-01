import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {createUI} from '../src/ui.js'
import {jumpWords,makeCloak} from '../src/hud-cloak.js'
import {CityMap} from '../src/map.js'
import {Arena} from '../src/game/arena.js'
import {Cloak} from '../src/game/cloak.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Score} from '../src/game/score.js'
import {TOOLS,vec,rot} from '../src/game/common.js'

await Physics.ready()

// A charge in a hunt that this test controls.
function hunt({level=3,watched=true,mode='free'}={}){
  const response={level,watched},player={vanished:false},arena={time:10,score:{mode},response}
  const cloak=arena.cloak=new Cloak(arena,player)
  const hide=()=>{cloak.hide(()=>{player.vanished=false});player.vanished=true}
  const wait=seconds=>{for(let i=Math.round(seconds*60);i>0;i--){arena.time+=1/60;cloak.step(1/60)}}
  return {arena,response,player,cloak,hide,wait}
}

test('the bar is there only while the charge runs or refills, and the seconds only while they run',t=>{
  const page=openPage(t),$=id=>page.getElementById(id),{cloak,player,hide,wait}=hunt(),draw=makeCloak()
  const number=()=>$('cloak').children[2].textContent,bar=()=>$('cloak').children[1].firstElementChild.style.transform
  const frame=()=>draw(cloak),shown=()=>!$('cloak').hidden
  frame()
  assert.ok(!shown(),'the charge is full')
  hide()
  frame()
  assert.ok(shown())
  assert.deepEqual([number(),bar()],['8 s','scaleX(1.00)'])
  wait(3.5)
  frame()
  assert.deepEqual([number(),bar()],['5 s','scaleX(0.56)'])
  assert.ok(!$('phase').classList.contains('ending'))
  wait(3)
  frame()
  assert.equal(number(),'2 s')
  assert.ok($('cloak').classList.contains('ending')&&$('phase').classList.contains('ending'))
  wait(2)
  frame()
  assert.ok(!player.vanished)
  assert.equal(number(),'')
  assert.ok(shown()&&!$('cloak').classList.contains('ending')&&!$('phase').classList.contains('ending'))
  wait(20)
  frame()
  assert.equal(number(),'','how far it is, without a second number')
  assert.match(bar(),/0\.5\d/)
  const before=$('cloak').total
  frame()
  assert.equal($('cloak').total,before,'nothing is written while nothing changes')
  wait(21)
  frame()
  assert.ok(!shown())
})

test('nobody sees a bar who does not pay: unseen, without stars, in a time attack, in a city without a charge',t=>{
  const page=openPage(t),shown=()=>!page.getElementById('cloak').hidden,draw=makeCloak()
  for(const change of [{watched:false},{level:0},{mode:'rush'}]){
    const {cloak,hide,wait}=hunt(change)
    hide()
    wait(5)
    draw(cloak)
    assert.ok(!shown())
  }
  draw(undefined)
  assert.ok(!shown())
  // And when the last star goes while it still refills.
  const {cloak,response,hide,wait}=hunt()
  hide()
  wait(9)
  draw(cloak)
  assert.ok(shown())
  response.level=0
  draw(cloak)
  assert.ok(!shown())
})

test('the display of the game draws it, and the word above it stays alone',t=>{
  const page=openPage(t),$=id=>page.getElementById(id),nothing=()=>{},{arena,cloak,hide,wait}=hunt()
  const ui=createUI({start:nothing,pause:nothing,resume:nothing,restart:nothing,menu:nothing,change:nothing,sound:nothing,size:()=>({width:1879,height:922})})
  const score=new Score('free')
  const response={level:3,hp:100,label:'',hit:0,contact:null,lastHurt:-Infinity,incoming:Infinity,reason:'',reasonAt:-Infinity,unseen:Infinity,
    arena:{...arena,cloak,systems:[],haul:null,firstTarget:{active:false,line:''}}}
  ui.show('playing',score)
  hide()
  wait(1.1)
  ui.update({view:{eye:vec(0,60,0),q:rot(),fov:72,aspect:2},simTime:10,strikes:[],spread:0,throwState:null,meteor:null,edgeAim:false,fps:60,
    score,weapon:0,cooldowns:TOOLS.map(()=>0),heat:0,overheat:0,flying:true,slow:false,holding:false,tether:false,melee:null,
    targetDistance:Infinity,target:'',cleanView:false,hidden:true,arrival:0,response,hit:0,yaw:0,height:66,speed:0,time:20,
    locked:true,firing:false,craft:null,near:null,mask:false,tip:false})
  assert.ok($('cloak').shown&&$('phase').shown)
  assert.equal($('dispatch').textContent,'Invisible')
  assert.equal($('cloak').textContent.trim(),'V7 s')
})

test('the words on the map: free, paid, and not yet',()=>{
  assert.deepEqual(jumpWords(undefined),['Reappear','You are invisible while the map is open.',''])
  for(const change of [{level:0},{mode:'rush'}]){
    const {cloak,hide}=hunt(change)
    hide()
    assert.deepEqual(jumpWords(cloak),jumpWords(undefined))
  }
  const unseen=hunt({watched:false})
  unseen.hide()
  assert.deepEqual(jumpWords(unseen.cloak),['Reappear · free','Nobody sees you, and you stay invisible. The jump is free.','good'])
  const {cloak,hide,wait}=hunt()
  hide()
  cloak.open()
  wait(1.1)
  assert.deepEqual(jumpWords(cloak),['Reappear','They saw you vanish. You stay invisible for 7 s. A jump takes the whole charge.','warn'])
  wait(7.1)
  assert.deepEqual(jumpWords(cloak),['Ready in 40 s','They see you. A jump needs the full charge.','bad'])
  wait(40)
  assert.deepEqual(jumpWords(cloak),['Reappear','They see you. A jump takes the whole charge.','bad'])
  // Visible behind the map, and then they lose him: it does not claim that he is invisible.
  cloak.arena.response.watched=false
  assert.deepEqual(jumpWords(cloak),['Reappear · free','Nobody sees you. The jump is free.','good'])
  cloak.arena.response.level=0
  assert.deepEqual(jumpWords(cloak),['Reappear','',''])
})

test('the button on the map counts down, and neither a click nor a key jumps before it is ready',t=>{
  const page=openPage(t),$=id=>page.getElementById(id),arena=new Arena('free'),player=new Player(),jumps=[]
  t.after(()=>arena.dispose())
  Object.assign($('island'),{width:1200,height:1200,clientWidth:600})
  Object.assign($('radar'),{width:360,height:360})
  player.eye.set(3,66,96)
  const map=new CityMap({close(){},jump:target=>jumps.push(target)}),{arena:made,cloak,hide,wait}=hunt()
  arena.cloak=cloak
  const label=()=>$('jump-label').textContent,tone=()=>$('jump-cost').className,draw=()=>map.draw(arena,player,true)
  // V first, so the charge is not full any more when the map opens.
  hide()
  wait(1.1)
  cloak.open()
  map.show(arena,player)
  assert.deepEqual([label(),$('jump').disabled],['Ready in 47 s',true])
  assert.match($('jump-cost').textContent,/^They saw you vanish\. You stay invisible for 7 s\./)
  assert.equal(tone(),'warn')
  $('jump').click()
  $('island').ondblclick({button:0,preventDefault(){}})
  map.go()
  assert.equal(jumps.length,0)
  wait(10)
  draw()
  assert.deepEqual([label(),$('jump').disabled,tone()],['Ready in 37 s',true,'bad'])
  // Out of their sight it is free at once, as if the map had been closed and opened again.
  made.response.watched=false
  draw()
  assert.deepEqual([label(),$('jump').disabled,tone()],['Reappear · free',false,'good'])
  made.response.watched=true
  wait(37)
  draw()
  assert.deepEqual([label(),$('jump').disabled],['Reappear',false])
  $('jump').click()
  assert.equal(jumps.length,1)
})
