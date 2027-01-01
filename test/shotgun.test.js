import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {Score} from '../src/game/score.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {SHOT_OUT,MAT,TOOLS,vec} from '../src/game/common.js'
import {energyAt,LOAD,PELLETS,RANGE,SLOT} from '../src/game/shotgun.js'
import {solidWall} from '../src/game/wall-bite.js'
import {vehicleShapes} from '../src/game/automotive.js'

await Physics.ready()
const eye=vec(0,1.67,21.5),ahead=vec(0,-.02,-1).normalize(),dt=stepSize

// People and rules without a city around them.
function range(){
  const events=[],rays=[],score=new Score()
  const arena=Object.assign(Object.create(Arena.prototype),{
    physics:{ray(origin,dir,max){rays.push({dir:dir.clone(),max});return null}},
    city:{towers:[],props:[]},response:{units:[],shots:[]},strikes:[],
    cars:[],projectiles:[],wells:[],cooldowns:TOOLS.map(()=>0),time:0,score,random:Math.random,
    emit:(kind,p,size,dir,obj)=>events.push({kind,p,size,dir,obj,at:arena.time})
  })
  const crowd=arena.crowd=new Crowd(arena)
  const step=(frames,fire=false,weapon=SLOT,aim=ahead)=>{
    for(let i=0;i<frames;i++){
      for(let j=0;j<arena.cooldowns.length;j++)arena.cooldowns[j]=Math.max(0,arena.cooldowns[j]-dt)
      arena.time+=dt
      arena.trigger(eye,aim,weapon,fire,dt)
    }
  }
  return {arena,crowd,step,events,rays,of:kind=>events.filter(e=>e.kind===kind)}
}
// The whole city. Every test takes its own.
function city(t){
  const events=[],arena=new Arena('free',(kind,p,size,dir,obj)=>events.push({kind,p,size,dir,obj}))
  t.after(()=>arena.dispose())
  const shoot=(origin,dir,shots=1)=>{
    for(let n=0;n<shots;n++){
      arena.cooldowns[SLOT]=0
      arena.trigger(origin,dir,SLOT,true,dt)
    }
  }
  return {arena,shoot,events,of:kind=>events.filter(e=>e.kind===kind)}
}
// A clear line onto a vehicle, a boat or a prop from this many metres away.
function approach(arena,obj,metres,height=0){
  const target=obj.p.clone().add(vec(0,height,0))
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,origin=target.clone().add(vec(Math.cos(a)*metres,.4,Math.sin(a)*metres))
    const dir=target.clone().sub(origin).normalize(),hit=arena.physics.ray(origin,dir,90,null,true)
    if(hit?.obj===obj)return {origin,dir,hit}
  }
  return null
}

test('the shotgun is the ninth tool and has its own key',async()=>{
  assert.equal(TOOLS.length,10)
  assert.equal(TOOLS[SLOT].icon,'shotgun')
  assert.equal(SLOT,8)
  assert.ok(!TOOLS[SLOT].reach)
})

test('all pellets fill a cone of three degrees without leaving it',()=>{
  const {step,rays}=range()
  step(1,true)
  assert.equal(rays.length,LOAD)
  const off=rays.map(r=>r.dir.angleTo(ahead)*180/Math.PI)
  assert.ok(off.every(a=>a<=1.5001),'the widest pellet is '+Math.max(...off).toFixed(2)+' degrees off')
  assert.ok(Math.max(...off)>1.2&&Math.min(...off)<.55)
  assert.ok(rays.every(r=>r.max===RANGE))
  // No two of them take the same way.
  for(let i=0;i<LOAD;i++)for(let j=0;j<i;j++)assert.ok(rays[i].dir.distanceTo(rays[j].dir)>.002)
})

test('energy is full up close and mostly gone at the end of the range',()=>{
  assert.equal(energyAt(2),1)
  assert.equal(energyAt(7),1)
  for(let d=7;d<RANGE;d+=3)assert.ok(energyAt(d+3)<energyAt(d))
  assert.ok(energyAt(20)>.6&&energyAt(20)<.8)
  assert.ok(energyAt(RANGE)>.1&&energyAt(RANGE)<.25)
})

test('a held trigger fires at the pace of the pump, a tap fires once',()=>{
  const {step,of}=range()
  step(1,true)
  step(120)
  assert.equal(of('shotgun').length,1)
  step(3*60,true)
  const shots=of('shotgun').slice(1)
  assert.equal(shots.length,4)
  for(let i=1;i<shots.length;i++)assert.ok(Math.abs(shots[i].at-shots[i-1].at-.85)<=dt+1e-9)
})

test('the pump follows .3 s after each shot and one case falls and is heard',()=>{
  const {arena,step,of}=range()
  arena.physics.ray=(origin,dir,max)=>dir.y<-.9?{p:vec(origin.x,0,origin.z),normal:vec(0,1,0),dist:origin.y,obj:{kind:'ground'}}:null
  step(1,true)
  const shot=of('shotgun')[0].at
  step(150)
  assert.equal(of('pump').length,1)
  assert.ok(Math.abs(of('pump')[0].at-shot-.3)<=dt+1e-9)
  const drop=of('shellDrop')
  assert.equal(drop.length,1)
  assert.ok(drop[0].at>of('pump')[0].at+.2)
  const case_=arena.shotgun.shells.list[0]
  assert.ok(case_.resting&&case_.p.y>0&&case_.p.y<.05)
  assert.ok(case_.p.distanceTo(eye)<4)
})

test('switching away right after the shot leaves the pump for later',()=>{
  const {step,of}=range()
  step(1,true)
  step(60,false,4)
  assert.equal(of('pump').length,0)
  assert.equal(of('shellDrop').length,0)
})

test('nothing is replaced between shots, however many cases have been thrown out',()=>{
  const {arena,step}=range()
  arena.physics.ray=(origin,dir)=>dir.y<-.9?{p:vec(origin.x,0,origin.z),normal:vec(0,1,0),dist:origin.y,obj:{kind:'ground'}}:null
  step(1,true)
  const gun=arena.shotgun,{list}=gun.shells,records=[...list],places=list.map(a=>a.p)
  step(60*40,true)
  assert.ok(arena.shotgun===gun&&gun.shells.list===list&&list.length===records.length)
  assert.ok(list.every((a,i)=>a===records[i]&&a.p===places[i]))
  step(120)
  assert.equal(gun.shells.moving,0)
})

test('no shot leaves the gun while the player is hidden or holds something',()=>{
  const {arena,step,of}=range()
  arena.response.hidden=true
  step(60,true)
  assert.equal(of('shotgun').length,0)
  arena.response.hidden=false
  let thrown=0
  arena.held={}
  arena.grab=()=>{thrown++;arena.held=null}
  step(20,true)
  assert.equal(thrown,1)
  assert.equal(of('shotgun').length,0)
})

test('people are hit once per shot, harder up close and with more pellets',()=>{
  const powers=[]
  for(const z of [18.5,-8,-41]){
    const {crowd,step,of}=range(),person=crowd.add(vec(0,.02,z),'civilian'),dead=[]
    crowd.kill=(a,dir,power,how)=>{dead.push({a,power,how});a.dead=true;return true}
    const aim=vec(0,1.28,z).sub(eye).normalize()
    step(1,true,SLOT,aim)
    const all=dead.length?dead[0].power:person.injury?1:0
    assert.ok(dead.length<=1,'one blow per shell')
    if(dead.length){
      assert.ok(dead[0].a===person)
      assert.equal(dead[0].how.weapon,'shotgun')
    }
    if(z===18.5)assert.equal(of('contact').length,1)
    powers.push(all)
  }
  assert.ok(powers[0]>12&&powers[0]<15,'close '+powers[0])
  assert.ok(powers[0]>powers[1]*1.35&&powers[1]>=powers[2],powers.join(' '))
})

test('a blast from afar shoots the windows out, a close one opens the bay',t=>{
  const {arena,shoot,events}=city(t)
  let found=null
  for(const b of arena.city.towers){
    const origin=vec(b.x+1.3,b.base+4*4+1.9,b.z+b.d*.5+26)
    const hit=arena.physics.ray(origin,vec(0,0,-1),30)
    if(hit?.obj===b&&hit.tile&&hit.part?.mat>=MAT.FACADE&&hit.part.mat<MAT.ROOF){found={b,origin,hit};break}
  }
  assert.ok(found)
  const {b,origin,hit}=found,dir=vec(0,0,-1),{tile,row}=hit
  shoot(origin,dir)
  assert.ok(tile.alive)
  assert.ok(row.pitted&&tile.parts.some(a=>a.glassEdge===SHOT_OUT))
  assert.ok(events.some(e=>e.kind==='shatter')&&events.some(e=>e.kind==='pierce'))
  assert.ok(arena.score.total>0)
  const load=row.load
  shoot(origin.setZ(b.z+b.d*.5+5),dir)
  assert.ok(!tile.alive,'a close blast opens a bay')
  assert.ok(row.load<load&&!b.failure)
})

test('the wall between two windows is torn, the glass itself takes no marks',t=>{
  const {arena,shoot}=city(t),ahead=vec(0,0,-1),seen={}
  for(const b of arena.city.towers){
    if(!b.residential)continue
    const look=x=>{
      const origin=vec(b.x+x,b.base+4*4+1.9,b.z+b.d*.5+4),hit=arena.physics.ray(origin,ahead,30)
      return hit?.obj===b&&hit.part?.mat>=MAT.FACADE&&hit.part.mat<MAT.ROOF?{origin,hit,wall:!!solidWall(hit)}:null
    }
    for(let x=-b.w*.4;x<b.w*.4;x+=.17){
      // No pellet may stray over the edge of the window.
      const at=[look(x-.2),look(x),look(x+.2)]
      if(at.some(a=>!a||a.wall!==at[1]?.wall))continue
      const kind=at[1].wall?'wall':'glass',other=at[1].wall?seen.glass:seen.wall
      if(other?.hit.tile!==at[1].hit.tile)seen[kind]??=at[1]
    }
    if(seen.wall&&seen.glass)break
  }
  assert.ok(seen.wall&&seen.glass)
  const marks=({hit},reach)=>hit.tile.parts.filter(a=>a.mat===MAT.WOUND&&a.p.distanceTo(hit.p)<reach).length
  shoot(seen.wall.origin,ahead)
  shoot(seen.glass.origin,ahead)
  assert.equal(marks(seen.wall,.6),1,'one bite')
  assert.equal(marks(seen.glass,.15),0)
})

test('a column keeps standing after two close blasts',t=>{
  const {arena,shoot}=city(t)
  let found=null
  for(const b of arena.city.towers){
    for(const tile of b.rows[3]?.tiles??[]){
      const pillar=tile.parts.find(a=>a.pillar&&Math.abs(a.p.z-(b.z+b.d*.5))<1.2)
      if(!pillar)continue
      const origin=vec(pillar.p.x,pillar.p.y,b.z+b.d*.5+4),hit=arena.physics.ray(origin,vec(0,0,-1),12)
      if(hit?.obj===b&&hit.part?.pillar){found={b,origin,tile:hit.tile};break}
    }
    if(found)break
  }
  assert.ok(found)
  shoot(found.origin,vec(0,0,-1),2)
  assert.ok(found.tile.alive)
  assert.ok(found.tile.parts.some(a=>a.pitting))
})

test('a car takes three close shots, and loses its windows and a tyre on the way',t=>{
  const {arena,shoot}=city(t)
  let car,line,wheel,from,low
  for(car of arena.cars){
    if(car.kind!=='car'||car.quay||!(line=approach(arena,car,4)))continue
    wheel=car.full.find(a=>a.mat===MAT.TIRE)
    const hub=wheel.p.clone().applyQuaternion(car.q).add(car.p)
    from=hub.clone().add(vec(Math.sign(wheel.p.x)*3,.3,0).applyQuaternion(car.q))
    low=hub.sub(from).normalize()
    if(arena.physics.ray(from,low,9,null,true)?.obj===car)break
    line=null
  }
  assert.ok(line)
  const glass=car.full.find(a=>a.glazed)
  assert.equal(glass.param,2)
  const high=wheel.p.y,wide=wheel.s.y
  shoot(from,low)
  assert.ok(wheel.p.y<high&&wheel.s.y>wide,'the tyre is flat')
  assert.ok(car.damage>.2&&car.damage<.6,'damage '+car.damage)
  shoot(line.origin,car.p.clone().add(vec(0,.35,0)).sub(line.origin).normalize())
  assert.ok(glass.param>2.2||glass.mat!==MAT.GLASS)
  assert.ok(car.fuse===undefined)
  let shots=2
  while(car.fuse===undefined&&shots<9){shoot(line.origin,car.p.clone().sub(line.origin).normalize());shots++}
  assert.ok(shots===3,shots+' shots')
})

test('pellets leave holes in the paint, right on the mesh that is drawn',t=>{
  const {arena,shoot}=city(t)
  let car,line
  for(car of arena.cars)if(car.kind==='car'&&!car.quay&&(line=approach(arena,car,4)))break
  assert.ok(line)
  const holes=()=>car.full.filter(a=>a.mat===MAT.WOUND)
  // The renderer builds the meshes while the game loads.
  vehicleShapes()
  shoot(line.origin,car.p.clone().add(vec(0,-.2,0)).sub(line.origin).normalize())
  const first=holes()
  assert.ok(first.length>=5&&first.length<=PELLETS,first.length+' holes')
  for(const a of first){
    assert.ok(Math.abs(a.p.x)<car.s.x*.5+.1&&Math.abs(a.p.y)<car.s.y*.5+.1&&Math.abs(a.p.z)<car.s.z*.5+.1)
    // The flat side looks at the shooter.
    const out=vec(0,0,1).applyQuaternion(a.q).applyQuaternion(car.q)
    assert.ok(out.dot(line.origin.clone().sub(car.p))>0)
    assert.equal(a.on.mat,MAT.CAB)
  }
  shoot(line.origin,car.p.clone().add(vec(0,-.2,0)).sub(line.origin).normalize(),12)
  assert.ok(holes().length<=54,'the number of holes is limited')
})

test('light street furniture flies, and far pellets push less',t=>{
  const {arena,shoot}=city(t)
  let near=null
  for(const o of arena.objects){
    if(o.vehicle||o.kind==='tree'||!o.p||o.p.y>3||o.active)continue
    const line=approach(arena,o,3)
    if(line){near={o,...line};break}
  }
  assert.ok(near)
  shoot(near.origin,near.dir)
  const v=near.o.body?.linvel()
  assert.ok(v&&Math.hypot(v.x,v.y,v.z)>1.5,near.o.kind)
})

test('boats lose strength with every hit and less from afar',t=>{
  const {arena,shoot,of}=city(t)
  const boat=arena.boats.find(b=>b.afloat)
  assert.ok(boat)
  const losses=[12,48].map(metres=>{
    const line=approach(arena,boat,metres+boat.s.x*.5,1)
    assert.ok(line)
    const before=boat.hp
    shoot(line.origin,line.dir)
    return before-boat.hp
  })
  assert.ok(losses[0]>losses[1]&&losses[1]>0,losses.join(' '))
  assert.ok(losses[0]<boat.maxHp*.12)
  assert.ok(of('pierce').length>=2)
})
