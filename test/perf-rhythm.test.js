import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {CrowdSim} from '../src/game/crowd-sim.js'
import {Physics} from '../src/game/physics.js'
import {PITCH,vec} from '../src/game/common.js'

const dt=1/60,TICKS=48
await Physics.ready()
const people=()=>{
  const arena={city:{towers:[],props:[]},cars:[],ruins:[],physics:{ray:()=>null},response:{units:[],hidden:true},fx:{fires:[]}}
  return arena.crowd=new Crowd(arena)
}

const old=s=>s.d<120?1:4
const every=(some,ticks,name)=>{
  assert.ok(some.length>4,`${name}: ${some.length} drivers`)
  assert.ok(some.every(s=>s.n===TICKS/(typeof ticks==='function'?ticks(s):ticks)),`${name}: ${some.map(s=>s.n).join(' ')}`)
}

// One city, looked at from several places. Every decision of a calm driver sets
// a new acceleration, and nothing else does, so that is what is counted.
test('Drivers decide as often as ever wherever the player could notice it',async t=>{
  const arena=new Arena('free',()=>{}),{trafficGrid:grid,alarm:{sirens}}=arena
  t.after(()=>arena.physics.dispose())
  const player={eye:vec(0,2,0),dir:vec(0,0,-1),velocity:vec(),vanished:true,traffic:{aboard:false}}
  const {eye,dir}=player,step=n=>{for(let i=0;i<n;i++)arena.step(dt,{origin:eye,dir})}
  const place=({p})=>{
    const way=p.clone().sub(eye),d=way.length(),cos=way.dot(dir)/d
    // Leave out whoever may come to another ring within the count.
    return {d,sight:cos>.35,sure:![60,120,240].some(edge=>Math.abs(d-edge)<14)&&Math.abs(cos-.35)>.12}
  }
  const count=()=>{
    step(10)
    const drivers=arena.cars.filter(c=>c.speed&&!c.quay&&place(c).sure).map(car=>{
      const seen={car,...place(car),n:0},was=car.accel
      let accel=was
      Object.defineProperty(car,'accel',{configurable:true,get:()=>accel,set(v){seen.n++;accel=v}})
      seen.end=()=>Object.defineProperty(car,'accel',{configurable:true,writable:true,enumerable:true,value:accel})
      return seen
    })
    step(TICKS)
    for(const s of drivers)s.end()
    return drivers.filter(({car})=>!car.nerve&&!car.active&&grid.quiet(car))
  }

  await t.test('those in the picture and beside him, others half as often',()=>{
    grid.player=player
    const calm=count()
    every(calm.filter(s=>s.sight),old,'in the picture')
    every(calm.filter(s=>s.d<60),1,'beside the player')
    every(calm.filter(s=>!s.sight&&s.d>60&&s.d<120),2,'behind him')
    every(calm.filter(s=>!s.sight&&s.d>120&&s.d<240),4,'further behind him')
    every(calm.filter(s=>!s.sight&&s.d>240),8,'far behind him')
  })
  await t.test('everyone around a vehicle that he drives',()=>{
    player.traffic.aboard=true
    every(count().filter(s=>s.d<120),1,'around his car')
    player.traffic.aboard=false
  })
  await t.test('everyone, when nobody knows where he looks',()=>{
    grid.player=null
    every(count(),old,'without a player')
    grid.player=player
  })
  await t.test('whoever is on the street of a siren or comes to a junction that is kept free',()=>{
    // From north of the city, looking away from it. A siren on a short stretch
    // of one street, so that most drivers on it have not moved over yet, and
    // one junction beside it.
    const line=-2*PITCH,cross=PITCH,{update}=sirens
    eye.z=-1900
    sirens.update=function(...a){
      update.apply(this,a)
      this.mark(1,line,-2*PITCH,-PITCH,1.2)
      this.hold(grid,cross,line+PITCH)
    }
    const calm=count(),on=({car})=>sirens.streets[car.street].length>0||!!car.turn&&sirens.streets[car.turn.street].length>0
    assert.ok(calm.every(s=>!s.sight&&s.d>240))
    every(calm.filter(s=>sirens.streets[s.car.street].length&&!s.car.sway&&!s.car.lean),4,'on the street of the siren')
    const held=calm.filter(s=>!on(s)&&grid.inBox[grid.junction(s.car,Math.ceil(s.car.along/PITCH))]===3)
    assert.ok(held.length>0&&held.every(s=>s.car.rhythm===4),`${held.length} before the junction that is kept free`)
    assert.ok(calm.filter(s=>s.n===TICKS/8).length>40,'the others are not disturbed')
    sirens.update=update
  })
  await t.test('whoever is near a landing craft',()=>{
    // The craft exists only for the drivers, until the solver runs.
    const {physics,landings}=arena,{step:solve}=physics,{update}=sirens,craft=[{p:vec(0,0,0)}]
    sirens.update=function(...a){update.apply(this,a);arena.landings=craft}
    physics.step=function(...a){arena.landings=landings;return solve.apply(this,a)}
    const calm=count(),off=({car})=>Math.hypot(car.p.x,car.p.z)
    every(calm.filter(s=>off(s)<100),4,'near the craft')
    assert.ok(calm.filter(s=>off(s)>140&&s.n===TICKS/8).length>40,'the others are not disturbed')
    sirens.update=update
    physics.step=solve
  })
  await t.test('and whoever comes into the picture decides in that very step',()=>{
    step(8)
    const far=arena.cars.filter(c=>c.rhythm===8)
    assert.ok(far.length>200)
    dir.z=1
    step(1)
    assert.equal(far.filter(c=>c.rhythm===8&&place(c).sight).length,0)
    dir.z=-1
  })
})

test('Only calm people too far away to be drawn think half as often, and never near a vehicle in a hurry',()=>{
  const c=people(),eye=vec()
  c.arena.detail=2
  c.step(dt,eye)
  const a=c.people.find(p=>p.role==='civilian'&&!p.crossing&&!p.dodge&&!(p.heardAt>0)),sq=d=>d*d
  const period=d=>{
    let most=0
    const from=c.tick
    for(let i=0;i<12;i++){c.tick=from+i;most=Math.max(most,c.span(a,sq(d)))}
    c.tick=from
    return most
  }
  assert.deepEqual([20,50,100,150,170].map(period),[1,2,3,6,6])
  assert.deepEqual([179,400].map(period),[12,12])
  for(const [key,value,calm] of [['panic',5,0],['crossing',true,false],['dodge',true,false]]){
    a[key]=value
    assert.equal(period(400),key==='panic'?3:6,key)
    a[key]=calm
  }
  a.heardAt=c.time+3.5*dt
  assert.ok(period(400)<=4,'a bang reaches everyone in time')
  a.heardAt=0
  const unit={p:a.p.clone().add(vec(90,0,0)),stopped:false,hp:100}
  c.hurry({response:{units:[unit]}})
  assert.equal(period(400),6,'a siren near by')
  unit.stopped=true
  c.hurry({response:{units:[unit]},landings:[{p:a.p.clone().add(vec(0,0,100))}]})
  assert.equal(period(400),6,'a landing craft near by')
  c.hurry({response:{units:[unit]},landings:[{p:a.p.clone().add(vec(0,0,130))}]})
  assert.equal(period(400),12)
  a.role='patrol'
  assert.equal(period(400),1)
})

test('Unseen people cover the same ground as with a decision on every tick',()=>{
  const walk=()=>{
    const c=people(),far=vec(0,2,1500),at=c.people.map(a=>a.p.clone())
    let way=0,stuck=0
    for(let i=1;i<=15*60;i++){
      c.step(dt,far)
      if(i%60)continue
      for(let k=0;k<at.length;k++){
        const a=c.people[k],d=Math.hypot(a.p.x-at[k].x,a.p.z-at[k].z)
        way+=d
        if(d<.05)stuck++
        at[k].copy(a.p)
      }
    }
    return {way,stuck}
  }
  const seldom=walk(),{span}=CrowdSim.prototype
  CrowdSim.prototype.span=()=>1
  let always
  try{always=walk()}finally{CrowdSim.prototype.span=span}
  assert.ok(Math.abs(seldom.way/always.way-1)<.03,`${seldom.way} m against ${always.way} m`)
  assert.ok(seldom.stuck<=always.stuck*1.15+30,`${seldom.stuck} rests against ${always.stuck}`)
})
