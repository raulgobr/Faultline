import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {openPage} from './helpers/page.js'
import {createUI} from '../src/ui.js'
import {TOOLS} from '../src/game/common.js'
import {Score,DESTRUCTION,FATALITIES} from '../src/game/score.js'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {Physics} from '../src/game/physics.js'
import {Response} from '../src/game/response.js'
import {nearest,drive} from '../src/game/pilot.js'
import {Guide} from '../src/guide.js'
import {vec,rot} from '../src/game/common.js'
import {berths,QUAY} from '../src/game/vessels.js'
import {quarterAt} from '../src/game/navigation.js'
import {CENTRAL,NORTH,landAt} from '../src/game/world.js'

// The real page with the real HUD code. `play` shows one frame of a run.
function open(t,options){
  const page=openPage(t,options),$=id=>page.getElementById(id)
  const nothing=()=>{},ui=createUI({start:nothing,pause:nothing,resume:nothing,restart:nothing,menu:nothing,change:nothing,sound:nothing,
    size:()=>({width:1879,height:922})})
  const response={level:0,hp:100,label:'',pending:0,hit:0,contact:null,lastHurt:-Infinity,arena:{time:10}}
  const state={view:{eye:vec(0,60,0),q:rot(),fov:72,aspect:2},simTime:10,strikes:[],spread:0,throwState:null,meteor:null,edgeAim:false,fps:60,score:new Score('free'),
    weapon:0,cooldowns:TOOLS.map(()=>0),heat:0,overheat:0,flying:true,slow:false,holding:false,tether:false,melee:null,
    targetDistance:Infinity,target:'',cleanView:false,hidden:false,arrival:0,response,hit:0,yaw:0,height:66,speed:0,time:20,
    locked:true,firing:false,craft:null,near:null,mask:false,tip:false}
  ui.show('playing',state.score)
  const play=change=>ui.update(Object.assign(state,change))
  const read=id=>$(id).shown?$(id).textContent.replace(/\s+/g,' ').trim():''
  play({})
  return {page,$,ui,state,play,read}
}
const tank=o=>({obj:{kind:'tank'},name:'Tank',throttle:1,speed:10,hp:60,maxHp:100,...o})
const ferry=o=>({obj:{kind:'boat'},name:'Harbor ferry',throttle:1,speed:9,hp:100,maxHp:100,...o})
const taxi=o=>({obj:{kind:'cab',vehicle:true},name:'Taxi',throttle:0,speed:0,hp:80,maxHp:80,...o})

test('the prompt names the key and what it does for each kind of vehicle',t=>{
  const {play,read}=open(t)
  assert.equal(read('ride-prompt'),'')
  for(const [near,text] of [[tank(),'Z • Drive tank'],[ferry(),'Z • Take the helm'],[taxi(),'Z • Get in'],
    [{name:'Armored carrier',obj:{kind:'apc'}},'Z • Drive carrier'],[{name:'Fuel tanker',obj:{kind:'tanker',vehicle:true}},'Z • Get in'],[{name:'Container ship',obj:{}},'Z • Take the helm']]){
    play({near})
    assert.equal(read('ride-prompt'),text)
  }
  play({near:null})
  assert.equal(read('ride-prompt'),'')
})

test('no offer to get in with something in hand or while invisible, and none on top of the grab hint',t=>{
  const {play,read}=open(t)
  play({near:tank(),target:'vehicle'})
  assert.equal(read('prompt'),'E • Grab vehicle')
  assert.equal(read('ride-prompt'),'Z • Drive tank')
  play({holding:true})
  assert.equal(read('ride-prompt'),'')
  play({holding:false,hidden:true})
  assert.equal(read('ride-prompt'),'')
})

test('nobody is asked to get in while shooting',t=>{
  const {play,read}=open(t)
  play({near:tank(),firing:true,time:30})
  assert.equal(read('ride-prompt'),'')
  play({firing:false,time:31})
  assert.equal(read('ride-prompt'),'','the next shot may follow')
  play({time:32})
  assert.equal(read('ride-prompt'),'Z • Drive tank')
})

test('the way out is shown right after boarding, goes away, and comes back with the next vehicle',t=>{
  const {play,read}=open(t),first=tank()
  play({near:tank(),time:20})
  play({craft:first,near:null,target:'vehicle',time:20.1})
  assert.equal(read('ride-prompt'),'Z • Get out')
  assert.equal(read('prompt'),'')
  play({time:22})
  assert.equal(read('ride-prompt'),'Z • Get out')
  play({time:40})
  assert.equal(read('ride-prompt'),'')
  play({craft:null,time:41})
  play({craft:taxi(),time:42})
  assert.equal(read('ride-prompt'),'Z • Get out')
})

test('the panel shows name, condition and speed, in knots at sea, and leaves with the vehicle',t=>{
  const {$,play,read}=open(t)
  assert.ok(!$('craft').shown&&$('armor').shown)
  play({craft:tank()})
  assert.equal(read('craft-name'),'Tank')
  assert.equal(read('craft-speed'),'36 km/h')
  assert.equal($('craft-life').firstElementChild.style.transform,'scaleX(0.6)')
  assert.ok($('armor').shown&&!$('craft-gun').shown)
  play({craft:ferry()})
  assert.equal(read('craft-name'),'Harbor ferry')
  assert.equal(read('craft-speed'),'17 knots')
  play({craft:taxi({speed:-5,hp:16})})
  assert.equal(read('craft-speed'),'18 km/h')
  assert.ok($('craft').classList.contains('low'))
  play({craft:null})
  assert.ok(!$('craft').shown)
})

test('a gun that reloads has a gauge, a vehicle without one has none',t=>{
  const {$,play,read}=open(t)
  play({craft:tank({armed:true,reload:.25})})
  assert.ok($('craft-gun').shown)
  assert.match(read('craft-gun'),/Reloading/)
  play({craft:tank({armed:true,reload:1})})
  assert.match(read('craft-gun'),/Gun ready/)
  play({craft:taxi()})
  assert.ok(!$('craft-gun').shown)
})

test('a burst does not make the gauge say reloading, the pause after it does until it is over',t=>{
  const {play,read}=open(t),craft=tank({armed:true,gun:{ready:1}})
  play({craft})
  const says=ready=>{craft.gun.ready=ready;play({});return read('craft-ready')}
  assert.deepEqual([.85,1,.85,0,.5,.9,1,.85].map(says),
    ['Gun ready','Gun ready','Gun ready','Reloading','Reloading','Reloading','Gun ready','Gun ready'])
})

test('the tools rest while the trigger belongs to the vehicle, and its other weapon is named',t=>{
  const {$,play,read}=open(t),stowed=()=>$('loadout').classList.contains('stowed')
  play({craft:tank({armed:true})})
  assert.ok(stowed())
  assert.equal(read('also'),'E • Machine gun')
  play({time:40})
  assert.equal(read('also'),'')
  play({craft:taxi()})
  assert.ok(!stowed())
  assert.equal(read('also'),'Space • Handbrake')
  play({craft:ferry()})
  assert.equal(read('also'),'Space • Horn')
  play({craft:null})
  assert.ok(!stowed())
})

test('a real tank: the offer, the panel and the way out follow pilot.js',async t=>{
  await Physics.ready()
  const {$,play,read}=open(t),arena=new Arena('free'),player=new Player(),guide=new Guide(nearest)
  t.after(()=>arena.dispose())
  arena.response=Object.assign(new Response(arena,player),{level:6,points:1800,rng:()=>.37,reinforcements(){},hurt(){}})
  const idle={held:()=>false,consumeFire:()=>false,stickX:0,stickY:0}
  const show=time=>{
    guide.look(arena,player,time)
    play({craft:player.craft,near:guide.near,time})
  }
  const u=arena.response.deploy('tank',vec(0,1.7,0))
  player.eye.set(0,30,40)
  show(1)
  assert.equal(read('ride-prompt'),'')
  arena.time+=1
  player.eye.copy(u.p).add(vec(3.4,.4,0))
  show(2)
  assert.equal(read('ride-prompt'),'Z • Drive tank')
  player.action('KeyZ',arena,{notify(){}})
  assert.ok(player.craft&&player.craft.obj===u)
  arena.step(1/60,drive(arena,player,idle,1/60))
  show(3)
  assert.equal(read('ride-prompt'),'Z • Get out')
  assert.match(read('craft-name'),/tank/i)
  assert.match(read('craft-speed'),/^\d+ km\/h$/)
  assert.ok($('craft-gun').shown&&read('altitude')==='Driving')
  const shown=Number($('craft-life').firstElementChild.style.transform.match(/[\d.]+/)[0])
  assert.ok(Math.abs(shown-player.craft.hp/player.craft.maxHp)<=.011)
  player.action('KeyZ',arena,{notify(){}})
  show(4)
  assert.ok(!player.craft&&!$('craft').shown)
  assert.match(read('altitude'),/m$/)
})

test('the mask is named beside the flight state, and the hint gives its key',t=>{
  const {play,read}=open(t)
  assert.equal(read('mask-state'),'')
  play({tip:true})
  assert.equal(read('tip'),'N • Put on the mask')
  play({mask:true})
  assert.equal(read('tip'),'')
  assert.equal(read('mask-state'),'Mask on')
  play({mask:false,tip:false})
  assert.equal(read('mask-state'),'')
})

test('an unchanged picture writes nothing to the vehicle panel, the prompts and the mask',t=>{
  const {$,play}=open(t),nodes=['craft','ride-prompt','tip','mask-state'].map($)
  play({craft:tank({reload:.5}),mask:true,time:50})
  const before=nodes.map(n=>n.total)
  for(let i=1;i<=60;i++)play({time:50+i/60})
  // The way out disappears once, that is all.
  play({craft:tank({reload:.5}),time:51})
  const after=nodes.map(n=>n.total)
  assert.deepEqual(after.filter((_,i)=>i!==1),before.filter((_,i)=>i!==1))
  assert.ok(after[1]-before[1]<=2)
})

test('every kind of unit has a name when it is hit, also one the table does not know',t=>{
  const {play,read,state}=open(t)
  const hit=(kind,hp=50)=>{
    state.response.contact={kind,hp,maxHp:100,p:vec(0,58,-50),until:20}
    play({})
    return read('prompt')
  }
  for(const [kind,text] of Object.entries({truck:'Army truck / 50%',ambulance:'Ambulance / 50%',landing:'Landing craft / 50%',
    boat:'Boat / 50%',petrol:'Petrol station / 50%',tank:'Tank / 50%',engine:'Fire engine / 50%'}))assert.equal(hit(kind),text)
  assert.equal(hit('landing',0),'Landing craft / Destroyed')
  assert.equal(hit('barge'),'Barge / 50%')
})

test('every tool has its slot, and the page tells the new keys and its version',t=>{
  const {$,page,play}=open(t)
  const slots=$('tools').children
  assert.equal(slots.length,TOOLS.length)
  play({time:1})
  const hints=$('hints').textContent
  assert.match(hints,/N Mask/)
  assert.match(hints,/Z Drive/)
  assert.match(hints,/1–0 Equip/)
  assert.match(hints,/O Missions/)
  page.querySelectorAll('[data-command="controls"]')[0].click()
  const help=$('panel-body').textContent
  for(const text of [/Mask on \/ off\s*N/,/Get in \/ out\s*Z/,/Full speed\s*Shift/,/Handbrake \/ ship's horn\s*Space/,
    /Tanks\s*Fort Calder/,/Helicopters\s*Fort Calder/,/Jets\s*Fort Calder/,/Freighter and motorboat\s*South quay/,/Armed cutter\s*Fort Calder/,
    /Cars\s*Any street/,/Way in\s*Doors, broken windows/,/Way to the roof\s*Up the stairs/])assert.match(help,text)
  const news=page.querySelector('.fresh').textContent.replace(/\s+/g,' ')
  for(const text of ['M International airport','Meridian','Mountains','Forest fires','Animals','Reactor'])assert.ok(news.includes(text),text)
  const {version}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url)))
  const lock=JSON.parse(readFileSync(new URL('../package-lock.json',import.meta.url)))
  assert.equal(version,'0.14.0')
  assert.ok(lock.version===version&&lock.packages[''].version===version)
  assert.ok(page.querySelector('.version').textContent.includes('v'+version))
})

test('a hit shows the condition of its target only in the picture, or after a shot of the player',t=>{
  const {play,read,state}=open(t),view={eye:vec(0,2,0),q:rot(),fov:72,aspect:2}
  const hit=(p,o)=>{
    state.response.contact={kind:'tank',hp:52,maxHp:100,p,until:10.6,...o}
    play({view,strikes:[]})
    return read('prompt')
  }
  assert.equal(hit(vec(4,1,-60)),'Tank / 52%')
  // Behind him, beside the picture, too far away: rubble falls on it, not his business.
  for(const p of [vec(4,1,60),vec(150,1,-20),vec(0,1,-380)]){
    state.response.contact=null
    play({})
    assert.equal(hit(p),'')
  }
  // A shell of his own counts wherever it lands, and for as long as any other hit.
  const far=vec(30,1,-420)
  state.response.contact={kind:'tank',hp:40,maxHp:100,p:far,until:10.6}
  play({strikes:[{p:vec(31,2,-418),direct:true,time:10}]})
  assert.equal(read('prompt'),'Tank / 40%')
  play({strikes:[]})
  assert.equal(read('prompt'),'Tank / 40%')
  state.response.arena.time=10.7
  play({})
  assert.equal(read('prompt'),'')
  state.response.arena.time=10
})

test('no sight of a tool that cannot be fired from the seat',t=>{
  const {$,play}=open(t),view={eye:vec(),q:rot(),fov:72,aspect:2}
  const meteor={p:vec(0,-4,-20),distance:20,early:false,live:false},pump=TOOLS.findIndex(tool=>tool.icon==='shotgun')
  const ring=()=>$('dispersion').shown,mark=()=>$('meteor-mark').shown,cannon=()=>$('reticle').classList.contains('cannon')
  // On foot and in a car they are there, in a tank the trigger belongs to its gun.
  for(const [craft,on] of [[null,true],[taxi(),true],[tank({armed:true}),false],[null,true]]){
    play({craft,view,weapon:pump,spread:.01,meteor:null})
    assert.equal(ring(),on)
    play({weapon:4})
    assert.ok(ring()===on&&cannon()===on&&$('barrel').shown===on)
    play({weapon:3,meteor})
    assert.equal(mark(),on)
  }
})

test('a car with a siren names the key of the siren, any other car the handbrake',t=>{
  const {play,read}=open(t)
  for(const [kind,text] of [['patrol','E • Siren'],['engine','E • Siren'],['ambulance','E • Siren'],['truck','Space • Handbrake'],['cab','Space • Handbrake']]){
    play({craft:null})
    play({craft:taxi({obj:{kind,vehicle:true},speed:10})})
    assert.equal(read('also'),text,kind)
    assert.equal(read('craft-speed'),'36 km/h')
  }
})

test('blades look put away in a car, and all tools do in a tank',t=>{
  const {$,play}=open(t),slots=[...$('tools').children],has=name=>$('loadout').classList.contains(name)
  assert.deepEqual(slots.map(el=>el.classList.contains('sharp')),TOOLS.map(tool=>!!tool.reach))
  play({craft:taxi()})
  assert.ok(has('seated')&&!has('stowed'))
  play({craft:tank({armed:true})})
  assert.ok(!has('seated')&&has('stowed'))
  play({craft:null})
  assert.ok(!has('seated')&&!has('stowed'))
})

test('damage tells the HUD where the thing is that was hit',()=>{
  const arena={time:3,award(){},emit(){}},response={player:{},arena},u={kind:'tank',military:true,body:{},hp:100,maxHp:240,p:vec(7,1,-9)}
  Response.prototype.damage.call(response,u,vec(7,2,-9),20)
  assert.ok(response.contact.p===u.p&&response.contact.hp===80&&response.contact.until>3)
})

test('rubble on something out of sight does not take the place of what is being shot at',t=>{
  const {play,read,state}=open(t),view={eye:vec(0,2,0),q:rot(),fov:72,aspect:2},near=vec(0,20,-80)
  const contact=(kind,p,hp)=>({kind,hp,maxHp:100,p,until:10.6})
  state.response.contact=contact('helicopter',near,70)
  play({view})
  state.response.contact=contact('tank',vec(0,1,90),30)
  play({})
  assert.equal(read('prompt'),'Helicopter / 70%')
  // It goes with him when he turns away, and a new run starts without it.
  play({view:{...view,q:rot(0,Math.PI)}})
  assert.equal(read('prompt'),'')
  play({view})
  state.response={...state.response,contact:null,arena:{time:0}}
  play({response:state.response})
  assert.equal(read('prompt'),'')
})

test('the text of the meteor mark makes room for prompts and panels, its ring stays',t=>{
  const {$,play}=open(t),mark=$('meteor-mark'),label=mark.firstElementChild
  const view={eye:vec(),q:rot(),fov:72,aspect:2},meteor={p:vec(0,-4,-20),distance:20,early:true,live:false}
  Object.assign(label,{offsetWidth:160,offsetHeight:24})
  let read=0
  const place=(left,top)=>{
    $('prompts').getBoundingClientRect=()=>{read++;return {left,top,right:left+200,bottom:top+70,width:200,height:70}}
  }
  // The ring is 14 percent below the middle of 1879 by 922 pixels, the text above it.
  place(840,700)
  play({weapon:3,view,meteor,time:30})
  assert.ok(mark.shown&&label.style.visibility!=='hidden')
  place(840,500)
  play({near:tank(),time:31.1})
  assert.ok(mark.shown&&label.style.visibility==='hidden')
  // Turned a little, the text is beside them. Nothing is measured again for that.
  const before=read
  play({meteor:{...meteor,p:vec(9,-4,-20)},time:31.2})
  assert.ok(label.style.visibility!=='hidden'&&read===before)
})

test('tanks, ships and petrol stations are where the help page sends the player',t=>{
  const arena=new Arena('free',()=>{},false,{areas:['fort']})
  t.after(()=>arena.dispose())
  const tanks=arena.city.parked.filter(s=>s.kind==='tank')
  assert.equal(tanks.length,7)
  assert.ok(tanks.every(s=>quarterAt(s.x,s.z)?.id==='fort'))
  assert.equal(berths.length,3)
  for(const b of berths){
    if(b.kind==='cutter')assert.equal(quarterAt(b.x-10,b.z)?.id,'fort')
    else assert.ok(landAt(b.x,b.z-14)===CENTRAL&&b.z>QUAY)
  }
  assert.equal(arena.petrol.filter(s=>landAt(s.p.x,s.p.z)===CENTRAL).length,2)
  assert.equal(arena.petrol.filter(s=>landAt(s.p.x,s.p.z)===NORTH).length,1)
})

test('a touch screen has a button for the mask and one for the vehicle when there is one',t=>{
  const {page,play,read,$}=open(t,{coarse:true,width:844,height:390})
  const button=key=>page.querySelector('.touch-control[data-key="'+key+'"]')
  assert.ok(button('KeyN').shown&&!button('KeyZ').shown)
  play({near:tank()})
  assert.ok(button('KeyZ').shown)
  assert.equal(read('ride-prompt'),'Drive tank')
  play({near:null,craft:tank(),mask:true,time:30})
  assert.ok(button('KeyZ').shown&&button('KeyN').classList.contains('on'))
  play({craft:null})
  assert.ok(!button('KeyZ').shown)
  play({mask:false,tip:true})
  assert.equal($('tip').textContent,'Put on the mask')
})

test('the stats list everything that can be destroyed and everybody who can die',t=>{
  const labels=Object.values({...DESTRUCTION,...FATALITIES}).join()
  for(const name of ['Army trucks','Ambulances','Landing craft','Petrol stations','Soldiers','Paramedics'])assert.ok(labels.includes(name),name)
})
