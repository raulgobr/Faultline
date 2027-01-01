import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Euler} from 'three'
import {Targets} from '../src/game/targets.js'
import {Player} from '../src/game/player.js'
import {intercept} from '../src/game/missiles.js'
import {vec,FORWARD} from '../src/game/common.js'
import {tankRun} from './helpers/tank.js'

const wrapped=a=>Math.atan2(Math.sin(a),Math.cos(a))

// A field without a city. `hidden` holds whoever is behind a wall, `low` whoever
// has a parked car in front of the lower half.
function field(){
  const hidden=new Set(),low=new Set(),armed=new Set(),units=[],missiles=[]
  const all=()=>[...units,...missiles,...armed]
  const arena={time:0,response:{level:6,units,missiles},crowd:{armed,personRay:()=>null},physics:{
    ray(eye,dir,range){
      const foe=all().find(o=>{
        const to=o.p.clone().sub(eye),along=to.dot(dir)
        return along>0&&to.addScaledVector(dir,-along).length()<2.2&&Math.abs(along-range)<4
      })
      if(!foe)return null
      if(hidden.has(foe))return {dist:range*.5,obj:{kind:'tower'}}
      if(low.has(foe)&&eye.y+dir.y*range<foe.p.y+.4)return {dist:range*.9,obj:{kind:'car'}}
      // People have no solid body. Vehicles stop the ray at their front.
      return foe.role?null:{dist:range*.98,obj:foe}
    }
  }}
  const player={eye:vec(0,2,0),dir:FORWARD.clone(),weapon:1}
  const targets=new Targets({getContext:()=>({})})
  const unit=(kind,x,z,more)=>{
    const u={kind,hp:100,maxHp:100,p:vec(x,2,z),s:vec(3,2.7,7),v:vec(),...more}
    ;(kind==='missile'?missiles:units).push(u)
    return u
  }
  const person=(role,x,z,more)=>{
    const a={role,p:vec(x,0,z),v:vec(),soldier:role==='truck'?{}:null,unit:role==='truck'?null:units.find(u=>u.kind===role),...more}
    armed.add(a)
    return a
  }
  // Which target X holds after another moment of holding it down.
  const hold=(seconds=0)=>{
    for(let i=Math.round(seconds*60);i>0;i--){arena.time+=1/60;targets.focus(arena,player)}
    targets.focus(arena,player)
    return targets.lock
  }
  const press=(after=0)=>{
    arena.time+=after
    targets.focus(arena,player,true)
    return targets.lock
  }
  const remove=o=>{
    armed.delete(o)
    for(const list of [units,missiles])if(list.includes(o))list.splice(list.indexOf(o),1)
  }
  return {arena,player,targets,hidden,low,unit,person,hold,press,remove}
}
const is=(a,b,text)=>assert.ok(a===b,(text??'')+' locked '+(a?.kind??a?.role??'nothing')+' instead of '+(b?.kind??b?.role??'nothing'))

test('X stays on its target until that is destroyed, however badly it is hit',()=>{
  const f=field(),first=f.unit('tank',0,-40),second=f.unit('tank',12,-60)
  is(f.press(),first)
  for(const hp of [70,40,5,1]){
    first.hp=hp
    is(f.hold(.5),first,'at '+hp+' %')
  }
  // Neither does it matter who is closer by now.
  second.p.set(2,2,-20)
  is(f.hold(1),first)
  first.hp=0
  is(f.hold(),second)
})

test('nothing that turns up later pulls a held lock away, not even a missile',()=>{
  const f=field(),heli=f.unit('helicopter',10,-50)
  is(f.press(),heli)
  const tank=f.unit('tank',-6,-40),jet=f.unit('fighter',0,-300),missile=f.unit('missile',4,-200)
  is(f.hold(3),heli)
  heli.hp=0
  is(f.hold(),missile)
  f.remove(missile)
  is(f.hold(),jet)
  jet.failing=true
  is(f.hold(),tank)
})

test('one after another, the most dangerous first',()=>{
  const f=field(),officers=f.unit('patrol',-14,-30)
  const list=[
    f.unit('missile',30,-250),f.unit('fighter',-40,-300),f.unit('apc',-9,-90),f.unit('tank',10,-70),f.unit('helicopter',4,-60),
    f.unit('truck',9,-30,{squad:{aboard:8}}),f.person('truck',3,-50),f.person('patrol',-3,-20),officers
  ]
  const falling=f.unit('helicopter',0,-25,{failing:true})
  f.press()
  for(const o of list){
    is(f.hold(.2),o)
    f.remove(o)
  }
  is(f.hold(),falling,'nobody else is left')
  f.remove(falling)
  is(f.hold(),null)
})

test('a carrier costs a walker the most armor, a tank costs a vehicle the most',()=>{
  const f=field(),tank=f.unit('tank',10,-40),apc=f.unit('apc',-10,-60)
  is(f.press(),apc)
  f.player.craft={armed:true,muzzleSpeed:430}
  is(f.hold(1),apc,'and it stays on what it has')
  is(f.press(),tank)
})

test('a lamp post or a passing car does not cost the lock, a building does after a moment',()=>{
  const f=field(),tank=f.unit('tank',0,-40),heli=f.unit('helicopter',20,-50)
  is(f.press(),tank)
  f.hidden.add(tank)
  is(f.hold(1),tank,'out of sight for a second')
  f.hidden.delete(tank)
  is(f.hold(.5),tank)
  f.hidden.add(tank)
  is(f.hold(1),tank,'the time counts from the last sight of it')
  is(f.hold(1),heli,'it is behind a wall for good')
  f.hidden.delete(tank)
  is(f.hold(2),heli,'now the helicopter has to go first')
  heli.hp=0
  is(f.hold(),tank)
})

test('with nobody else in sight the view is free again, and the target comes back with it',()=>{
  const f=field(),tank=f.unit('tank',0,-40)
  is(f.press(),tank)
  f.hidden.add(tank)
  is(f.hold(2),null)
  f.hidden.delete(tank)
  is(f.hold(),tank)
})

test('every new press of X takes the most dangerous exposed target immediately',()=>{
  const f=field(),heli=f.unit('helicopter',10,-50)
  is(f.press(),heli)
  const tank=f.unit('tank',-6,-40)
  is(f.hold(.1),heli)
  is(f.press(),tank)
  const missile=f.unit('missile',4,-200)
  is(f.press(1),missile,'there is no time to lose')
  f.remove(missile)
  is(f.press(),tank)
})

test('incoming missiles outrank Goliath in order of arrival, even behind the player',()=>{
  const f=field(),boss=f.arena.boss={target:{kind:'boss',p:vec(2,2,-40),hp:100}}
  is(f.press(),boss.target)
  const front=f.unit('missile',0,-110,{v:vec(0,0,100),homing:true})
  const back=f.unit('missile',0,150,{v:vec(0,0,-250),homing:true})
  is(f.hold(),boss.target)
  is(f.press(),back)
  back.struck=true
  is(f.hold(),front)
  front.v.z=-100
  is(f.hold(),boss.target,'the missile has flown by')
  front.v.z=100
  f.hidden.add(front)
  is(f.press(),boss.target,'a missile behind a building is out of sight')
})

test('missile urgency follows the closing speed relative to a moving player',()=>{
  const f=field()
  f.player.velocity=vec(0,0,50)
  const front=f.unit('missile',0,-80,{v:vec(0,0,120)})
  const back=f.unit('missile',0,140,{v:vec(0,0,-140)})
  is(f.press(),back)
  f.player.velocity.z=-50
  is(f.press(),front)
})

test('a closing missile takes priority as soon as the warning sounds, even after the stars clear',()=>{
  const f=field(),tank=f.unit('tank',0,-20)
  is(f.press(),tank)
  const missile=f.unit('missile',0,640,{v:vec(0,0,-200),homing:true})
  is(f.press(),missile)
  missile.p.z=380
  is(f.press(),missile)
  f.arena.response.level=0
  is(f.press(),missile)
  missile.struck=true
  is(f.hold(),null)
})

test('X ignores withdrawing units, diverted rockets and the player’s own aircraft',()=>{
  const f=field(),pilot=f.unit('fighter',30,-120)
  f.player.craft={obj:pilot}
  f.unit('missile',0,60,{v:vec(0,0,-220),craft:f.player.craft})
  f.unit('missile',0,30,{v:vec(0,0,-220),friendly:true})
  f.unit('missile',80,-30,{v:vec(0,0,120),blind:true})
  f.unit('missile',30,-40,{v:vec(0,0,-90),homing:true})
  f.unit('tank',10,-30,{offDuty:true})
  const heli=f.unit('helicopter',0,-70)
  is(f.press(),heli)
  heli.leaving=vec(0,300,600)
  is(f.hold(),null)
  is(f.press(),null)
})

test('an unguided rocket on a collision course is still a threat',()=>{
  const f=field(),tank=f.unit('tank',0,-20)
  const missile=f.unit('missile',0,90,{v:vec(0,0,-180),blind:true})
  is(f.press(),missile)
  missile.p.x=50
  is(f.hold(),tank)
})

test('a jet out of missiles yields to an armed tank and is dropped when it goes home',()=>{
  const f=field(),jet=f.unit('fighter',0,-110,{stores:0,phase:'break'}),tank=f.unit('tank',0,-60)
  is(f.press(),tank)
  f.remove(tank)
  is(f.press(),jet)
  jet.phase='home'
  is(f.hold(),null)
  is(f.press(),null)
})

test('a press never turns the view to a target behind a wall',()=>{
  const f=field(),tank=f.unit('tank',0,-40),heli=f.unit('helicopter',20,-50)
  is(f.press(),tank)
  f.hidden.add(tank)
  is(f.press(.5),heli)
})

test('empty vehicles are a fallback, and give way to somebody who is a danger',()=>{
  const f=field(),truck=f.unit('truck',0,-15,{squad:{aboard:0}}),car=f.unit('patrol',8,-15,{crew:[{},{}]})
  f.unit('tank',-8,-15,{leaving:true})
  const first=f.press()
  assert.ok([truck,car].includes(first))
  const officer=f.person('patrol',5,-35)
  is(f.hold(),officer)
  f.remove(officer)
  // A loaded truck brings eight rifles, an empty one nothing.
  const soldier=f.person('truck',14,-40)
  is(f.hold(),soldier)
  const loaded=f.unit('truck',0,-60,{squad:{aboard:3}})
  f.remove(soldier)
  f.person('truck',14,-40)
  is(f.hold(),loaded)
  loaded.squad.aboard=0
  is(f.hold(2),loaded,'it was chosen, so it is finished first')
})

test('whoever is too far away to hit the player comes later',()=>{
  const f=field(),tank=f.unit('tank',0,-290),heli=f.unit('helicopter',40,-60)
  is(f.press(),heli)
  tank.p.set(0,2,-100)
  is(f.press(30),tank)
})

test('among equals the one that fires, the one in front and the one that is damaged come first',()=>{
  const near=field(),b=near.person('truck',10,-45),a=near.person('truck',0,-30)
  is(near.press(),a)
  const loud=field(),quiet=loud.person('truck',0,-30),firing=loud.person('truck',10,-42,{lastShot:-.2})
  is(loud.press(),firing)
  assert.ok(quiet&&b)
  const behind=field(),back=behind.unit('tank',0,30),front=behind.unit('tank',0,-40)
  is(behind.press(),front)
  assert.ok(back)
  const hurt=field(),whole=hurt.unit('tank',0,-40),smoking=hurt.unit('tank',10,-48,{hp:20})
  is(hurt.press(),smoking)
  assert.ok(whole)
})

test('a jet that has flown past is let go, its marker stays',()=>{
  const f=field(),jet=f.unit('fighter',0,-200),apc=f.unit('apc',20,-60)
  is(f.press(),jet)
  jet.p.set(0,2,440)
  is(f.hold(),jet,'just out of reach')
  jet.p.set(0,2,560)
  is(f.hold(),apc)
  assert.ok(f.targets.candidates.some(m=>m.obj===jet))
})

test('somebody who looks over a parked car can be locked, and the aim is on what shows',()=>{
  const f=field(),apc=f.unit('apc',0,-50)
  f.low.add(apc)
  is(f.press(),apc)
  const point=f.targets.focus(f.arena,f.player)
  assert.ok(point.y>apc.p.y+.5&&point.y<apc.p.y+apc.s.y*.5,'aims at '+point.y)
  // The aim does not hop up and down once the car has gone.
  f.low.delete(apc)
  assert.ok(f.targets.focus(f.arena,f.player).y>apc.p.y+.5)
  f.hidden.add(apc)
  is(f.hold(2),null)
})

test('somebody who walks into the line does not cost the lock, and is no target for a press',()=>{
  const f=field(),soldier=f.person('truck',0,-30),other=f.person('truck',40,-30)
  is(f.press(),soldier)
  f.arena.crowd.personRay=(eye,dir)=>dir.x<.1?{person:{}}:null
  is(f.hold(1),soldier)
  is(f.press(),other)
  f.arena.crowd.personRay=()=>({person:{}})
  is(f.hold(1),other)
  is(f.hold(1),null,'nobody has a clear line')
})

test('from a new place on the map a hidden target is not waited for',()=>{
  const f=field(),apc=f.unit('apc',0,-100),tank=f.unit('tank',0,100)
  is(f.press(),apc)
  f.hidden.add(apc)
  is(f.hold(.5),apc)
  f.player.eye.set(0,2,60)
  is(f.hold(),tank)
})

test('a new city starts without a lock',()=>{
  const f=field(),tank=f.unit('tank',0,-40)
  is(f.press(),tank)
  // The tank is there as well, so only the change of the city can end the lock.
  const other=field(),jet=other.unit('fighter',0,-90)
  other.arena.response.units.push(tank)
  f.targets.focus(other.arena,other.player)
  is(f.targets.lock,jet)
  f.targets.releaseRun()
  assert.ok(f.targets.lock===null&&!f.targets.held)
})

// ---- From the seat of a tank

const seats=[[0,60],[0,20],[30,75],[-26,112],[0,-20]]
function duel(t,x,z,kind='tank'){
  const run=tankRun(t,{x:0,z:100,kind}),{arena,player,response,put}=run
  const craft=run.start(),foe=put('tank',x,z,Math.PI/2)
  arena.physics.sync()
  // The theft of the tank has called a patrol car, which is on its way by now.
  response.units.splice(0,Infinity,foe)
  response.level=5
  response.step=()=>{}
  run.step(.6)
  const targets=new Targets({getContext:()=>({})})
  // Metres between the line of the crosshair and the middle of the target.
  const miss=(of=foe)=>{
    const to=of.p.clone().sub(craft.eye)
    return to.addScaledVector(player.dir,-to.dot(player.dir)).length()
  }
  return {...run,craft,foe,targets,miss}
}
test('in a tank one tap puts the crosshair on the target, near and far, in front and behind',t=>{
  for(const [x,z] of seats){
    const d=duel(t,x,z)
    d.player.focus(d.targets.focus(d.arena,d.player,true))
    d.step(.25)
    is(d.targets.held?.obj,d.foe)
    assert.ok(d.miss()<.35,'passes '+d.miss().toFixed(2)+' m beside a tank at '+x+', '+z)
    d.arena.dispose()
  }
})
test('the shortest tap in a vehicle ends on what is high above, and then the view is free',t=>{
  for(const kind of ['tank','patrol'])for(const [x,y,z] of [[10,40,80],[5,34,145],[1,60,97]]){
    const d=duel(t,0,-60,kind),{arena,player,targets,response}=d
    arena.remove(d.foe)
    const heli={kind:'helicopter',hp:125,maxHp:125,p:vec(x,y,z),v:vec(),s:vec(3,3,9)}
    response.units.splice(0,1,heli)
    player.focus(targets.focus(arena,player,true))
    let steps=0
    for(let i=0;i<30;i++){
      if(targets.follows(arena,false)){steps++;player.focus(targets.focus(arena,player),1/60,targets.steady)}
      d.step(1/60)
    }
    assert.ok(d.miss(heli)<.5,kind+' passes '+d.miss(heli).toFixed(2)+' m beside it at '+[x,y,z])
    assert.ok(steps>0&&steps<15,'X held the view for '+steps+' steps')
    arena.dispose()
  }
})
test('X leads for the gun of the tank that fires',t=>{
  const d=duel(t,0,-60),{arena,player,targets,response,keys}=d
  arena.remove(d.foe)
  const heli={kind:'helicopter',hp:125,maxHp:125,p:vec(0,60,60),v:vec(60,0,0),s:vec(3,3,9)}
  response.units.splice(0,1,heli)
  const speed=()=>{
    d.step(1/60)
    const point=targets.focus(arena,player)
    return point.distanceTo(player.eye)/(point.distanceTo(heli.p)/60)
  }
  assert.ok(Math.abs(speed()-430)<5)
  keys.add('Second')
  assert.ok(Math.abs(speed()-371)<5,'the machine gun beside it')
  keys.add('Fire')
  assert.ok(Math.abs(speed()-430)<5,'both at once')
})
test('holding X and the trigger in a tank destroys the target',t=>{
  const d=duel(t,0,30)
  d.keys.add('Fire')
  for(let i=0;i<60*9&&!d.foe.wrecked;i++){
    const point=d.targets.focus(d.arena,d.player)
    if(point)d.player.focus(point,1/60)
    d.step(1/60)
  }
  assert.ok(d.foe.wrecked,'left with '+d.foe.hp)
  assert.ok(d.seen('tankShot').length<=3,'shells: '+d.seen('tankShot').length)
})
test('the crosshair stays on the target while the car under it turns',t=>{
  const d=duel(t,0,45,'patrol'),{arena,player,targets}=d
  assert.equal(d.craft.carry,1)
  d.keys.add('KeyW').add('KeyA')
  let worst=0,turned=0,heading=null
  for(let i=0;i<60*4;i++){
    const point=targets.focus(arena,player)
    if(point)player.focus(point,1/60,targets.steady)
    d.step(1/60)
    if(i>45&&point)worst=Math.max(worst,d.miss())
    const now=new Euler().setFromQuaternion(d.tank.q,'YXZ').y
    if(heading!==null)turned+=Math.abs(wrapped(now-heading))
    heading=now
  }
  assert.ok(turned>1,'the car turned by '+turned.toFixed(2))
  is(targets.held?.obj,d.foe)
  assert.ok(worst<.5,'the crosshair is '+worst.toFixed(2)+' m off')
})
test('while the turret swings over to the next target, the gun does not aim short',t=>{
  const d=duel(t,0,60),{arena,player,targets,craft}=d
  const next=d.put('tank',-42,112,Math.PI/2)
  arena.physics.sync()
  d.response.units.push(next)
  const follow=()=>{
    const point=targets.focus(arena,player)
    if(point)player.focus(point,1/60,targets.steady)
    d.step(1/60)
  }
  for(let i=0;i<40;i++)follow()
  const first=targets.held.obj,other=first===next?d.foe:next
  first.hp=0
  let used=0
  for(let i=0;i<60;i++){
    follow()
    // Without an object under the crosshair the distance is that of the target.
    if(craft.aim.obj||craft.aim.dist>400)continue
    used++
    assert.ok(craft.aim.p.distanceTo(other.p)<12,'aims '+craft.aim.p.distanceTo(other.p).toFixed(0)+' m beside it')
  }
  is(targets.held.obj,other)
  assert.ok(used>0||craft.aim.obj===other)
})
test('the gun of a tank leads what flies past, with nothing but sky behind it',t=>{
  const d=duel(t,0,-60),{arena,player,craft,targets,response}=d
  arena.remove(d.foe)
  const heli={kind:'helicopter',hp:125,maxHp:125,p:vec(-22,34,40),v:vec(17,0,0),s:vec(3,3,9)}
  response.units.splice(0,1,heli)
  let nearest=Infinity
  const shells=new Set()
  for(let i=0;i<200;i++){
    heli.p.addScaledVector(heli.v,1/60)
    const point=targets.focus(arena,player)
    if(point)player.focus(point,1/60)
    if(i===100)d.keys.add('Fire')
    d.step(1/60)
    for(const s of arena.projectiles)if(s.kind==='shell'){
      shells.add(s)
      nearest=Math.min(nearest,s.p.distanceTo(heli.p))
      // Between two steps it flies seven metres.
      const back=s.p.clone().addScaledVector(s.v,-1/60),way=s.v.clone().normalize(),to=heli.p.clone().sub(back),along=to.dot(way)
      if(along>0&&along<s.v.length()/60)nearest=Math.min(nearest,to.addScaledVector(way,-along).length())
    }
  }
  assert.ok(shells.size>0,'it fired')
  assert.ok(craft.armed&&nearest<1.3,'passes '+nearest.toFixed(2)+' m from the middle')
})

test('the crosshair stays on what crosses the view, and still swings over smoothly to the next target',()=>{
  const f=field(),player=new Player(),dt=1/60
  f.player=player
  player.eye.set(0,2,0)
  player.weapon=1
  const heli=f.unit('helicopter',-60,-80,{v:vec(40,0,0)}),off=o=>{
    const to=o.p.clone().sub(player.eye)
    return to.addScaledVector(player.dir,-to.dot(player.dir)).length()
  }
  const follow=()=>{
    const point=f.targets.focus(f.arena,player)
    player.focus(point,dt,f.targets.steady)
  }
  player.focus(f.targets.focus(f.arena,player,true))
  let worst=0
  for(let i=0;i<120;i++){
    f.arena.time+=dt
    heli.p.x+=40*dt
    // The player flies past it the other way.
    player.eye.x-=20*dt
    follow()
    worst=Math.max(worst,off(heli))
  }
  assert.ok(worst<.15,'trails by '+worst.toFixed(2)+' m')
  const tank=f.unit('tank',player.eye.x+60,-60)
  heli.hp=0
  let last=player.yaw,most=0
  for(let i=0;i<60;i++){
    follow()
    most=Math.max(most,Math.abs(player.yaw-last))
    last=player.yaw
  }
  assert.ok(f.targets.lock===tank&&off(tank)<.05)
  assert.ok(most<.5,'one jump of '+most.toFixed(2))
})

// How close a round passes that leaves now for where X points. `move` flies the
// target on by one step, in the order of Arena.step(): first the target, then the round.
function passes({f,player,foe,speed,drop,move}){
  const point=f.targets.focus(f.arena,player,true)
  const round=player.eye.clone(),v=point.clone().sub(round).setLength(speed),dt=1/60
  let best=Infinity
  for(let i=0;i<150;i++){
    move(foe,dt)
    v.y-=drop*dt
    const from=round.clone(),way=v.clone().multiplyScalar(dt)
    round.add(way)
    const along=Math.max(0,Math.min(1,foe.p.clone().sub(from).dot(way)/way.lengthSq()))
    best=Math.min(best,from.addScaledVector(way,along).distanceTo(foe.p))
  }
  return best
}
const straight=(o,dt)=>o.p.addScaledVector(o.v,dt)
const GUNS=[[0,156,0],[4,371,9.81]]

test('X puts an Impulse bolt or 50 mm round on an incoming missile faster than the bolt',()=>{
  for(const [weapon,speed,drop] of GUNS)for(const lateral of [0,32]){
    const f=field(),{player,arena,targets}=f,dt=1/60
    player.weapon=weapon
    const missile=f.unit('missile',0,180,{v:vec(lateral,0,-245),homing:true})
    const point=targets.focus(arena,player,true)
    assert.ok(point?.z>0,'the aim stays between the player and the approaching missile')
    const p=player.eye.clone(),v=point.clone().sub(p).setLength(speed)
    arena.award=()=>{}
    for(let i=0;i<60&&missile.p.z>9&&!missile.struck;i++){
      v.y-=drop*dt
      intercept(arena,p,v.clone().normalize(),v.length()*dt,dt)
      p.addScaledVector(v,dt)
      missile.p.addScaledVector(missile.v,dt)
    }
    assert.ok(missile.struck,`weapon ${weapon}, lateral speed ${lateral}`)
  }
})

test('the lead is right for slow and for fast rounds, whichever way the target goes',()=>{
  for(const [weapon,speed,drop] of GUNS)for(const v of [vec(17,0,0),vec(-12,9,12),vec(4,-11,-14)]){
    const f=field(),player={eye:vec(0,30,0),dir:vec(0,0,-1),weapon}
    const foe=f.unit('helicopter',30,-110,{v})
    foe.p.y=48
    const by=passes({f,player,foe,speed,drop,move:straight})
    assert.ok(by<.35,weapon+' '+v.toArray()+' passes at '+by.toFixed(2)+' m')
  }
})

test('a jet in a hard turn is led round the bend',()=>{
  const G=9.81
  // A level turn of 6 g to the left, the way that sortie.js flies it.
  const turn=(o,dt)=>{
    o.v.addScaledVector(o.top,o.load*G*dt)
    o.v.y-=G*dt
    lift(o)
    o.p.addScaledVector(o.v,dt)
  }
  const lift=o=>{
    const f=o.v.clone().normalize()
    o.top.set(f.z,0,-f.x).multiplyScalar(Math.sqrt(1-1/(o.load*o.load)))
    o.top.y=1/o.load
  }
  const f=field(),player={eye:vec(0,30,0),dir:vec(0,0,-1),weapon:4}
  const foe=f.unit('fighter',-60,-260,{v:vec(180,0,0),top:vec(),load:6})
  foe.p.y=120
  lift(foe)
  const by=passes({f,player,foe,speed:371,drop:G,move:turn})
  assert.ok(by<4,'passes at '+by.toFixed(1)+' m')
})

test('what passes right overhead does not whirl the view round',()=>{
  const player=new Player(),jet=vec(0,0,0),dt=1/60
  player.eye.set(0,2,0)
  jet.set(-3,60,-200)
  player.focus(jet)
  let last=player.yaw,most=0
  for(let i=0;i<120;i++){
    jet.z+=200*dt
    player.focus(jet,dt,true)
    most=Math.max(most,Math.abs(wrapped(player.yaw-last)))
    last=player.yaw
  }
  assert.ok(most<.6,'turned '+most.toFixed(2)+' in one picture')
  assert.ok(jet.clone().sub(player.eye).normalize().dot(player.dir)>.99)
})

test('on foot nothing has changed: the crosshair starts at the eyes',()=>{
  const player=new Player(),goal=player.eye.clone().add(vec(-20,-9,31))
  player.focus(goal)
  assert.ok(goal.sub(player.eye).normalize().dot(player.dir)>.999999)
})

test('who is still too far away to hit the player keeps the lock as well',()=>{
  const f=field(),car=f.unit('patrol',0,-100)
  is(f.press(),car)
  f.unit('tank',10,-60)
  is(f.hold(1),car)
})

test('a fresh press picks the more urgent of two equal threats',()=>{
  const f=field(),first=f.unit('tank',10,-50),second=f.unit('tank',-6,-80)
  is(f.press(),first)
  second.p.z=-20
  is(f.hold(.1),first)
  is(f.press(),second)
})

test('after thirty metres of flight a lamp post still does not cost the lock',()=>{
  const f=field(),tank=f.unit('tank',0,-100)
  f.unit('helicopter',30,-90)
  is(f.press(),tank)
  for(let i=0;i<60;i++){
    f.player.eye.z-=.5
    f.hold(1/60)
  }
  f.hidden.add(tank)
  is(f.hold(.5),tank)
})

test('a soldier behind a parked car is locked, with the aim on what shows above it',()=>{
  const f=field(),soldier=f.person('truck',0,-30)
  // The roof of the car is at 1.2 m, the middle of the soldier just below.
  f.arena.physics.ray=(eye,dir,range)=>eye.y+dir.y*range<1.2?{dist:range*.9,obj:{kind:'car'}}:null
  is(f.press(),soldier)
  const {y}=f.targets.focus(f.arena,f.player)
  assert.ok(y>1.3&&y<1.75,'aims at '+y.toFixed(2)+' m')
})

test('in a tank X leaves the drop to the gun, whatever tool is in hand',()=>{
  const f=field(),tank=f.unit('tank',0,-250)
  f.player.craft={armed:true,muzzleSpeed:430}
  f.player.weapon=4
  const {y}=f.targets.focus(f.arena,f.player,true)
  assert.ok(Math.abs(y-tank.p.y)<.01,'aims '+(y-tank.p.y).toFixed(2)+' m too high')
})

test('the crosshair stays on the target while the player climbs past it',()=>{
  const f=field(),player=new Player(),dt=1/60,tank=f.unit('tank',0,-40)
  player.eye.set(0,2,0)
  player.weapon=1
  player.focus(f.targets.focus(f.arena,player,true))
  let worst=0
  for(let i=0;i<90;i++){
    f.arena.time+=dt
    player.eye.y+=22*dt
    player.focus(f.targets.focus(f.arena,player),dt,f.targets.steady)
    const to=tank.p.clone().sub(player.eye)
    worst=Math.max(worst,to.addScaledVector(player.dir,-to.dot(player.dir)).length())
  }
  assert.ok(worst<.15,'trails by '+worst.toFixed(2)+' m')
})

test('once X is let go the view follows the car again',t=>{
  const d=duel(t,0,45,'patrol'),{arena,player,targets}=d
  player.focus(targets.focus(arena,player,true))
  d.step(.1)
  d.keys.add('KeyW').add('KeyA')
  const before=player.yaw
  d.step(2.5)
  const turned=Math.abs(wrapped(player.yaw-before))
  assert.ok(turned>1,'the view turned by '+turned.toFixed(2))
})

test('from the seat of a car X leads for the tool in hand',()=>{
  const f=field(),player={eye:vec(0,30,0),dir:vec(0,0,-1),weapon:4,craft:{armed:false}}
  const foe=f.unit('helicopter',30,-110,{v:vec(17,0,0)})
  foe.p.y=48
  const by=passes({f,player,foe,speed:371,drop:9.81,move:straight})
  assert.ok(by<.35,'passes at '+by.toFixed(2)+' m')
})

test('the crosshair stays on a target that the player flies past at full speed',()=>{
  const f=field(),player=new Player(),dt=1/60,tank=f.unit('tank',0,-30)
  player.eye.set(-40,2,0)
  player.weapon=1
  player.focus(f.targets.focus(f.arena,player,true))
  let worst=0
  for(let i=0;i<80;i++){
    f.arena.time+=dt
    player.eye.x+=57*dt
    player.focus(f.targets.focus(f.arena,player),dt,f.targets.steady)
    const to=tank.p.clone().sub(player.eye)
    worst=Math.max(worst,to.addScaledVector(player.dir,-to.dot(player.dir)).length())
  }
  assert.ok(worst<.15,'trails by '+worst.toFixed(2)+' m')
})
