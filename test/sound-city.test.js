import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {recipes} from '../src/game/audio-recipes.js'
import {loops as beds,oneShots,packs,recordings} from '../src/game/audio-textures.js'
import {BEDS} from '../src/game/audio-loops.js'
import {AREAS} from '../src/game/world.js'
import {PITCH} from '../src/game/common.js'
import {stage} from './helpers/sound-stage.js'
import {Ambience} from '../src/game/audio-ambience.js'
import {district} from '../src/game/district.js'

// What version 0.11 added: weather, disasters, railway, aircraft, Goliath and
// the districts. The other modules only have to keep the state that is written
// here by hand.
const EVENTS=['chargeSet','chargeBeep','chargeBlow','ignite','blazeRoar','floorCave','hydrantBurst','gasBurst','gasJet','powerDown','powerUp',
  'transformerBlow','thunder','quakeStart','quakeEnd','tornadoStart','tornadoEnd','floodWarning','floodWave','floodHit','thrown','trainHorn','trainBrake','trainScrape',
  'trainDerail','trackBreak','rotorStart','jetStart','rocketFire','bombDrop','sonicBoom','bossArrive','bossStep','bossCharge','bossFire','bossHit','bossKnee','bossFall',
  'steelGroan','steelBreak','tankRupture','missionStart','missionWon','missionLost','upgrade','notice']
const place=(t,...names)=>{
  const s=stage(t)
  s.audio.later.complete(s.ctx,s.audio.bank,names)
  return {...s,level:name=>s.loop(name)?.last.level??0,pan:name=>s.loop(name)?.last.pan,air:name=>s.loop(name)?.last.air,pitch:name=>s.loop(name)?.last.speed??0}
}
const gone=(s,names)=>names.every(name=>!s.audio.loops.live.has(name))
const middle=id=>{const a=AREAS.find(a=>a.id===id);return vec((a.left+a.right)*.5*PITCH,1.8,(a.top+a.bottom)*.5*PITCH)}

test('every event of the city has a sound, and each asks for recordings that exist',()=>{
  const all={...beds,...oneShots,...Object.assign({},...Object.values(packs))},tones=['sine','triangle','sawtooth']
  const missing=EVENTS.filter(kind=>!recipes[kind]?.play),wrong=new Set()
  for(const [kind,recipe] of Object.entries(recipes))for(const size of [.5,1,6,20,400])for(const distance of [3,60,300])for(const obj of [{},{kind:'boss',vent:true}])recipe.play?.({size,distance,built:.5,obj,
    take:name=>all[name]?.count||wrong.add(kind+' takes '+name),sweep:name=>all[name]||tones.includes(name)||wrong.add(kind+' sweeps '+name)})
  assert.deepEqual(missing,[])
  assert.deepEqual([...wrong],[])
})
test('rare recordings do not wait at the start: the first event asks for them and the next one has them',t=>{
  const {audio,run}=stage(t),far=vec(0,60,-250)
  assert.ok(Object.values(packs).every(pack=>Object.keys(pack).every(name=>!audio.bank[name])))
  audio.play('thunder',far,1)
  run(.3)
  assert.ok(audio.bank.thunder===undefined||audio.bank.thunder.length>0)
  run(4)
  assert.ok(audio.bank.thunder?.length===packs.storm.thunder.count&&!audio.bank.wreck)
  audio.play('thunder',far,1)
  assert.ok(run(1).some(s=>s.kind==='thunder'&&s.parts.length>0))
})
test('packs come from another thread during play: the one that was missed first, then the rest, one at a time',t=>{
  const {audio,run}=stage(t),horn=vec(0,9,-30),orders=[]
  const worker={ended:false,postMessage(order){orders.push(order)},terminate(){this.ended=true}}
  audio.later.workshop=()=>worker
  run(1)
  audio.play('trainHorn',horn,1)
  run(.2)
  assert.ok(orders.length===1&&orders[0].pack==='rails')
  run(8)
  assert.equal(orders.length,1)
  for(const data of recordings(orders[0].rate,undefined,'rails'))worker.onmessage({data})
  worker.onmessage({data:null})
  audio.play('trainHorn',horn,1)
  assert.ok(run(.5).some(s=>s.kind==='trainHorn'&&s.parts.length>0))
  for(let i=1;i<20&&!worker.ended;i++){
    run(2)
    if(orders.length>i)worker.onmessage({data:null})
  }
  assert.deepEqual(orders.map(order=>order.pack).sort(),Object.keys(packs).sort())
  assert.ok(worker.ended)
})
test('thunder comes when the storm sends it, cracks when it is near and only rolls when it is far',t=>{
  const {audio,ctx,run,names}=place(t,'storm')
  audio.play('thunder',vec(20,40,-50),1)
  const [near]=run(1),parts=names(near.parts)
  run(12)
  const now=ctx.currentTime
  audio.play('thunder',vec(200,200,-900),.6)
  const [far]=run(1)
  assert.ok(parts.includes('clap')&&!names(far.parts).includes('clap')&&names(far.parts).includes('thunder'))
  assert.ok(far.at-now<.2)
  assert.ok(near.level>far.level*1.5)
})
test('rain is loud in the street, drums on a roof, is dull in a house, and ends with the weather',t=>{
  const s=place(t,'storm'),{arena,run,level,air,player}=s
  arena.weather={rain:1,gust:0,storm:1,wind:vec(12,0,0)}
  run(1.2)
  const street=level('rain'),clear=air('rain')
  assert.ok(street>.1&&level('rain roof')<.02)
  player.craft={obj:{kind:'sedan',p:s.eye,s:vec(2,1.5,4.6)},hp:100,maxHp:100,speed:0,throttle:0}
  run(1.2)
  assert.ok(level('rain')<street*.3&&level('rain roof')>.1&&air('rain')<clear*.5)
  player.craft=null
  arena.weather={rain:.3,gust:0,storm:0,wind:vec(2.7,0,0)}
  run(1.2)
  assert.ok(level('rain')>.02&&level('rain')<street*.6)
  arena.weather=null
  run(5)
  assert.ok(gone(s,['rain','rain roof','gutter','gale','storm']))
})
test('a roof above the head is noticed by one ray, not by one on every tick',t=>{
  const s=place(t,'storm'),{arena,run,level}=s
  let rays=0
  arena.physics={ray(from,dir){if(dir.y>.99)rays++;return dir.y>.99?{t:4,p:vec(0,6,0)}:null}}
  arena.weather={rain:1,gust:0,storm:1,wind:vec(12,0,0)}
  run(2)
  assert.ok(level('rain roof')>.05)
  assert.ok(rays>1&&rays<8)
})
test('a train rolls faster, higher and louder with its speed, and a parked one only hums',t=>{
  const s=place(t,'rails','mains'),{arena,run,level,pitch}=s,line={cars:[0,1,2].map(i=>({p:vec(12,9,-16*i)})),v:4,doors:0}
  arena.train={rakes:[line],stations:[{s:0}],at:()=>vec(400,0,0)}
  run(1)
  const slow=level('train'),low=pitch('train')
  line.v=12
  run(1)
  assert.ok(level('train')>slow*1.5&&pitch('train')>low*1.8)
  line.v=0
  run(5)
  assert.ok(!s.loop('train')&&level('train idle')>.01)
  line.doors=1
  assert.ok(run(1).some(a=>a.kind==='trainDoors'))
  arena.train.rakes.length=0
  run(6)
  assert.ok(gone(s,['train','train deck','train motor','train idle']))
})
test('a train that comes is higher than one that leaves, however the railway stores its speed',t=>{
  const s=place(t,'rails'),{arena,run,pitch}=s,car={p:vec(-60,9,-8)}
  arena.train={rakes:[{cars:[car],v:12,doors:0}]}
  const go=seconds=>{for(let i=0;i<seconds*60;i++){car.p.x+=12/60;run(1/60)}}
  go(2.5)
  const coming=pitch('train')
  go(5)
  assert.ok(coming>pitch('train')*1.03)
})
test('a tornado is heard from its side, hisses only close by and leaves nothing behind',t=>{
  const s=place(t,'havoc'),{arena,run,level,pan}=s,p=vec(220,0,-60)
  arena.disasters={active:{kind:'tornado',p,power:1,left:40,seconds:60},run:{r:26}}
  run(2)
  const far=level('tornado'),spray=level('tornado spray')
  assert.ok(far>.05&&pan('tornado')>.3&&spray<far*.2)
  p.set(-40,0,-10)
  run(2)
  assert.ok(level('tornado')>far*1.5&&pan('tornado')<-.3&&level('tornado spray')>spray*4)
  arena.disasters.active=null
  run(6)
  assert.ok(gone(s,['tornado','tornado wall','tornado spray']))
})
test('an earthquake rumbles as long as it lasts, less for whoever flies',t=>{
  const s=place(t,'havoc'),{arena,run,level,eye}=s,active={kind:'quake',p:vec(),power:1,left:9,seconds:12}
  arena.disasters={active}
  run(2.5)
  const ground=level('quake')
  eye.y=120
  run(2)
  assert.ok(ground>.3&&level('quake')<ground*.6)
  arena.disasters.active=null
  run(14)
  assert.ok(gone(s,['quake','quake rattle']))
})
test('the flood roars from its side before it comes, then runs through the street',t=>{
  const s=place(t,'havoc','mains'),{arena,run,level,pan}=s
  let depth=0
  const flood=arena.flood={active:true,phase:'wave',front:240,field:{dx:-1,dz:0},depthAt:()=>depth,flowAt:(x,z,out)=>out.set(-7,0,0)}
  run(1.5)
  const far=level('flood front')
  assert.ok(far>.03&&pan('flood front')>.3&&!s.loop('flood'))
  flood.front=20
  run(1.5)
  assert.ok(level('flood front')>far*1.5)
  flood.front=-200
  flood.phase='standing'
  depth=1.8
  run(8)
  assert.ok(level('flood')>.1&&!s.loop('flood front'))
  arena.flood=null
  run(24)
  assert.ok(gone(s,['flood','flood rush','flood front','flood crest']))
})
test("the player's helicopter beats, slaps when it is loaded, and has no petrol engine",t=>{
  const s=place(t,'wings'),{player,run,level,loop}=s,obj={kind:'helicopter',p:s.eye,s:vec(3,3,11),rotorPower:1,load:1}
  player.craft={obj,hp:100,maxHp:100,speed:20,throttle:.4,flight:{started:true,power:1}}
  run(1.5)
  const calm=level('wing chop')
  assert.ok(level('wing rotor')>.1&&!loop('engine'))
  obj.load=2.2
  run(1.5)
  assert.ok(level('wing chop')>calm*1.5)
  player.craft=null
  run(4)
  assert.ok(gone(s,['wing rotor','wing chop','wing turbine','wing wash','wing shake']))
})
test('the jet: turbine with power, thunder with the burner, wheels on the ground, a horn before it stalls',t=>{
  const s=place(t,'wings'),{player,run,level,pitch,loop}=s,obj={kind:'jet',p:s.eye,s:vec(9,3,15),burner:0,load:1}
  const flight={started:true,power:.1,ground:true},craft=player.craft={obj,hp:100,maxHp:100,speed:30,throttle:.1,flight,warning:''}
  run(2)
  const idle=pitch('wing turbine'),quiet=level('wing tear')
  assert.ok(level('wing wheels')>.02&&!loop('engine')&&!loop('wing horn'))
  Object.assign(flight,{power:1,ground:false})
  Object.assign(craft,{speed:200,throttle:1})
  obj.burner=1
  run(2)
  assert.ok(pitch('wing turbine')>idle*1.3&&level('wing tear')>quiet*3&&!loop('wing wheels'))
  craft.warning='Stall'
  run(.5)
  assert.ok(level('wing horn')>.05)
  craft.warning=''
  run(.5)
  assert.ok(!loop('wing horn'))
})
test('a steam pipe that breaks blows off, a girder does not',t=>{
  const {audio,run,names}=place(t,'steel'),of=obj=>{
    audio.play('steelBreak',vec(3,2,-20),4,obj)
    const parts=names(run(.5).find(s=>s.kind==='steelBreak').parts)
    run(4)
    return parts
  }
  assert.ok(of({burst:'steam'}).includes('air')&&!of({burst:null}).includes('air')&&!of(null).includes('air'))
})
test("Goliath's step is a crash near by and a push of deep air some streets away",t=>{
  const {audio,run,names,arena,level}=place(t,'giant','havoc','mains')
  audio.play('bossStep',vec(4,0,-14),1)
  const [near]=run(1.4)
  run(5)
  audio.play('bossStep',vec(40,0,-330),1)
  const far=run(2.4).find(s=>s.kind==='bossStep')
  assert.ok(near.level>far.level*2)
  assert.ok(names(near.parts).includes('stomp')&&names(far.parts).includes('thump')&&!names(far.parts).includes('rattle'))
  const p=vec(0,0,-40)
  arena.boss={alive:true,p,hp:1000,maxHp:1000,guns:{charge:0}}
  run(1)
  assert.ok(level('giant engine')>.1&&level('giant servo')<.05)
  for(let i=0;i<120;i++){p.x+=.08;run(1/60)}
  assert.ok(level('giant servo')>.1)
})
test('districts pass into each other: crickets at night, gulls and cranes at the docks, silence without power',t=>{
  const s=place(t,'places','mains','giant'),{arena,eye,run,level}=s
  eye.copy(middle('hills'))
  run(4)
  assert.ok(!s.loop('crickets'))
  arena.look='night'
  run(6)
  const inside=level('crickets')
  assert.ok(inside>.02)
  eye.x+=(AREAS.find(a=>a.id==='hills').right-AREAS.find(a=>a.id==='hills').left)*.5*PITCH+60
  run(5)
  assert.ok(level('crickets')<inside*.8)
  arena.look='day'
  eye.copy(middle('docks'))
  assert.ok(run(25).some(s=>s.kind==='gull')&&gone(s,['crickets']))

  eye.copy(middle('power'))
  run(5)
  assert.ok(level('turbines')>.01)
  arena.power={lit:()=>false}
  run(9)
  assert.ok(gone(s,['turbines']))
})
test('a cooling tower is heard from where it stands, until it has come down',t=>{
  const s=place(t,'places','mains','giant'),{arena,eye,run,level,pan}=s
  eye.copy(middle('power'))
  const tower={name:'Cooling tower',category:'structure',area:'power',p:eye.clone().add(vec(45,0,0)),height:90,share:1}
  arena.structures={list:[tower]}
  run(4)
  assert.ok(level('cooling')>.03&&pan('cooling')>.2)
  tower.down=true
  run(9)
  assert.ok(gone(s,['cooling']))
})
test('the flare goes out with its mast, although the map still knows the place',t=>{
  const s=place(t,'places'),{arena,eye,run,level}=s
  eye.copy(middle('refinery'))
  const p=eye.clone().add(vec(40,0,0)),flare={burning:true}
  arena.city.places=[{name:'The flare',...p,area:'refinery',kind:'landmark'}]
  arena.structures={list:[{name:'Flare',category:'structure',area:'refinery',p,height:40,share:1}]}
  arena.refinery={flare,alight:[]}
  run(4)
  assert.ok(level('flare')>.1)
  flare.burning=false
  arena.structures.list[0].down=true
  run(9)
  assert.ok(gone(s,['flare']))
})
test('the builders of the districts still name every machine that the ambience looks for',()=>{
  const {structures,places}=district({areas:['docks','power','refinery','pinewood','quarry']}),ambience=new Ambience()
  ambience.locate({city:{places},structures:{list:structures.map(d=>({name:d.name,category:d.category,area:d.area,p:vec(d.x,d.y,d.z),height:20,share:1}))}})
  // A district without a single structure is still to be built.
  assert.deepEqual(ambience.beds.filter(bed=>bed.spot&&!bed.at&&structures.some(d=>d.area===bed.area)).map(bed=>bed.name),[])
})
test('the fair: a chain that clacks uphill, wheels that roar downhill, an organ that runs down without power',t=>{
  const s=place(t,'places','rails','giant','havoc'),{arena,eye,run,level,pitch}=s,near=(x,z)=>eye.clone().add(vec(x,4,z))
  const wheel={p:near(30,-20),home:near(30,-20),state:'turning',gone:false,roll:null}
  const train={cars:[{p:near(12,-8)},{p:near(12,-11)}],at:10,lift:80,v:4.4,gone:false},carousel={kind:'carousel',p:near(-10,-8),speed:.8,gone:false}
  arena.rides={wheel,train,spinners:[carousel]}
  run(2)
  assert.ok(level('coaster chain')>.05&&!s.loop('coaster run')&&level('organ')>.05&&level('big wheel')>.01)
  Object.assign(train,{at:140,v:19})
  run(2)
  assert.ok(level('coaster run')>.1&&!s.loop('coaster chain'))
  const tuned=pitch('organ')
  arena.power={lit:()=>false}
  run(1.2)
  assert.ok(pitch('organ')<tuned*.8)
  wheel.state='rolling'
  wheel.roll={speed:12}
  run(1)
  assert.ok(level('wheel roll')>.1)
  eye.x+=900
  run(6)
  assert.ok(gone(s,['big wheel','wheel roll','coaster chain','coaster run','organ']))
})
test('a burning house and a burning oil tank roar as one, louder the more burns',t=>{
  const s=place(t),{arena,run,level}=s,fire={eye:vec(10,20,-14),count:4}
  arena.blaze={fires:[fire]}
  run(2)
  const small=level('blaze')
  fire.count=30
  run(2)
  const big=level('blaze')
  assert.ok(small>.03&&big>small*1.7)
  arena.blaze.fires.length=0
  arena.refinery={alight:[{fire:vec(-20,14,-20),r:9}]}
  run(2)
  assert.ok(level('blaze')>small)
  arena.refinery=null
  run(7)
  assert.ok(gone(s,['blaze','blaze draught','blaze crackle']))
})
test('a mission that is won rings, but leaves the tune to the band while it plays, and its banner is silent',t=>{
  const {audio,run}=place(t)
  audio.play('missionWon',vec(),3)
  audio.play('notice',null,1,{tone:'good'})
  const alone=run(1)
  assert.ok(alone.length===1&&alone[0].kind==='missionWon'&&alone[0].parts.length>4)
  Object.defineProperty(audio.music,'on',{value:true})
  run(2)
  audio.play('missionWon',vec(),3)
  assert.equal(run(1)[0].parts.length,1)
  run(2)
  audio.play('notice',null,1,{tone:'bad'})
  assert.equal(run(1)[0].kind,'notice')
})
test('a bang silences the crickets for a while',t=>{
  const s=place(t,'places'),{audio,arena,eye,run,level}=s
  eye.copy(middle('hills'))
  arena.look='night'
  run(6)
  const before=level('crickets')
  audio.play('blast',eye.clone().add(vec(60,0,0)),9)
  run(4)
  assert.ok(before>.02&&level('crickets')<before*.1)
  run(45)
  assert.ok(level('crickets')>before*.7)
})
test('a city without any of it costs no source, and a scene with all of it stays inside the budget',t=>{
  const s=place(t),{audio,arena,ctx,run,eye,player}=s
  const own=['rain','gale','train','quake','tornado','flood','flood front','giant engine','wing rotor','spring','leak','blaze','apron rotor']
  Object.assign(arena,{weather:null,train:null,boss:null,flood:null,disasters:null,utilities:null,power:null,blaze:null,hangar:null})
  run(2)
  assert.ok(gone(s,own))
  audio.later.complete(ctx,audio.bank)
  arena.weather={rain:1,gust:1,storm:1,wind:vec(18,0,0)}
  arena.train={rakes:[{cars:[{p:vec(9,9,-5)}],v:11,doors:0}]}
  arena.boss={alive:true,p:vec(30,0,-30),hp:300,maxHp:1000,guns:{charge:1}}
  arena.flood={active:true,phase:'standing',front:30,field:{dx:1,dz:0},depthAt:()=>1.5,flowAt:(x,z,out)=>out.set(5,0,0)}
  arena.disasters={active:{kind:'tornado',p:vec(-50,0,-40),power:1,left:30,seconds:60},run:{r:26}}
  arena.utilities={jets:[{p:vec(5,0,-8),force:1}],leaks:[{p:vec(-5,0,-8),lit:true,r:1}]}
  arena.blaze={fires:[{eye:vec(20,20,-10),count:30}]}
  player.craft={obj:{kind:'helicopter',p:eye,s:vec(3,3,11),rotorPower:1,load:2},hp:100,maxHp:100,speed:20,throttle:1,flight:{started:true,power:1}}
  for(const detail of [2,1,0]){
    arena.detail=detail
    run(3)
    assert.ok(audio.loops.live.size<=BEDS[2]&&!audio.disabled)
    if(detail===2)assert.ok(own.filter(name=>audio.loops.live.has(name)).length>=6)
  }
  audio.pause()
  ctx.advance(.3)
  assert.ok(audio.loops.live.size===0&&ctx.playing.size===0)
})
