import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {createUI} from '../src/ui.js'
import {districts} from '../src/help.js'
import {TOOLS,vec,rot} from '../src/game/common.js'
import {Score} from '../src/game/score.js'
import {AUTO,choices,looks} from '../src/game/looks.js'
import {prefsKey} from '../src/game/settings.js'
import {loadArms} from '../src/game/pilot-air-arms.js'
import {AREAS} from '../src/game/world.js'

// The HUD of 0.11 on the real page: aircraft, seven stars, ten tools, the names of
// the keys, cards of the systems, and what the menus have to offer.
function open(t,options){
  const page=openPage(t,options),$=id=>page.getElementById(id),nothing=()=>{}
  const ui=createUI({start:nothing,pause:nothing,resume:nothing,restart:nothing,menu:nothing,change:nothing,sound:nothing,
    size:()=>({width:1879,height:922})})
  const response={level:0,hp:100,label:'',pending:0,hit:0,contact:null,lastHurt:-Infinity,incoming:Infinity,arena:{time:10,systems:[]}}
  const state={view:{eye:vec(0,60,0),q:rot(),fov:72,aspect:2},simTime:10,strikes:[],spread:0,throwState:null,meteor:null,edgeAim:false,fps:60,
    score:new Score('free'),weapon:0,cooldowns:TOOLS.map(()=>0),heat:0,overheat:0,flying:true,slow:false,holding:false,tether:false,melee:null,
    targetDistance:Infinity,target:'',cleanView:false,hidden:false,arrival:0,response,hit:0,yaw:0,height:66,speed:0,time:20,
    locked:true,firing:false,craft:null,near:null,mask:false,tip:false}
  ui.show('playing',state.score)
  const play=change=>ui.update(Object.assign(state,change))
  const read=id=>$(id).shown?$(id).textContent.replace(/\s+/g,' ').trim():''
  play({})
  return {page,$,ui,state,response,play,read}
}
const helicopter=o=>({obj:{kind:'helicopter'},wings:'helicopter',name:'Patrol helicopter',speed:50,height:86.4,hp:90,maxHp:100,armed:true,
  weapons:[{name:'Rockets',ready:.5,left:6},{name:'Nose gun',ready:1}],flares:{ready:1},lock:null,warning:'',...o})
const jet=o=>({obj:{kind:'fighter'},wings:'jet',name:'F-16',speed:200,height:412,hp:90,maxHp:100,armed:true,
  weapons:[{name:'Cannon',ready:1},{name:'Bombs',ready:1,left:0},{name:'Missiles',ready:1,left:2}],flares:{ready:.3},lock:{ready:.4},warning:'',...o})
// The rows of the weapons that can be seen: key, name, what is left.
const rows=$=>[...$('craft-weapons').children].filter(node=>node.shown).map(node=>[...node.children].slice(0,3).map(n=>n.textContent).join('|'))

test('the panel of a helicopter shows speed, height, both weapons and the flares with their keys',t=>{
  const {$,play,read}=open(t)
  play({near:helicopter()})
  assert.equal(read('ride-prompt'),'Z • Fly helicopter')
  play({near:null,craft:helicopter()})
  assert.equal(read('altitude'),'Flying')
  assert.equal(read('craft-speed'),'180 km/h')
  assert.equal(read('craft-height'),'86 m high')
  assert.deepEqual(rows($),['Click|Rockets|6','E|Nose gun|','F|Flares|'])
  assert.equal($('craft-weapons').children[0].lastElementChild.firstElementChild.style.transform,'scaleX(0.5)')
  assert.equal(read('also'),'Space • Rise C • Sink')
  assert.ok(!$('craft-gun').shown&&!$('craft-warning').shown)
})

test('what the real aircraft carry fills the panel',t=>{
  const {$,play}=open(t)
  for(const [make,names] of [[helicopter,['Rockets','Nose gun','Flares']],[jet,['Cannon','Bombs','Missiles','Flares']]]){
    const craft=make()
    loadArms(craft)
    play({craft})
    assert.deepEqual(rows($).map(row=>row.split('|')[1]),names)
    assert.ok(craft.weapons.every((w,i)=>rows($)[i].endsWith('|'+(w.left??''))))
  }
})

test('a jet has three weapons, an empty one looks empty, and the lock is named',t=>{
  const {$,play}=open(t),craft=jet(),row=i=>$('craft-weapons').children[i]
  play({near:{obj:{kind:'fighter'},name:'F-16'}})
  play({near:null,craft})
  assert.deepEqual(rows($),['Click|Cannon|','E|Bombs|0','Click|Missiles aiming|2','F|Flares|'])
  assert.ok(row(1).classList.contains('empty')&&row(1).lastElementChild.firstElementChild.style.transform==='scaleX(0)')
  assert.ok(!row(2).classList.contains('locked'))
  craft.lock.ready=1
  play({})
  assert.ok(row(2).classList.contains('locked')&&row(2).textContent.includes('Missiles locked'))
  craft.lock=null
  play({})
  assert.equal(rows($)[2],'Click|Missiles|2')
})

test('a missile on its way comes before any other warning in the air, and a tank has none of this',t=>{
  const {$,play,read,response}=open(t)
  play({craft:jet({warning:'Stall'})})
  assert.equal(read('craft-warning'),'Stall')
  response.incoming=319.6
  play({})
  assert.equal(read('craft-warning'),'Missile 320 m • F flares')
  response.incoming=Infinity
  play({craft:helicopter()})
  assert.equal(read('craft-warning'),'')
  response.incoming=100
  play({craft:{obj:{kind:'tank'},name:'Tank',speed:3,hp:50,maxHp:100,armed:true,reload:1}})
  assert.ok(!$('craft-warning').shown&&!$('craft-weapons').shown&&!$('craft-height').shown&&$('craft-gun').shown)
})

test('an aircraft that does not tell everything yet still has a panel',t=>{
  const {$,play,read}=open(t)
  play({craft:{obj:{kind:'helicopter'},name:'Helicopter',speed:0,hp:10,maxHp:100},height:12})
  assert.equal(read('craft-height'),'12 m high')
  assert.deepEqual(rows($),[])
  assert.equal(read('craft-warning'),'')
})

test('seven stars, and the seventh is lit',t=>{
  const {$,play,response}=open(t),lit=()=>[...$('stars').children].filter(star=>star.classList.contains('on')).length
  assert.equal($('stars').children.length,7)
  response.level=7
  play({})
  assert.equal(lit(),7)
  assert.equal($('response').getAttribute('aria-label'),'Wanted level 7 of 7')
  response.level=2
  play({})
  assert.equal(lit(),2)
})

test('the tenth tool lies on the key 0 and tells how many charges are left',t=>{
  const {$,play,response}=open(t),slot=$('tools').children[9]
  assert.equal(slot.dataset.key,'Digit0')
  assert.equal(slot.getAttribute('aria-keyshortcuts'),'0')
  assert.equal(slot.querySelector('.key').textContent,'0')
  response.arena.charges={list:[1,2,3,4],limit:6}
  play({weapon:9})
  assert.equal(slot.lastElementChild.textContent,'2')
  response.arena.charges.list.length=6
  play({})
  assert.equal(slot.lastElementChild.textContent,'0')
})

test('prompts, panel and page name the buttons of a gamepad while it is in use, then the keys again',t=>{
  const {$,page,play,read}=open(t),names={KeyE:'LT',KeyZ:'X',KeyN:'D-pad ←',KeyM:'Back',Fire:'RT',KeyC:'B',KeyF:'LB'}
  const pad=code=>names[code]??code.replace(/^Key/,''),map=()=>page.querySelectorAll('kbd').find?.(n=>n.dataset.code==='KeyM').textContent
  play({label:pad,target:'vehicle',near:helicopter(),tip:true})
  assert.equal(read('prompt'),'LT • Grab vehicle')
  assert.equal(read('ride-prompt'),'X • Fly helicopter')
  assert.equal(read('news'),'D-pad ← Put on the mask')
  assert.equal(map(),'Back')
  play({craft:helicopter(),near:null,target:'',tip:false})
  assert.equal(rows($)[0],'RT|Rockets|6')
  assert.equal(rows($)[2],'LB|Flares|')
  play({craft:jet()})
  assert.equal(rows($)[3],'LB|Flares|')
  play({craft:null,near:helicopter(),target:'vehicle',label:undefined})
  assert.equal(read('prompt'),'E • Grab vehicle')
  assert.equal(map(),'M')
})

test('cards of the systems reach the screen, and the small print of the sandbox switches too',t=>{
  const {$,play,read,response}=open(t)
  response.arena.systems=[{hud:()=>({id:'flood',title:'Flood wave',tone:'bad',timer:20})}]
  play({time:21,rules:'No police · Moon gravity'})
  assert.equal(read('cards'),'Flood wave0:20')
  assert.equal(read('rules'),'No police · Moon gravity')
  play({time:22,rules:''})
  assert.equal(read('rules'),'')
})

test('news goes with the HUD in a clean picture, and with the city when a new run begins',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {$,ui,play}=open(t)
  ui.banner({text:'Mission complete',tone:'good'})
  play({time:30})
  assert.ok($('news').shown)
  play({time:30.1,cleanView:true})
  play({time:30.2,cleanView:false})
  assert.ok(!$('news').shown)
  ui.banner({text:'Old news'})
  const score=new Score('free')
  ui.show('playing',score)
  play({score,time:0})
  assert.ok(!$('news').shown)
})

test('H takes the display away and says how it comes back, and nothing else is told meanwhile',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {$,ui,play,read}=open(t)
  play({time:40})
  assert.ok($('hud').shown&&!$('news').shown)
  play({time:40.1,cleanView:true})
  assert.ok(!$('hud').shown&&$('news').shown)
  assert.match(read('news'),/Press H/)
  ui.banner({text:'Tower about to fall',tone:'bad'})
  play({time:40.2,cleanView:true})
  assert.match(read('news'),/Press H/,'it stays for more than one frame, whatever happens')
  ui.notify('No vehicle in reach')
  play({time:40.3,cleanView:true})
  assert.ok(!$('news').shown)
  play({time:41,cleanView:false})
  assert.ok($('hud').shown)
  assert.equal(read('news'),'Tower about to fall','still news')
  play({time:42,cleanView:true})
  play({time:42.1,cleanView:false})
  assert.ok(!$('news').shown,'the line goes with the key')
})

test('the pictures that a city draws behind the title page tell nothing there',t=>{
  const {$,ui,play,read,state,response}=open(t)
  ui.show('menu')
  ui.practise(true)
  response.arena.firstTarget={active:true,line:'Two shots bring down the marked tower'}
  play({time:20.5})
  assert.ok(!$('news').shown)
  ui.practise(false)
  assert.ok(!$('news').shown)
  ui.show('playing',state.score)
  play({time:21})
  assert.equal(read('news'),'Click Two shots bring down the marked tower')
})

test('a page takes the answer away, and what was being read in the run comes back with it',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {ui,play,read,state}=open(t)
  ui.banner({text:'Cinder Point burns',sub:'Half as many tanks come, and late'})
  play({time:20.1})
  ui.notify('Clear daylight')
  assert.equal(read('news'),'Clear daylight')
  ui.show('pause',state.score)
  assert.equal(read('news'),'')
  ui.notify('Fullscreen unavailable')
  assert.equal(read('news'),'Fullscreen unavailable')
  ui.show('playing',state.score)
  play({time:20.2})
  assert.equal(read('news'),'Cinder Point burns Half as many tanks come, and late')
})

test('an easier run sets no record',t=>{
  const {$,ui}=open(t),easy=Object.assign(new Score('rush'),{total:5000,eased:true}),fair=Object.assign(new Score('rush'),{total:4000})
  const record=score=>{
    ui.show('end',score)
    return $('end').textContent.match(/new (personal )?best/i)!==null
  }
  assert.equal(record(easy),false)
  assert.equal(record(fair),true)
})

test('the settings have five looks and the one that changes, the music and the gamepad, and setLook takes one of them',t=>{
  // The message about the new look would go away after the page has.
  t.mock.timers.enable({apis:['setTimeout']})
  const {page,ui}=open(t)
  ui.show('menu')
  page.querySelectorAll('[data-command="settings"]')[0].click()
  const text=page.getElementById('panel-body').textContent
  for(const {name} of choices)assert.ok(text.includes(name),name)
  assert.ok(looks.length===5&&choices.length===6)
  assert.match(text,/Music/)
  assert.match(text,/Gamepad vibration/)
  ui.setLook('storm')
  assert.equal(ui.settings.look,'storm')
  ui.setLook('nowhere')
  assert.equal(ui.settings.look,looks[0].id)
})

test('the key for the light goes through all six, and after the last fixed one it changes by itself again',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {ui}=open(t),turn=()=>{ui.cycleLighting();return ui.settings.look}
  assert.equal(ui.settings.look,AUTO)
  assert.deepEqual(choices.map(turn),choices.map(a=>a.id))
  // The simple graphics know fewer of them, and the one that changes as well.
  ui.useCompatibility()
  assert.deepEqual([1,2,3,4].map(turn),['day','night','storm',AUTO])
})

test('menu and pause share the saved difficulty and show the current pursuit limits',t=>{
  const {$,ui,read}=open(t),panel=$('panel')
  const settings=screen=>{
    ui.show(screen)
    $(screen).querySelector('[data-command="settings"]').click()
    return panel.querySelector('select[name="difficulty"]')
  }
  const choose=(control,value)=>panel.send('input',{target:{name:control.getAttribute('name'),type:'select-one',value}})
  const saved=()=>JSON.parse(localStorage.getItem(prefsKey)).difficulty
  const menu=settings('menu')
  assert.equal(menu.getAttribute('aria-describedby'),'difficulty-limits')
  assert.deepEqual(menu.options.map(option=>option.textContent),['Easy','Medium','Hard'])
  assert.equal(menu.querySelector('[selected]').getAttribute('value'),'easy')
  assert.match(read('difficulty-limits'),/2 police cars, 3 tanks and 2 F-16s/)
  choose(menu,'medium')
  assert.equal(saved(),'medium')
  assert.match(read('difficulty-limits'),/3 police cars, 4 tanks and 3 F-16s/)
  ui.useCompatibility()
  const paused=settings('pause')
  assert.equal(paused.querySelector('[selected]').getAttribute('value'),'medium')
  choose(paused,'hard')
  assert.equal(saved(),'hard')
  assert.match(read('difficulty-limits'),/4 police cars, 5 tanks and 4 F-16s/)
  panel.send('click',{target:$('defaults')})
  assert.equal(saved(),'easy')
  assert.match(read('difficulty-limits'),/2 police cars, 3 tanks and 2 F-16s/)
})

test('the help names every district, the rule of the haul, the keys and the gamepad',t=>{
  const {page,ui}=open(t)
  ui.show('menu')
  page.querySelectorAll('[data-command="controls"]')[0].click()
  const text=page.getElementById('panel-body').textContent
  const side=({left,right,top,bottom})=>{
    const x=left+right,z=top+bottom,far=Math.max(Math.abs(x),Math.abs(z))/3
    return (z<-far?'north':z>far?'south':'')+(x<-far?'west':x>far?'east':'')
  }
  const real=Object.values(AREAS).map(area=>area.name+' '+side(area)).sort()
  assert.deepEqual(districts.map(([,name,at])=>name+' '+at).sort(),real)
  assert.match(text,/Airport\s*Breakwater Field, south/)
  for(const part of [/Each further star\s*\+25% for all of it/,/Armor broken\s*Half of it is lost/,/Haul truck, bulldozer\s*Greyrock Quarry/,/25 seconds to get 400 m away/,/W is faster, S slower/])assert.match(text,part)
  for(const part of [/Missions\s*O/,/Upgrades\s*I/,/Sandbox and disasters\s*U/,/Demolition charges\s*0/,/Set them off\s*Y/,/Fly a helicopter or a jet\s*Z/,/Select weapon or power\s*1–0/,/Nose gun\s*E/,/Bombs\s*E/,/Fire\s*RT/,/Flares in an aircraft\s*LBRB/,
    /0 Demolition charges/,/Helicopters\s*Fort Calder helipads/,/Jets\s*Fort Calder airstrip/,/Armed cutter\s*Fort Calder east quay/,
    /Vehicles to drive.*Street, then Reappear.*Press Z to board/,/Incoming missiles come first/,/Hold X to stay on your target/])assert.match(text,part)
})
