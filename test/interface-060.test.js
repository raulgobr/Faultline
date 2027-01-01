import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,rot,seeded} from '../src/game/common.js'
import {Physics} from '../src/game/physics.js'
import {makeTower} from '../src/game/district.js'
import {Player} from '../src/game/player.js'
import {Input} from '../src/game/input.js'
import {Crowd} from '../src/game/crowd.js'
import {Score} from '../src/game/score.js'
import {canStand,destination,relocate} from '../src/game/navigation.js'
import {CityMap} from '../src/map.js'

await Physics.ready()
const dt=1/60
const keys=(...down)=>({stickX:0,stickY:0,held:k=>down.includes(k)})
const action=(p,a,key)=>p.action(key,a,{notify(){}},{play(){}})
const tower=(x=28,z=28)=>makeTower(x,z,3,5,5,1,seeded(916),6)

function scene(t,...towers){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  for(const b of towers){
    b.kind='tower'
    physics.rebuild(b)
  }
  return {physics,city:{towers},ruins:[],emit(){}}
}

function browser(t){
  const element=()=>{
    const listeners={}
    return {style:{},classList:{toggle(){}},focus(){},closest:()=>null,setPointerCapture(){},
      addEventListener(type,fn){(listeners[type]??=[]).push(fn)},
      send(type,data={}){
        const e={preventDefault(){this.defaultPrevented=true},...data}
        for(const fn of listeners[type]||[])fn(e)
        return e
      }}
  }
  const doc=element(),win=element(),canvas=element(),nodes={}
  doc.getElementById=id=>nodes[id]??=element()
  doc.querySelectorAll=()=>[]
  doc.hasFocus=()=>true
  doc.exitPointerLock=()=>{doc.pointerLockElement=null}
  canvas.requestPointerLock=()=>{doc.pointerLockElement=canvas}
  const globals={window:win,document:doc,navigator:{},innerWidth:1000,innerHeight:650,matchMedia:()=>({matches:false})}
  for(const [key,value] of Object.entries(globals)){
    const before=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>{
      if(before)Object.defineProperty(globalThis,key,before)
      else delete globalThis[key]
    })
  }
  const presses=[]
  const input=new Input(canvas,{pause(){},action:k=>presses.push(k)})
  input.enable()
  t.after(()=>clearTimeout(input.pauseTimer))
  const hover=(x,y=150)=>doc.send('mousemove',{target:canvas,buttons:0,clientX:x,clientY:y})
  const relative=(x,y=0)=>doc.send('mousemove',{target:canvas,buttons:0,movementX:x,movementY:y})
  const finger=(type,x,y,pointerType='touch')=>doc.send(type,{target:canvas,clientX:x,clientY:y,pointerType,pointerId:1,button:0})
  return {input,doc,win,canvas,nodes,presses,hover,relative,finger}
}

test('G003 mouse hover, drag and capture use the same yaw, ignoring a transition warp only once',t=>{
  const {input,hover,relative,doc,canvas,finger}=browser(t)
  const p=new Player()
  const yaw=()=>{
    const old=p.yaw
    p.look(dt,input,{sensitivity:1.2})
    return old-p.yaw
  }
  hover(120);hover(245)
  const free=yaw()
  assert.ok(Math.abs(free-.00208*1.2*125)<1e-7)
  const request=canvas.requestPointerLock
  canvas.requestPointerLock=undefined
  finger('pointerdown',245,150,'mouse')
  finger('pointermove',370,150,'mouse')
  finger('pointerup',370,150,'mouse')
  assert.ok(Math.abs(yaw()-free)<1e-7)
  canvas.requestPointerLock=request
  input.lock()
  relative(-750,340)
  doc.send('pointerlockchange')
  relative(125)
  assert.ok(Math.abs(yaw()-free)<1e-7&&p.dy===0)
  doc.exitPointerLock()
  doc.send('pointerlockchange')
  hover(950)
  assert.equal(yaw(),0)
  input.disable()
})

test('G004 both screen edges offer recapture, clear on L and preserve screenshot shortcuts',t=>{
  const {input,hover,relative,doc,win,presses}=browser(t)
  hover(8)
  assert.ok(input.edgeAim)
  hover(400)
  assert.ok(!input.edgeAim)
  hover(995)
  assert.ok(input.edgeAim)
  win.send('keydown',{code:'KeyK'})
  assert.ok(presses.includes('KeyK'))
  assert.ok(!win.send('keydown',{code:'PrintScreen'}).defaultPrevented)
  const x=input.lookX,y=input.lookY
  win.send('keydown',{code:'KeyL'})
  doc.send('pointerlockchange')
  relative(400,200)
  assert.ok(input.locked&&!input.edgeAim&&input.lookX===x&&input.lookY===y)
  relative(4,-3)
  assert.ok(input.lookX===x+4&&input.lookY===y-3)
  input.disable()
})

test('G022 thumb drift stays neutral, scales radially to full movement and stops on release',t=>{
  const {input,finger}=browser(t)
  finger('pointerdown',100,260)
  for(const [x,y] of [[95,256],[107,260],[100,260]]){
    finger('pointermove',x,y)
    assert.ok(input.stickX===0&&input.stickY===0)
  }
  finger('pointermove',124.5,260)
  assert.ok(Math.abs(input.stickX-.5)<1e-7)
  finger('pointermove',145,200)
  assert.ok(Math.abs(input.stickX-.6)<1e-7&&Math.abs(input.stickY+.8)<1e-7)
  finger('pointerup',145,200)
  assert.ok(input.stickX===0&&input.stickY===0&&input.stick.hidden)
  input.disable()
})

test('G006 grapple follows a vehicle rotation and releases when a body or tower bay disappears',t=>{
  const b=tower(),a=scene(t,b),p=new Player()
  const vehicle={kind:'car',p:vec(2,1,-1),q:rot(0,0),body:{}}
  const moving={physics:{ray:()=>({p:vec(3,1,-1),obj:vehicle})}}
  action(p,moving,'KeyQ')
  vehicle.p.set(14,.8,11)
  vehicle.q=rot(0,Math.PI*.5)
  p.view({})
  assert.ok(p.tether.distanceTo(vec(14,.8,10))<1e-6)
  vehicle.body=null
  p.view({})
  assert.ok(!p.tether)
  p.eye.set(b.x,6,b.z+b.d)
  p.dir.set(0,0,-1)
  const support=a.physics.ray(p.eye,p.dir)
  action(p,a,'KeyQ')
  assert.ok(p.tether&&support.tile.alive)
  support.tile.alive=false
  p.move(dt,keys('KeyQ'),a)
  assert.ok(!p.tether)
  support.tile.alive=true
  action(p,a,'KeyQ')
  b.rows.splice(support.row.f)
  p.view({})
  assert.ok(!p.tether)
})

test('G007 map previews actual fallback height and waits if a roof changes before arrival',t=>{
  const {nodes}=browser(t)
  const b=tower(),a=scene(t,b),p=new Player()
  const map=Object.assign(Object.create(CityMap.prototype),{
    arena:a,player:p,visible:true,mode:'roof',height:80,x:b.x,z:b.z,
    callbacks:{jump:target=>relocate(a,p,target)},list:{tell(){}}
  })
  map.refresh()
  assert.ok(map.target.mode==='roof')
  b.rows.length=b.crown.length=0
  a.physics.rebuild(b)
  map.go()
  assert.ok(map.target.mode==='air'&&p.eye.y===66)
  assert.match(nodes.adjusted.textContent,/Roof unavailable .*Air at 14 m/)
  map.go()
  assert.ok(p.flying&&!p.grounded&&p.eye.equals(map.target.p))
  a.physics.solid(vec(28,.45,28),vec(80,.9,80),{kind:'ruin'})
  map.mode='street'
  map.refresh()
  assert.match(nodes.adjusted.textContent,/Street unavailable .*Air at 14 m/)
  map.go()
  assert.ok(map.target.requested==='street'&&p.flying&&p.eye.equals(map.target.p))
})

test('G014 roof landing tries the second house but never crosses to a different block',t=>{
  const first=tower(18),other=tower(38),outside=tower(-15)
  const a=scene(t,first,other,outside),p=new Player()
  const block=b=>a.physics.solid(vec(b.x,b.top+1,b.z),vec(b.w+1,.8,b.d+1),{kind:'ruin'})
  block(first)
  const where=destination(a,first.x,first.z,'roof')
  assert.ok(where.mode==='roof'&&where.adjusted&&Math.abs(where.p.x-other.x)<other.w*.5)
  assert.ok(relocate(a,p,where)&&p.grounded&&!p.flying)
  block(other)
  assert.ok(destination(a,first.x,first.z,'roof').mode==='air')
})

test('G011 a head-on sprint stops at a wall and a slide reports its achieved tangent speed',t=>{
  const a=scene(t),p=new Player()
  a.physics.solid(vec(0,3,-3),vec(60,6,.4),{kind:'tower'})
  p.eye.set(0,1.67,0)
  p.yaw=0
  p.flying=false
  for(let i=0;i<80;i++)p.move(dt,keys('ShiftLeft','KeyW'),a)
  assert.ok(p.eye.z< -2&&p.eye.z> -2.6&&p.velocity.length()<.2)
  for(let i=0;i<40;i++)p.move(dt,keys('ShiftLeft','KeyW','KeyD'),a)
  const before=p.eye.clone()
  p.move(dt,keys('ShiftLeft','KeyW','KeyD'),a)
  assert.ok(Math.abs(p.velocity.z)<.2&&p.velocity.x>8)
  assert.ok(Math.abs(before.distanceTo(p.eye)/dt-p.velocity.length())<1e-6)
})

test('G019 reset finds a nearby clear aerial pocket when falling geometry occupies the plaza',t=>{
  const a=scene(t),p=new Player(),start=p.eye.clone()
  const blocker=a.physics.solid(start,vec(2,15,12),{kind:'falling'})
  assert.ok(!canStand(a,start))
  p.eye.set(-22,8,66)
  p.velocity.set(21,-10,11)
  action(p,a,'KeyR')
  assert.ok(canStand(a,p.eye)&&p.flying&&p.velocity.lengthSq()===0)
  assert.ok(p.eye.distanceTo(start)>1.37&&p.eye.distanceTo(start)<1.42)
  const before=p.eye.clone()
  p.move(dt,keys('Space'),a)
  assert.ok(p.eye.y>before.y)
  a.physics.release(blocker)
  action(p,a,'KeyR')
  assert.ok(p.eye.equals(start))
})

test('G021 flight eases a controlled descent toward a hover and only climbs on command',t=>{
  const a=scene(t),p=new Player()
  p.eye.set(0,7,0)
  p.flying=false
  p.velocity.y=-12
  action(p,a,'KeyF')
  assert.ok(p.flying&&p.velocity.y<0&&p.velocity.y> -12)
  for(let i=0;i<80;i++){
    const y=p.eye.y
    p.move(dt,keys(),a)
    assert.ok(p.eye.y<=y)
  }
  assert.ok(p.eye.y>6&&Math.abs(p.velocity.y)<.01)
  p.move(dt,keys('Space'),a)
  assert.ok(p.velocity.y>0)
  for(let i=0;i<60;i++)p.move(dt,keys('KeyC','ShiftLeft'),a)
  assert.ok(p.grounded&&!p.flying)
  action(p,a,'Space')
  p.move(dt,keys('Space'),a)
  assert.ok(p.flying&&p.velocity.y>10)
})

function street(b){
  const arena={city:{towers:b?[b]:[],props:[]},cars:[],ruins:[],physics:{ray:()=>null},
    response:{units:[],hidden:true},fx:{fires:[]},score:new Score()}
  const crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  return crowd
}

test('G029 only walkers in the grounded path yield, without displacing the camera',()=>{
  const walk=(flying,vanished,speed)=>{
    const c=street(),eye=vec(10.74,flying?7:1.89,36)
    const player={grounded:!flying,flying,vanished,velocity:vec(0,0,-speed)}
    const group=[28,23,18].map(z=>{
      const a=c.add(vec(10.74,.22,z))
      a.exit=vec(10.74,.22,46)
      return a
    })
    const outside=c.add(vec(15,.22,28))
    outside.exit=vec(15,.22,45)
    let gap=Infinity
    for(let i=0;i<Math.floor(20/speed/dt);i++){
      eye.z-=speed*dt
      c.step(dt,eye,player)
      for(const a of group)gap=Math.min(gap,Math.hypot(a.p.x-eye.x,a.p.z-eye.z))
    }
    assert.ok(outside.p.x===15&&eye.x===10.74&&player.velocity.z===-speed)
    return gap
  }
  assert.ok(walk(false,false,7.8)>.75)
  assert.ok(walk(false,false,15)>.75)
  assert.ok(walk(true,false,7.8)<.2)
  assert.ok(walk(false,true,7.8)<.2)
})

test('G030 residents count only on safe sidewalk arrival, once across later alarms, and pay once',()=>{
  const b=Object.assign(tower(),{kind:'tower'}),c=street(b),score=c.arena.score
  let calls=0
  const onArrival=score.evacuate.bind(score)
  score.evacuate=(...all)=>{calls++;return onArrival(...all)}
  const job=c.schedule(b,vec(28,1,28),.1,{place:'x',side:1})
  assert.ok(job)
  c.queue.length=0
  const a=c.escape(job)
  assert.ok(a&&a.exit&&a.evacuating===b)
  const eye=vec(47,1.8,28)
  c.step(dt,eye)
  assert.equal(score.evacuated,0)
  c.arena.fx.fires.push({life:10,r:4,p:eye.clone()})
  for(let i=0;i<100;i++)c.step(dt,eye)
  assert.ok(!a.exit&&a.p.x>44)
  assert.equal(score.evacuated,0)
  c.arena.fx.fires.length=0
  for(let i=0;i<30;i++)c.step(dt,eye)
  assert.equal(score.evacuated,1)
  assert.equal(calls,1)
  c.alarm(a,b.rows[0].tiles[0].p)
  c.add(vec(10.74,.22,28))
  for(let i=0;i<1000;i++)c.step(dt,eye)
  assert.ok(calls===1&&score.evacuated===1&&score.total===500,'paid once as well, see OUT in pay.js')
})

test('G006 a moving section keeps its grip through bearing loss and releases when that hull breaks',()=>{
  const p=new Player()
  const slab={p:vec(2,0,0),s:vec(4,.3,4)}
  const other={p:vec(-2,0,0),s:vec(4,.3,4)}
  const section={kind:'falling',body:{},hulls:[slab,other],p:vec(10,20,6),q:rot(0,0)}
  const arena={physics:{ray:()=>({p:vec(12,20.15,6),obj:section})}}
  action(p,arena,'KeyQ')
  section.released=true
  section.p.setY(15)
  section.q=rot(0,Math.PI*.5)
  p.view({})
  assert.ok(p.tether?.distanceTo(vec(10,15.15,4))<1e-6)
  section.hulls=[other]
  p.view({})
  assert.ok(!p.tether)
})

test('G011 stepping up onto new rubble records the vertical step without converting it into a launch',t=>{
  const a=scene(t),p=new Player()
  p.eye.set(0,1.67,0)
  p.flying=false
  const pile={kind:'ruin'}
  a.physics.terrace(pile,{p:vec(0,.15,0),s:vec(10,.3,10)})
  p.move(dt,keys(),a)
  assert.ok(p.eye.y>1.94&&p.velocity.y>14)
  for(let i=0;i<20;i++)p.move(dt,keys(),a)
  assert.ok(p.eye.y<2&&Math.abs(p.velocity.y)<.2)
})

test('G029 along a curb the available shoulder wins, even with a stationary player',()=>{
  const c=street(),eye=vec(7.65,1.89,27)
  const a=c.add(vec(7.65,.22,24))
  a.lane=.5
  a.exit=vec(7.65,.22,37)
  let gap=Infinity
  const p={grounded:true,velocity:vec()}
  for(let i=0;i<360;i++){
    c.step(dt,eye,p)
    assert.ok(a.p.x>7.1)
    gap=Math.min(gap,Math.hypot(a.p.x-eye.x,a.p.z-eye.z))
  }
  assert.ok(gap>.69&&a.p.z>29)
})

test('G030 airborne or dead residents and ordinary pedestrians never trigger safe arrival',()=>{
  const b=tower(),c=street(b)
  const a=c.add(vec(10.74,.22,28))
  const eye=vec(10.74,2,28)
  a.evacuating=b
  a.airborne=true
  a.v.y=3
  c.step(dt,eye)
  c.kill(a,vec(0,1,1),0)
  c.add(vec(45.26,.22,28))
  for(let i=0;i<80;i++)c.step(dt,eye)
  assert.equal(c.arena.score.evacuated,0)
})
