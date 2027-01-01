import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {stepSize as dt} from '../src/game/physics.js'
import {onLand} from '../src/game/world.js'
import {draftOf} from '../src/game/flood-float.js'
import {STREET,flat,town} from './helpers/flood-town.js'

test('a car floats up, drifts with the current and comes to rest on the ground',t=>{
  const {arena,flood,player,comeTo,drain,run}=town(t)
  run(dt)
  const car=arena.cars.filter(c=>!c.active&&c.body&&onLand(c.p.x,c.p.z,20)).sort((a,b)=>flat(a.p,player.eye)-flat(b.p,player.eye))[0]
  const from=car.p.clone(),rest=car.p.y
  comeTo(car.p.x,car.p.z,-.3)
  let high=0
  run(7,()=>{high=Math.max(high,car.p.y)})
  assert.ok(car.floated>=0,'the water has taken the car')
  assert.ok(high>rest+1.2,`it floats, highest ${high.toFixed(1)} m`)
  assert.ok(flat(car.p,from)>8,`it drifts, ${flat(car.p,from).toFixed(1)} m`)
  // Some come to lie on others, but most swim.
  const depths=arena.cars.filter(c=>c.active&&c.floated>=0&&flat(c.p,player.eye)<70)
    .map(c=>flood.levelAt(c.p.x,c.p.z)-c.p.y+c.s.y*.5).sort((a,b)=>a-b)
  const deep=depths[depths.length>>1]
  assert.ok(depths.length>4&&deep>.2&&deep<1.4,`they lie in the water and not under it, ${deep?.toFixed(2)} m deep`)
  drain()
  assert.ok(!flood.active)
  if(car.body){
    // drain() skips most of the ebb. Give a car sliding off another car
    // two seconds of real physics, then check it stays put for half a second.
    run(2)
    run(.5,()=>{
      assert.ok(car.body,'still in the city')
      const v=car.body.linvel()
      assert.ok(Math.hypot(v.x,v.y,v.z)<.3,'it stands still')
    })
    // The wave can leave one on the canopy of a house, which then carries it.
    const under=arena.physics.ray(car.p,vec(0,-1,0),car.s.y,car)
    assert.ok(car.p.y<rest+3.2||under&&car.p.y<=high,`it is on the ground or on something solid, ${car.p.y.toFixed(1)} m`)
  }
  assert.ok(car.unpaid&&arena.score.total===0,'nobody is paid for it')
})

test('nobody pays for what the wave knocks over, and nobody calls the police',t=>{
  const {arena,flood,player,run}=town(t,{police:true})
  run(dt)
  // A car slides from the middle of the avenue into a lamp post.
  const nearest=list=>list.sort((a,b)=>flat(a.p,player.eye)-flat(b.p,player.eye))[0]
  const crash=()=>{
    const car=nearest(arena.cars.filter(c=>!c.active&&c.body&&!c.wrecked)),lamp=nearest(arena.objects.filter(o=>o.kind==='lamp'&&!o.active&&Math.abs(o.p.x)<16))
    arena.activate(car)
    car.p.set(STREET+Math.sign(lamp.p.x)*2,car.s.y*.5+.4,lamp.p.z)
    car.body.setTranslation(car.p,true)
    car.body.setLinvel({x:Math.sign(lamp.p.x)*24,y:0,z:0},true)
    run(.9)
    return lamp.active
  }
  flood.start({from:'south'})
  assert.ok(crash(),'the lamp post is down')
  assert.ok(arena.score.total===0,`no points, ${arena.score.total}`)
  assert.ok(arena.response.points===0&&arena.response.level===0,'no stars')
  flood.stop()
  assert.ok(crash(),'the next one too')
  assert.ok(arena.score.total>0,'the same crash counts on a dry day')
})

test('a tank holds where a car is swept away',t=>{
  const {arena,flood,comeTo}=town(t)
  comeTo(STREET,30,2)
  const pushed=(kind,mass,s)=>{
    const v={x:0,y:0,z:0}
    const o={kind,mass,s,vehicle:kind==='car',military:kind==='tank',serial:1,p:{x:STREET,y:s.y*.5,z:30},q:{x:0,y:0,z:0,w:1},
      body:{linvel:()=>v,setLinvel:a=>Object.assign(v,{x:a.x,y:a.y,z:a.z}),angvel:()=>({x:0,y:0,z:0}),setAngvel(){},isSleeping:()=>false}}
    flood.floats.push(o,.1,flood.origin)
    return -v.z
  }
  const car=pushed('car',1.48,{x:2,y:1.62,z:4.56}),tank=pushed('tank',57.6,{x:3.52,y:2.72,z:7.6})
  assert.ok(car>4*tank,`car ${car.toFixed(2)} m/s, tank ${tank.toFixed(2)} m/s after a tenth of a second`)
  assert.ok(draftOf({kind:'tank',military:true,mass:57.6,s:{x:3.52,y:2.72,z:7.6}})>7,'a tank never swims')
  assert.ok(arena.score.total===0)
})

test('the front opens ground floors and leaves sound houses standing',t=>{
  const {arena,flood,cues,comeTo,drain,run}=town(t,{eye:[STREET,1.7,60]})
  run(dt)
  const loads=new Map(arena.city.towers.map(b=>[b,b.rows[0]?.load]))
  comeTo(STREET,110,0)
  run(9)
  const opened=arena.city.towers.filter(b=>b.rows[0]&&b.rows[0].load<loads.get(b))
  assert.ok(opened.length>=2,`${opened.length} houses have lost panels`)
  assert.ok(opened.every(b=>!b.failure&&b.rows[0].load>=b.rows[0].capacity*.8),'none is about to fall')
  assert.ok(cues.some(c=>c.kind==='floodHit'))
  assert.ok(arena.score.total===0,'no points')
  assert.ok(!arena.score.stars&&!arena.response?.level,'no stars')
  assert.ok(flood.active)
})

test('without a flood nothing is done, and a new start finds no trace of the last one',t=>{
  const {arena,flood,comeTo,drain,run}=town(t)
  let asked=0
  for(const part of flood.parts){
    const {step}=part
    part.step=function(...a){asked++;return step.apply(this,a)}
  }
  run(.5)
  assert.equal(asked,0)
  comeTo(STREET,30,1)
  run(3)
  assert.ok(asked>0)
  flood.stop()
  assert.equal(flood.field,null)
  assert.equal(flood.parts.find(p=>p.list).list.length,0)
  assert.equal(flood.floats.drifting.length,0)
  assert.ok(flood.start({from:'south'}),'it can start again')
  flood.dispose()
  assert.equal(flood.parts.length,0)
  assert.equal(flood.floats.tow.lost.length,0)
})
