import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {Gearbox,engineOf} from '../src/game/audio-drive.js'
import {district} from '../src/game/district.js'
import {gates} from '../src/game/street-graph.js'
import {dt,stage} from './helpers/sound-stage.js'

const car=(kind,extra={})=>({obj:{kind,p:vec(),...extra},name:kind,throttle:0,speed:0,hp:100,maxHp:100})
const pitchOf=loop=>loop.node.playbackRate.value
const NEW=/^(own|heavy|vessel|torch|ambulance)/

test('an engine runs only while somebody drives, and climbs through its gears',t=>{
  const s=stage(t),{player}=s
  s.run(1)
  assert.ok(!s.loop('own engine'))
  const craft=player.craft=car('car')
  s.run(1.5)
  const idle=pitchOf(s.loop('own engine'))
  craft.throttle=1;craft.speed=9
  s.run(1.5)
  assert.ok(pitchOf(s.loop('own engine'))>idle*2)
  player.craft=null
  s.run(2)
  assert.ok(!s.audio.loops.live.has('own engine')&&!s.audio.loops.live.has('own road'))
})
test('the car at the wheel is no passing traffic, also when it has just been one',t=>{
  const s=stage(t),drives=(x,z)=>({kind:'car',p:vec(x,1,z),velocity:14,axis:0,sign:1}),own=drives(1,-4)
  s.arena.cars=[own]
  s.arena.physics={driven:null}
  s.run(1)
  assert.ok(s.loop('motor')&&s.loop('tyres'))
  // The city is searched for the nearest car a few times a second only.
  s.arena.physics.driven=own
  s.run(.1)
  assert.ok(!s.loop('motor')&&!s.loop('tyres'))
  s.run(2)
  assert.ok(!s.loop('motor')&&!s.loop('tyres'))
  s.arena.cars.push(drives(12,-9))
  s.run(1)
  assert.ok(s.loop('motor')&&s.loop('tyres'))
})
test('the siren of the player goes with the key, calms down and ends when he gets out',t=>{
  const s=stage(t),{player}=s,level=()=>s.loop('own siren')?.gain.gain.value??0
  for(const [kind,texture] of [['patrol','siren'],['engine','siren'],['ambulance','hilo']]){
    const craft=player.craft=car(kind)
    s.run(1)
    assert.ok(!s.loop('own siren'),kind)
    craft.siren=true
    s.run(1)
    const first=level()
    assert.ok(first>.05&&s.texture(s.loop('own siren'))===texture,kind)
    s.run(15)
    assert.ok(level()<first*.75&&level()>first*.3)
    craft.siren=false
    s.run(2)
    assert.ok(!s.audio.loops.live.has('own siren'))
    craft.siren=true
    s.run(1)
    assert.ok(level()>first*.8)
    player.craft=null
    s.run(2)
    assert.ok(!s.audio.loops.live.has('own siren'))
  }
})
test('a tunnel at the end of a harbour road throws everything back',t=>{
  const s=stage(t),{eye,audio}=s,slap=()=>Math.min(...audio.mix.slaps.map(a=>a.level.gain.value))
  const {k,x,z}=gates[0],into=k===1?1:-1
  eye.set(x+into*8,1.7,z)
  s.run(1)
  const inside=slap()
  assert.ok(inside>.4&&audio.mix.halls.street.level.gain.value>.9)
  // Twenty metres in front of it there is only the open shore.
  eye.set(x+into*30,1.7,z)
  s.run(1.5)
  assert.ok(slap()<inside*.3)
})
test('a gear box shifts up under load and never runs beyond its limit',()=>{
  const box=new Gearbox(),spec=engineOf({kind:'car'}),shifts=[]
  for(let v=0,gear=0;v<40;v+=.06){
    box.step(spec,v,1,dt)
    if(box.gear!==gear)shifts.push(gear=box.gear)
    assert.ok(box.revs<=spec.top*1.07&&box.revs>=spec.idle*.9)
  }
  assert.deepEqual(shifts,[1,2,3,4])
  for(let v=40;v>0;v-=.2)box.step(spec,v,0,dt)
  assert.equal(box.gear,0)
})
test('tracks rattle with the speed of a tank and are still when it stands',t=>{
  const s=stage(t),craft=s.player.craft=car('tank')
  s.run(1.5)
  assert.ok(s.loop('own engine')&&!s.loop('own tracks'))
  craft.speed=4;craft.throttle=.6
  s.run(1.5)
  const slow=pitchOf(s.loop('own tracks')),quiet=s.loop('own tracks').gain.gain.value
  craft.speed=12
  s.run(1.5)
  assert.ok(pitchOf(s.loop('own tracks'))>slow*1.8&&s.loop('own tracks').gain.gain.value>quiet*1.3)
  // From a tank straight into a car: nothing of the tank goes on.
  s.player.craft=car('car')
  s.run(1.5)
  assert.ok(!s.audio.loops.live.has('own tracks')&&s.texture(s.loop('own engine'))==='petrol')
})
test('a long hull runs slow and deep, and water answers its speed',t=>{
  const s=stage(t),drive=(long,speed)=>{
    s.player.craft={...car('boat',{s:vec(long,8,long*.2)}),speed,throttle:1}
    s.run(4)
    return {pitch:pitchOf(s.loop('own engine')),wash:s.loop('own wash').gain.gain.value}
  }
  const freighter=drive(85,6),still=drive(85,.2),tug=drive(24,6)
  assert.ok(freighter.pitch<tug.pitch*.8&&freighter.wash>still.wash*2)
})

test('an ambulance has a siren of its own that bends as it passes and rests on arrival',t=>{
  const s=stage(t),unit={kind:'ambulance',hp:90,p:vec(-40,1,-6),v:vec(18,0,0)}
  s.arena.response.units=[unit]
  s.run(.5)
  const coming=pitchOf(s.loop('ambulance'))
  assert.ok(!s.loop('siren')&&s.texture(s.loop('ambulance'))!==s.texture(s.loop('siren')))
  unit.p.x=40
  s.run(.5)
  assert.ok(coming/pitchOf(s.loop('ambulance'))>1.07)
  unit.stopped=true
  s.run(2)
  assert.ok(!s.audio.loops.live.has('ambulance'))
})
test('sirens are off on the way home and on the deck of a landing craft',t=>{
  const s=stage(t),loops={ambulance:'ambulance',patrol:'siren',engine:'siren'}
  for(const [kind,loop] of Object.entries(loops))for(const off of [{leaving:true},{aboard:{}}]){
    const unit={kind,hp:90,p:vec(9,1,-30),v:vec(0,0,8)}
    s.arena.response.units=[unit]
    s.run(.6)
    assert.ok(s.loop(loop),kind)
    Object.assign(unit,off)
    s.run(2)
    assert.ok(!s.audio.loops.live.has(loop),`${kind} ${Object.keys(off)}`)
  }
})
test('chains run while a landing craft moves its ramp, and a truck lets its brakes go once it stands',t=>{
  const s=stage(t),craft={kind:'boat',craft:'lander',s:vec(30,6,9),p:vec(0,0,-30),v:vec(0,0,4),hp:100,ramp:0},truck={kind:'truck',hp:90,p:vec(4,1,-20),v:vec(0,0,6)}
  const chains=list=>list.filter(a=>a.kind==='rampChain').length
  s.arena.landings=[craft]
  assert.equal(chains(s.run(2)),0)
  assert.ok(s.loop('vessel engine')&&s.loop('vessel wash'))
  craft.v.z=0
  let heard=0
  for(let i=1;i<=30;i++){craft.ramp=i/30;heard+=chains(s.run(.1))}
  assert.ok(heard>=2&&heard<=4)
  assert.equal(chains(s.run(3)),0)
  s.arena.landings=[]
  s.arena.response.units=[truck]
  assert.ok(!s.run(1).some(a=>a.kind==='airBrake')&&s.loop('heavy engine'))
  truck.v.z=0
  assert.equal(s.run(3).filter(a=>a.kind==='airBrake').length,1)
})
test('a boat that passes is heard, a moored one is not',t=>{
  const s=stage(t),boat={kind:'boat',craft:'tug',s:vec(20,5,7),engine:true,hp:60,p:vec(0,0,-24),v:vec(4,0,0)}
  s.arena.boats=[boat]
  s.run(1)
  assert.ok(s.loop('vessel engine')&&s.loop('vessel wash'))
  boat.v.x=0
  s.run(3)
  assert.ok(!s.audio.loops.live.has('vessel engine'))
})
test('a tank on the deck of a landing craft idles, although it moves',t=>{
  const s=stage(t),tank={kind:'tank',hp:90,p:vec(4,1,-20),v:vec(0,0,8),aboard:{}}
  s.arena.response.units=[tank]
  s.run(2)
  const idle=pitchOf(s.loop('heavy engine'))
  assert.ok(!s.loop('heavy tracks'))
  tank.aboard=null
  s.run(2)
  assert.ok(s.loop('heavy tracks')&&pitchOf(s.loop('heavy engine'))>idle*1.3)
})
test('burning fuel roars until the jet is out, and not in the next city',t=>{
  const s=stage(t),jet={out:false}
  s.audio.play('petrolBurn',vec(0,1,-12),6,jet)
  s.run(8)
  assert.ok(s.loop('torch'))
  jet.out=true
  s.run(3)
  assert.ok(!s.audio.loops.live.has('torch'))
  jet.out=false
  s.audio.play('petrolBurn',vec(0,1,-12),6,jet)
  s.run(1)
  Object.assign(s.arena,{...s.arena})
  assert.ok(s.loop('torch'))
  assert.equal(s.audio.torches.burning({},s.ctx.currentTime).length,0)
})

test('a mask breathes, faster on the run, and is hardly heard after a while',t=>{
  const s=stage(t),{player,audio}=s,breaths=list=>list.filter(a=>/^breath/.test(a.kind))
  assert.equal(breaths(s.run(5)).length,0)
  const open=audio.mix.tone.frequency.value
  player.mask=true
  const rest=breaths(s.run(6))
  assert.ok(rest.length>=2&&audio.mix.tone.frequency.value<open*.5)
  s.run(12)
  const later=breaths(s.run(8))
  assert.ok(Math.max(...later.map(a=>a.size))<Math.min(...rest.map(a=>a.size))*.45)
  // A look at the map does not start it all over.
  audio.pause()
  assert.ok(Math.max(...breaths(s.run(5)).map(a=>a.size))<Math.min(...rest.map(a=>a.size))*.45)
  player.velocity.x=15
  s.run(4)
  assert.ok(breaths(s.run(8)).length>=later.length*1.6)
  player.mask=false
  assert.equal(breaths(s.run(4)).length,0)
  assert.ok(audio.mix.tone.frequency.value>open*.9)
})
test('a hit makes the wearer breathe faster',t=>{
  const s=stage(t),count=()=>s.run(7).filter(a=>/^breath/.test(a.kind)).length
  s.player.mask=true
  s.run(6)
  const calm=count()
  s.audio.play('armor',null,1)
  assert.ok(count()>calm)
})

test('inside a building the street is shut out, rooms answer and feet are heard',t=>{
  const s=stage(t),{audio,player}=s,tower=district().towers.find(b=>floorPlan(b).rooms(0).some(r=>r.use==='lobby'))
  const lobby=floorPlan(tower).rooms(0).find(r=>r.use==='lobby')
  s.eye.set((lobby.x0+lobby.x1)/2,tower.base+1.7,(lobby.z0+lobby.z1)/2)
  const at=vec(tower.x,2,tower.z+tower.d/2+30),blast=()=>{
    audio.play('blast',at.clone(),9.65)
    const [{voice}]=s.run(.1).filter(a=>a.kind==='blast')
    s.run(8)
    return voice
  }
  s.run(.5)
  const outside=blast()
  assert.equal(audio.mix.fed,'street')
  s.arena.inside={tower,floor:0}
  s.run(.5)
  const within=blast()
  assert.ok(within.high<outside.high*.6&&within.lane.front.frequency.value<=640)
  assert.equal(audio.mix.fed,'room')
  assert.equal(s.run(2).filter(a=>/^step/.test(a.kind)).length,0)
  player.velocity.set(7.8,0,0)
  const walk=s.run(2).filter(a=>/^step/.test(a.kind))
  assert.ok(walk.length>=5&&walk.length<=11&&walk.every(a=>a.kind==='stepStone'))
  player.flying=true
  assert.equal(s.run(2).filter(a=>/^step/.test(a.kind)).length,0)
})

test('nothing is made for engines, breath and flames that are not there',t=>{
  const s=stage(t)
  s.run(3)
  const before=s.ctx.nodes.length
  assert.deepEqual(s.run(4),[])
  // The wind of the city comes and goes by itself.
  assert.ok(s.ctx.nodes.length-before<=6&&s.ctx.playing.size<=4)
  assert.deepEqual([...s.audio.loops.live.keys()].filter(name=>NEW.test(name)),[])
  assert.deepEqual(Object.keys(s.audio.mix.halls),['street'])
})
test('all of it falls silent when the game is paused or the map opens',t=>{
  const s=stage(t),{arena,player,audio,ctx}=s
  player.mask=true
  player.craft={...car('tank'),speed:9,throttle:1}
  arena.response.units=[{kind:'ambulance',hp:90,p:vec(9,1,-9),v:vec(9,0,0)},{kind:'truck',hp:90,p:vec(9,1,-20),v:vec(0,0,9)}]
  arena.landings=[{kind:'landing',p:vec(0,0,-30),v:vec(0,0,4),hp:100,ramp:.5}]
  audio.play('petrolBurn',vec(0,1,-12),6,{out:false})
  s.run(3)
  assert.ok(['own engine','own tracks','ambulance','heavy engine','vessel engine','torch'].every(name=>s.loop(name)))
  audio.pause()
  ctx.advance(.3)
  assert.equal(ctx.playing.size,0)
  // The map keeps the simulation going but asks for no update.
  ctx.advance(3)
  assert.equal(ctx.playing.size,0)
  // Back on the street the engine starts again.
  s.run(1)
  assert.ok(s.loop('own engine')&&s.loop('ambulance'))
})
