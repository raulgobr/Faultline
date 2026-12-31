import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {flightRun} from './helpers/flight.js'
import {bossRun} from './helpers/boss.js'
import {createUI} from '../src/ui.js'
import {listen} from '../src/map-input.js'
import {Choices,createRules} from '../src/game/rules.js'
import {Missions} from '../src/game/missions.js'
import {missionOf} from '../src/game/missions-list.js'
import {defaults,restore} from '../src/game/settings.js'
import {vec} from '../src/game/common.js'

// What a review of menus, map, console, rules and missions has found: each of these
// happened to somebody who used two things at once.
const choices=()=>new Choices({getItem:()=>null,setItem(){}})

test('the shoulder buttons of a gamepad do nothing in a menu that has no pages',t=>{
  const page=openPage(t),model=Object.getPrototypeOf(page.body),before=model.getBoundingClientRect
  t.after(()=>{model.getBoundingClientRect=before})
  model.getBoundingClientRect=function(){
    const top=30*page.querySelectorAll('button,input,select').indexOf(this),size=this.shown?20:0
    return {left:0,right:size,top,bottom:top+size,width:size,height:size}
  }
  const nothing=()=>{},names=['start','pause','resume','restart','menu','change','page','sound']
  const ui=createUI({...Object.fromEntries(names.map(name=>[name,nothing])),size:()=>({width:1879,height:922})})
  for(const screen of ['menu','pause']){
    ui.show(screen)
    ui.navigate('down')
    const chosen=page.activeElement
    assert.ok(chosen.dataset.command,screen)
    ui.navigate('next')
    ui.navigate('previous')
    assert.ok(page.activeElement===chosen,screen)
  }
})

test('help from the sandbox spoils the mission it was called in, not the one after it',t=>{
  const arena={missions:{run:{}}},rules=createRules(arena,{},choices())
  t.after(()=>rules.dispose())
  rules.step()
  assert.equal(rules.easier,false)
  rules.help()
  rules.step()
  assert.equal(rules.easier,true)
  // The console starts the next one while this one still runs.
  arena.missions.run={}
  rules.step()
  assert.equal(rules.easier,false)
})

test('a disaster that is still raging when a mission begins may do its work, so there is no medal',t=>{
  for(const raging of [{disasters:{active:{kind:'tornado'}}},{flood:{active:true}}]){
    const arena={missions:{run:null},...raging},rules=createRules(arena,{},choices())
    t.after(()=>rules.dispose())
    rules.step()
    arena.missions.run={}
    rules.step()
    assert.equal(rules.easier,true,Object.keys(raging)[0])
  }
})

test('a mission sends the Goliath of the sandbox home, since it brings enemies of its own',t=>{
  const run=bossRun(t,{level:0}),{arena,player,boss}=run,missions=arena.missions=new Missions(arena,player)
  assert.ok(boss.summon()&&boss.stays)
  assert.ok(missions.begin(missionOf('rings')))
  assert.ok(!boss.stays&&boss.alive)
})

test('a hostile record of the settings does not keep the game from starting',()=>{
  assert.deepEqual(restore(JSON.parse('{"__proto__":{},"constructor":1,"volume":0.3}')),{...defaults,volume:.3})
})

test('a map that was closed in the middle of a drag does not stick to the mouse, and hears the next click',t=>{
  openPage(t)
  const canvas={getBoundingClientRect:()=>({left:0,top:0,width:600,height:600})},picks=[]
  const chart={visible:true,view:{x:0,z:0,r:300},moved(){},pick:u=>picks.push(u)}
  listen(chart,canvas,()=>null)
  const at=(clientX,buttons)=>({pointerId:1,button:0,buttons,detail:1,currentTarget:canvas,clientX,clientY:300})
  canvas.onpointerdown(at(300,1))
  canvas.onpointermove(at(240,1))
  const {x}=chart.view
  assert.notEqual(x,0)
  // M closes it. From then on the mouse belongs to the city, and that is where the button
  // comes up. Later the map is opened again.
  canvas.onpointermove(at(400,0))
  assert.equal(chart.view.x,x)
  canvas.onpointerdown(at(420,1))
  canvas.onpointerup(at(420,0))
  canvas.onclick(at(420,0))
  assert.deepEqual(picks,[.7])
})

test('a mission that starts out of a flying helicopter begins in the air and stays there',t=>{
  const run=flightRun(t),{arena,player}=run,missions=arena.missions=new Missions(arena,player)
  run.launch(run.find('helicopter'),vec(0,60,100),0,10,0)
  run.step(.2)
  assert.ok(missions.begin(missionOf('rings')))
  assert.ok(!player.craft&&player.flying)
  const {x,y,z}=player.eye
  run.step(1)
  assert.ok(player.eye.distanceTo(vec(x,y,z))<.1,'it moved to '+player.eye.toArray().map(Math.round))
})

test('what the player holds stays behind when a mission starts elsewhere',t=>{
  const run=flightRun(t,{traffic:true}),{arena,player}=run,missions=arena.missions=new Missions(arena,player)
  const car=arena.cars.find(c=>c.body&&!c.quay&&c.p.y<4&&Math.abs(c.p.x)<130&&Math.abs(c.p.z)<130)
  player.flying=true
  player.eye.copy(car.p).add(vec(0,9,0))
  run.face(0,.01-Math.PI/2)
  assert.ok(arena.grab(player.eye,player.dir)&&arena.held===car)
  run.step(.2)
  const from=car.p.clone()
  assert.ok(missions.begin(missionOf('neighbor')))
  assert.ok(!arena.held)
  // It used to follow at 112 m/s, through every building on the way.
  run.step(1)
  assert.ok(car.p.distanceTo(from)<12,'it flew '+Math.round(car.p.distanceTo(from))+' m')
})
