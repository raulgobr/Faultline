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
import {alight,board,drive} from '../src/game/pilot.js'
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
    weapon:0,cooldowns:TOOLS.map(()=>0),heat:0,overheat:0,slow:false,holding:false,prompt:null,melee:null,
    targetDistance:Infinity,cleanView:false,hidden:false,response,hit:0,yaw:0,height:66,time:20,locked:true,firing:false,craft:null}
  ui.show('playing',state.score)
  const play=change=>ui.update(Object.assign(state,change))
  const read=id=>$(id).shown?$(id).textContent.replace(/\s+/g,' ').trim():''
  play({})
  return {page,$,ui,state,play,read}
}
const tank=o=>({obj:{kind:'tank'},name:'Tank',throttle:1,speed:10,hp:60,maxHp:100,...o})
const ferry=o=>({obj:{kind:'boat'},name:'Harbor ferry',throttle:1,speed:9,hp:100,maxHp:100,...o})
const taxi=o=>({obj:{kind:'cab',vehicle:true},name:'Taxi',throttle:0,speed:0,hp:80,maxHp:80,...o})

test('the panel shows name, condition and speed, in knots at sea, and leaves with the vehicle',t=>{
  const {$,play,read}=open(t)
  assert.ok(!$('craft').shown)
  play({craft:tank()})
  assert.equal(read('craft-name'),'Tank')
  assert.equal(read('craft-speed'),'36 km/h')
  assert.equal($('craft-life').firstElementChild.style.transform,'scaleX(0.6)')
  assert.ok(!$('craft-gun').shown)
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

test('a real tank: the panel follows pilot.js, and the tools rest while the trigger belongs to its gun',async t=>{
  await Physics.ready()
  const {$,play,read}=open(t),arena=new Arena('free'),player=new Player()
  t.after(()=>arena.dispose())
  arena.response=Object.assign(new Response(arena,player),{level:6,points:1800,rng:()=>.37,reinforcements(){},hurt(){}})
  const idle={held:()=>false,consumeFire:()=>false,stickX:0,stickY:0}
  const u=arena.response.deploy('tank',vec(0,1.7,0))
  arena.time+=1
  player.eye.copy(u.p).add(vec(3.4,.4,0))
  play({craft:player.craft,time:2})
  assert.ok(!$('craft').shown&&$('loadout').shown)
  board(arena,player)
  assert.ok(player.craft&&player.craft.obj===u)
  arena.step(1/60,drive(arena,player,idle,1/60))
  play({craft:player.craft,time:3})
  assert.match(read('craft-name'),/tank/i)
  assert.match(read('craft-speed'),/^\d+ km\/h$/)
  assert.ok($('craft-gun').shown&&!$('loadout').shown)
  const shown=Number($('craft-life').firstElementChild.style.transform.match(/[\d.]+/)[0])
  assert.ok(Math.abs(shown-player.craft.hp/player.craft.maxHp)<=.011)
  alight(arena,player)
  play({craft:player.craft,time:4})
  assert.ok(!player.craft&&!$('craft').shown&&$('loadout').shown)
})

test('an unchanged picture writes nothing to the page',t=>{
  const {page,play,state}=open(t),hud=page.getElementById('hud')
  Object.assign(state.response,{level:3,hp:70})
  state.response.arena.haul={hunted:true,worth:900,factor:1.5,last:null}
  play({craft:taxi(),prompt:{text:'Get out'},slow:true,slowLeft:3,slowMost:6,time:50})
  // The number of the haul arrives, and the row of the tools goes.
  for(let i=1;i<=180;i++)play({time:50+i/60})
  const before=hud.total
  for(let i=1;i<=60;i++)play({time:53+i/60})
  assert.equal(hud.total,before)
})

test('every kind of unit has a name when it is hit, also one the table does not know',t=>{
  const {play,read,state}=open(t)
  const hit=(kind,hp=50)=>{
    state.response.contact={kind,hp,maxHp:100,p:vec(0,58,-50),until:20}
    play({})
    return read('prompt-text')
  }
  for(const [kind,text] of Object.entries({truck:'Army truck / 50%',ambulance:'Ambulance / 50%',landing:'Landing craft / 50%',
    boat:'Boat / 50%',petrol:'Petrol station / 50%',tank:'Tank / 50%',engine:'Fire engine / 50%'}))assert.equal(hit(kind),text)
  assert.equal(hit('landing',0),'Landing craft / Destroyed')
  assert.equal(hit('barge'),'Barge / 50%')
})

test('the page tells its version',t=>{
  const {page}=open(t),{version}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url)))
  const lock=JSON.parse(readFileSync(new URL('../package-lock.json',import.meta.url)))
  assert.ok(lock.version===version&&lock.packages[''].version===version)
  assert.ok(page.querySelector('.version').textContent.includes('v'+version))
})

test('a hit shows the condition of its target only in the picture, or after a shot of the player',t=>{
  const {play,read,state}=open(t),view={eye:vec(0,2,0),q:rot(),fov:72,aspect:2}
  const hit=(p,o)=>{
    state.response.contact={kind:'tank',hp:52,maxHp:100,p,until:10.6,...o}
    play({view,strikes:[]})
    return read('prompt-text')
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
  assert.equal(read('prompt-text'),'Tank / 40%')
  play({strikes:[]})
  assert.equal(read('prompt-text'),'Tank / 40%')
  state.response.arena.time=10.7
  play({})
  assert.equal(read('prompt-text'),'')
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
    assert.ok(ring()===on&&cannon()===on)
    play({weapon:3,meteor})
    assert.equal(mark(),on)
  }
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
  assert.equal(read('prompt-text'),'Helicopter / 70%')
  // It goes with him when he turns away, and a new run starts without it.
  play({view:{...view,q:rot(0,Math.PI)}})
  assert.equal(read('prompt-text'),'')
  play({view})
  state.response={...state.response,contact:null,arena:{time:0}}
  play({response:state.response})
  assert.equal(read('prompt-text'),'')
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
  play({prompt:{text:'Get in'},time:31.1})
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

test('a touch screen has a second trigger only while it has something to do',t=>{
  const {page,play,read,$,state}=open(t,{coarse:true,width:844,height:390})
  const button=key=>page.querySelector('.touch-control[data-key="'+key+'"]')
  assert.ok(button('KeyE').shown&&!button('Second').shown)
  play({prompt:{text:'Get in'}})
  assert.equal(read('prompt'),'Get in','no key is named')
  play({prompt:null,craft:tank()})
  assert.ok(button('Second').shown)
  state.response.arena.charges={list:[],limit:6}
  play({craft:null,weapon:9})
  assert.ok(!button('Second').shown)
  state.response.arena.charges.list.push({})
  play({})
  assert.ok(button('Second').shown)
})

test('the stats list everything that can be destroyed and everybody who can die',t=>{
  const labels=Object.values({...DESTRUCTION,...FATALITIES}).join()
  for(const name of ['Army trucks','Ambulances','Landing craft','Petrol stations','Soldiers','Paramedics'])assert.ok(labels.includes(name),name)
})
