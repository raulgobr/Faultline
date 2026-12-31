import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FORWARD,vec} from '../src/game/common.js'
import {resolveContact} from '../src/game/outcomes.js'
import {MOOD} from '../src/game/crowd-mood.js'
import {VOLLEY} from '../src/game/soldier-fire.js'
import {DUTY,armyScene,dt,inside} from './helpers/army-scene.js'
import {groundFloor,roomAt} from '../src/game/soldier-rooms.js'

const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// A street with a row of standing vans on both sides and corner buildings.
const street={eye:vec(0,1.67,0),
  towers:[[28,-28,30,30],[-28,-28,30,30],[28,-84,30,30],[-28,-84,30,30]],
  cars:[[4.9,-22],[-4.9,-30],[4.9,-38],[-4.9,-44],[4.9,-52],[-4.9,-58]]}

test('FIGHT-01 the squad runs from cover to cover and hides behind something solid',t=>{
  const s=armyScene(t,street),{arena,run,player}=s
  s.truck(1.9,-66)
  let hidden=0,covered=0,most=0
  run(26,()=>{
    for(const a of s.army.men){
      if(a.airborne)continue
      assert.ok(!inside(arena,a.p,.1),'nobody walks through a wall or a car')
    }
    most=Math.max(most,s.of(DUTY.RUN).length)
    for(const a of s.of(DUTY.HIDE)){
      if(flat(a.p,a.soldier.post.hide)>.3)continue
      hidden++
      const from=vec(a.p.x,.7,a.p.z),d=player.eye.clone().sub(from)
      if(arena.physics.responseRay(from,d.clone().normalize(),d.length()-.1))covered++
    }
  })
  assert.ok(hidden>500&&covered/hidden>.9,`${covered} of ${hidden}`)
  // Bounds: a team at a time, once everybody is off the truck.
  assert.ok(most<=7)
  assert.ok(Math.min(...s.army.men.map(a=>flat(a.p,player.eye)))<44,'they close in')
})

test('FIGHT-02 two soldiers never share a post, and nobody waits in the middle of the street',t=>{
  const s=armyScene(t,street),{run}=s
  s.truck(1.9,-66)
  run(16)
  let close=0,samples=0
  run(8,()=>{
    const men=s.army.men.filter(a=>a.soldier.post.obj)
    for(let i=0;i<men.length;i++)for(let j=0;j<i;j++){
      samples++
      const p=men[i].soldier.post.hide,q=men[j].soldier.post.hide
      if(Math.abs(p.x-q.x)<1.7&&Math.abs(p.z-q.z)<1.7)close++
    }
  })
  assert.ok(samples>2000)
  assert.equal(close,0)
})

test('FIGHT-03 they fire bursts of three to five, one in three rounds is a tracer, and only some fire at a time',t=>{
  const s=armyScene(t,street),{r,run,events}=s,shooters=new Map(),launch=r.launch.bind(r)
  let dark=0,bright=0,most=0
  r.launch=(...args)=>{
    const done=launch(...args),shooter=args[6]
    if(done&&shooter.soldier){
      const list=shooters.get(shooter)||shooters.set(shooter,[]).get(shooter)
      list.push(r.arena.time)
      const shot=r.shots.at(-1)
      assert.ok(shot.rifle)
      if(shot.dark)dark++
      else bright++
    }
    return done
  }
  s.truck(1.9,-66)
  run(24,()=>{most=Math.max(most,s.army.men.filter(a=>a.soldier.burst>0).length)})
  const bursts=[]
  for(const times of shooters.values()){
    let n=1
    for(let i=1;i<=times.length;i++){
      if(i<times.length&&times[i]-times[i-1]<.2){n++;continue}
      if(i<times.length)bursts.push(n)
      n=1
    }
  }
  assert.ok(bursts.length>15)
  assert.ok(bursts.every(n=>n>=1&&n<=5)&&bursts.filter(n=>n>=3).length/bursts.length>.85,bursts.join())
  assert.ok(Math.abs(dark/bright-2)<.35,`${dark} dark, ${bright} bright`)
  assert.ok(most<=VOLLEY)
  const flashes=events.filter(e=>e.kind==='rifle')
  assert.equal(flashes.length,dark+bright)
  assert.ok(flashes.every(e=>Math.abs(e.dir.length()-1)<.01))
})

test('FIGHT-04 no round is fired through a comrade or without a line to the target',t=>{
  const s=armyScene(t,street),{r,c,run,player}=s,launch=r.launch.bind(r)
  let starts=0
  const last=new Map()
  r.launch=(unit,p,dir,speed,spread,heavy,shooter,round)=>{
    if(shooter.soldier&&!(r.arena.time-last.get(shooter)<.2)){
      starts++
      const other=c.personRay(p,dir,12)
      assert.ok(!other||other.person===shooter)
      const to=player.eye.clone().sub(p),d=to.length()
      assert.ok(!r.arena.physics.responseRay(p,to.normalize(),d-.1))
    }
    last.set(shooter,r.arena.time)
    return launch(unit,p,dir,speed,spread,heavy,shooter,round)
  }
  s.truck(1.9,-66)
  run(22)
  assert.ok(starts>10)
})

test('FIGHT-05 a rifle round hurts more than a pistol round, and the player still survives a whole volley',t=>{
  const {r,arena}=armyScene(t)
  arena.time=10
  const hit=rifle=>{
    r.hp=100
    r.lastHurt=-10
    r.hurt({heavy:false,rifle,v:vec(0,0,1),p:vec()})
    return 100-r.hp
  }
  assert.ok(hit(true)>hit(false))
  r.hp=100
  r.lastHurt=-10
  // Two seconds in which every round of six rifles hits.
  for(let i=0;i<120;i++){
    arena.time+=dt
    for(let k=0;k<6;k++)r.hurt({heavy:false,rifle:true,v:vec(0,0,1),p:vec()})
  }
  assert.ok(r.hp>90,`${r.hp}`)
})

test('FIGHT-06 a wounded soldier goes down, a comrade kneels beside him, and a dead one is counted',t=>{
  const s=armyScene(t,street),{arena,c,run}=s
  s.truck(1.9,-66)
  run(17)
  const a=s.army.men.find(b=>b.soldier.duty===DUTY.HIDE&&s.army.men.some(o=>o!==b&&flat(o.p,b.p)<11))
  resolveContact(c,{person:a,p:a.p.clone(),bodyPart:'leg'},FORWARD,3.8,'auto')
  assert.ok(a.injury?.down&&!a.dead)
  let shots=0,helped=false
  const before=a.lastShot
  run(4.5,()=>{
    if(a.injury?.pause>0&&a.lastShot!==before)shots++
    helped||=s.army.men.some(b=>b.soldier.friend===a&&b.act===MOOD.TREATING&&b.crouch>.8&&flat(b.p,a.p)<1.6)
  })
  assert.ok(!shots&&helped)
  const count=arena.score.fatalities.trooper
  c.kill(a,vec(0,1,1),6)
  run(.5)
  assert.equal(arena.score.fatalities.trooper,count+1)
  assert.ok(!s.army.men.includes(a)&&s.army.men.every(b=>b.soldier.friend!==a))
})

test('FIGHT-07 after the player vanishes nobody fires, and pairs search the corners around the last place',t=>{
  const s=armyScene(t,street),{r,run,player,events}=s
  s.truck(1.9,-66)
  run(15)
  const last=r.lastKnown.clone()
  player.vanished=true
  run(.2)
  const shots=events.filter(e=>e.kind==='rifle').length,start=new Map(s.army.men.map(a=>[a,flat(a.p,last)]))
  run(14)
  assert.equal(events.filter(e=>e.kind==='rifle').length,shots)
  assert.ok(s.army.men.every(a=>a.soldier.duty===DUTY.SEARCH))
  const {sweep}=s.army.squads[0],aims=sweep.map(o=>o.node).filter(Boolean)
  assert.ok(aims.length>=3&&new Set(aims).size===aims.length,'every pair has a corner of its own')
  assert.ok(s.army.men.filter(a=>flat(a.p,last)<start.get(a)-4).length>=4)
  // Partners stay together.
  for(const pair of [0,1,2,3]){
    const [a,b]=s.army.men.filter(o=>o.soldier.pair===pair)
    if(a&&b)assert.ok(flat(a.p,b.p)<9)
  }
  player.vanished=false
  player.eye.set(0,1.67,-20)
  run(9)
  assert.ok(events.filter(e=>e.kind==='rifle').length>shots,'they find him again')
})

test('FIGHT-08 soldiers report what they see even when their truck is gone',t=>{
  const s=armyScene(t,street),{r,run,player}=s,u=s.truck(1.9,-66)
  run(14)
  r.damage(u,u.p.clone(),1e3)
  run(.6)
  assert.ok(!r.units.some(o=>o.hp>0))
  let seen=0
  run(5,()=>{if(r.sighted())seen++})
  assert.ok(seen>60)
  player.eye.set(400,1.67,0)
  run(.6)
  assert.ok(!r.sighted()&&r.hadObservers)
})

test('FIGHT-09 they run out of the way of a falling building, across its path and not along it',t=>{
  const s=armyScene(t,street),{c,run}=s
  s.truck(1.9,-66)
  run(16)
  const p=s.army.men[0].p.clone(),zone={p:p.clone()}
  const strip={x:p.x,z:p.z-30,dx:0,dz:1,half:9,until:c.time+9,
    escape:n=>Math.abs(n.x-p.x)}
  const under=(x,z)=>Math.abs(x-strip.x)<strip.half&&z>strip.z-2&&z<strip.z+70
  c.danger.strip=(x,z)=>under(x,z)?strip:null
  const caught=s.army.men.filter(a=>under(a.p.x,a.p.z))
  assert.ok(caught.length>1&&zone)
  run(4.5)
  assert.ok(caught.filter(a=>!a.dead&&under(a.p.x,a.p.z)).length<=caught.length*.25)
  run(4)
  assert.ok(s.army.men.every(a=>!under(a.p.x,a.p.z)))
})

test('FIGHT-10 in the open they kneel, and under fire they lie flat with a lower head',t=>{
  const s=armyScene(t),{c,run}=s
  s.truck(1.9,-40)
  run(8)
  assert.ok(s.of(DUTY.OPEN).length>4)
  let crouched=0
  run(1,()=>{crouched=Math.max(crouched,s.army.men.filter(a=>a.crouch>.9).length)})
  assert.ok(crouched>3)
  const a=s.of(DUTY.OPEN)[0],height=y=>c.personRay(vec(a.p.x-3,a.p.y+y,a.p.z),vec(1,0,0),6)?.person===a
  c.event('pierce',a.p.clone(),1.8)
  run(1.2)
  assert.ok(a.prone>.9&&!height(1),'a shot at chest height passes over him')
})

test('FIGHT-11 at most eight sight lines per step, also with three squads',t=>{
  const s=armyScene(t,street),{arena,run}=s
  s.truck(1.9,-66)
  s.truck(1.9,-80)
  s.truck(1.9,-94)
  run(12)
  assert.equal(s.army.men.length,24)
  const ray=arena.physics.responseRay.bind(arena.physics)
  let rays=0,peak=0,inArmy=false
  const step=s.c.step.bind(s.c)
  arena.physics.responseRay=(...args)=>{if(inArmy)rays++;return ray(...args)}
  s.c.step=(...args)=>{inArmy=true;rays=0;const v=step(...args);peak=Math.max(peak,rays);inArmy=false;return v}
  run(12)
  assert.ok(peak>0&&peak<=8,`${peak}`)
})

test('FIGHT-12 a team lines up on both sides of the door of the building the player is in',t=>{
  const s=armyScene(t,{...street,towers:[[28,-28,31.2,31.2],...street.towers.slice(1)]}),{arena,run,player}=s
  s.truck(1.9,-50)
  run(10)
  const tower=arena.city.towers[0]
  // He is upstairs. On the ground floor they would go in after him.
  arena.inside={tower,floor:2}
  player.eye.set(tower.x,9.2,tower.z)
  run(15)
  const team=s.of(DUTY.DOOR),{door}=s.army.squads[0],sides=[0,0]
  assert.equal(team.length,4)
  for(const a of team){
    const x=a.p.x-door.p.x,z=a.p.z-door.p.z,out=x*door.dir.x+z*door.dir.z,along=x*door.dir.z-z*door.dir.x
    assert.ok(out>.4&&out<2&&Math.abs(along)>door.width*.5&&Math.abs(along)<5,'close to the wall beside the way in')
    sides[along>0?1:0]++
  }
  assert.deepEqual(sides,[2,2])
})

test('FIGHT-13 nobody fires into his own cover while he steps back behind it',t=>{
  const s=armyScene(t,street),{r,arena,run}=s,launch=r.launch.bind(r)
  let rounds=0,retreating=0,wasted=0
  r.launch=(unit,p,dir,speed,spread,heavy,shooter,round)=>{
    const shot=launch(unit,p,dir,speed,spread,heavy,shooter,round)
    if(!shot||!round)return shot
    rounds++
    if(shooter.soldier.duty===DUTY.HIDE&&shooter.speed>.6)retreating++
    if(arena.physics.responseRay(p,dir,2)?.obj===shooter.soldier.post.obj)wasted++
    return shot
  }
  s.truck(1.9,-66)
  run(32)
  assert.ok(rounds>150)
  assert.equal(retreating,0)
  assert.ok(wasted<rounds*.01,`${wasted} of ${rounds}`)
})

test('FIGHT-14 they go in after the enemy, door by door and through no wall, and come out when he has left',t=>{
  const s=armyScene(t,{...street,towers:[[28,-28,31.2,31.2],...street.towers.slice(1)]}),{arena,r,c,run,player}=s
  s.truck(1.9,-50)
  run(10)
  const tower=arena.city.towers[0],floor=groundFloor(tower),entry=()=>s.army.squads[0].door
  arena.inside={tower,floor:0}
  // He stands in the room that is the most doors away from the street.
  const hall=roomAt(floor,vec(28,0,-28)),{x0,x1,z0,z1}=floor.rooms[hall]
  player.eye.set((x0+x1)/2,1.67,(z0+z1)/2)
  r.lastKnown.copy(player.eye)
  let most=0,through=0,closest=99,steps=0
  const watch=()=>{
    const men=s.army.men.filter(a=>a.indoor===tower)
    most=Math.max(most,men.length)
    for(const a of men){
      steps++
      closest=Math.min(closest,Math.hypot(a.p.x-player.eye.x,a.p.z-player.eye.z))
      if(floor.walls.some(w=>a.p.x>w.x0-.03&&a.p.x<w.x1+.03&&a.p.z>w.z0-.03&&a.p.z<w.z1+.03))through++
    }
  }
  run(34,watch)
  assert.ok(entry()&&most>1&&most<=4,`${most} inside`)
  assert.ok(closest<7,`nearest ${closest.toFixed(1)} m`)
  assert.ok(steps>600)
  assert.equal(through,0)
  // He has left on the other side.
  arena.inside=null
  player.eye.set(1.9,1.67,30)
  r.lastKnown.copy(player.eye)
  run(26,watch)
  assert.equal(through,0)
  assert.equal(s.army.men.filter(a=>a.indoor||a.soldier.inside).length,0)
  assert.equal(c.indoors,0)
})

test('FIGHT-15 a squad that has not met the enemy yet goes on until it sees him',t=>{
  // He stands round the corner of a house, and a helicopter reports where.
  const s=armyScene(t,{eye:vec(40,1.67,1),towers:[[28,28,30,30],[-28,28,30,30],[28,-28,30,30],[-28,-28,30,30]],
    cars:[[-6.4,30],[6.4,20],[-6.4,14],[6.4,33],[14,-6.4,'x'],[24,6.4,'x'],[-14,6.4,'x']]}),{r,run}=s
  r.sighted=()=>true
  s.truck(1.9,34)
  let off=null,met=null
  run(24,time=>{
    if(off===null&&s.army?.men.length)off=time
    if(met===null&&s.army?.men.some(a=>a.soldier?.sees))met=time
  })
  // Bound by bound, as under fire, this took more than 17 seconds.
  assert.ok(met!==null&&met-off<15,met===null?'never':(met-off).toFixed(1))
})
