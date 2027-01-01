import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {recipes,lists} from '../src/game/audio-recipes.js'
import {BEDS} from '../src/game/audio-loops.js'
import {loops as beds,oneShots,packs} from '../src/game/audio-textures.js'
import {thrust} from '../src/game/audio-airliners.js'
import {craftOf} from '../src/game/audio-airfield.js'
import {voiceOf,FLOCKS} from '../src/game/audio-animals.js'
import {KINDS} from '../src/game/birds-kinds.js'
import {engineOf} from '../src/game/audio-drive.js'
import {drives} from '../src/game/wheel-drive.js'
import {nearestWater,BROOKS} from '../src/game/audio-country.js'
import {biomeAt,BIOME,RESERVOIR} from '../src/game/terrain.js'
import {BROOKS as DUG} from '../tools/terrain/plan.mjs'
import {groundAt} from '../src/game/world.js'
import {stage} from './helpers/sound-stage.js'
import {unpack} from './helpers/sound-packs.js'

// The sounds of the larger world: airport, open country, animals, forest fire,
// cable car and dam. The other systems only have to keep the state that is
// written here by hand.
const EVENTS=[['seaBlow',.85],['seaBlow',4.6],['birdStrike',1],['gliderStart',1],['planeHit',2,{type:'narrow'}],['planeFall',8,{type:'heavy'}],['planeSunk',12,{type:'wide'}],['terminalAlarm',3],['sawdustBlast',10],['quarryDust',6],['avalanche',2],['timberFire',2],['timberFalls',3],['logsRoll',5],['grainPour',4],['glassRain',6],['townSiren',1],
  ['touchdown',1,{type:'wide'}],['takeoff',1,{type:'heavy'}],['planeCrash',20,{type:'narrow'}],['treeCrack',18],['treeFall',4],['treeBurn',12],['forestFire',30],['waterDrop',40],
  ['animalFlee',1,{kind:'hind'}],['birdsRise',14,{kind:'pigeon'}],['damCrack',6],['damBreak',1],['cableSnap',3],['cableStart',1],['cableStop',1],['animalFall',1,{kind:'boar'}],['quarryBlast',30],['quarryHorn',1],['quarryFall',6],['quarryTip',5],['cableTower',1]]
const NEW=['meltdown','airfield','outdoors','woodfire','workings','wilds']
const place=t=>{
  const s=stage(t)
  unpack(s)
  return {...s,level:name=>s.loop(name)?.last.level??0,pitch:name=>s.loop(name)?.last.speed??0}
}
const still=q=>({x:0,y:0,z:0,w:1,...q})
// Somewhere in the woods, far from any street.
function find(biome,test=()=>true){
  for(let z=-900;z>-2100;z-=30)for(let x=-1300;x<1300;x+=30)if(biomeAt(x,z)===biome&&test(x,z))return vec(x,groundAt(x,z)+1.7,z)
  return null
}

test('every new event of the land has a sound, also before its recordings are made',t=>{
  const {audio,run}=stage(t),silent=[],bare=new Set(['terminalAlarm','timberFire','townSiren','animalFall','treeCrack','animalFlee','birdsRise','treeBurn','damGroan','quarryHorn','cableTower'])
  audio.later.want=()=>{}
  for(const [kind,size,obj=null] of EVENTS){
    audio.play(kind,vec(4,1,-14),size,obj)
    if(!run(.2).some(s=>s.kind===kind)&&!bare.has(kind))silent.push(kind)
    run(8)
  }
  assert.deepEqual(silent,[])
  audio.later.complete(audio.ctx,audio.bank)
  for(const [kind,size,obj=null] of EVENTS){
    audio.play(kind,vec(4,1,-14),size,obj)
    if(!run(.2).some(s=>s.kind===kind))silent.push(kind)
    run(10)
  }
  assert.deepEqual(silent,[])
  assert.equal(audio.voices.live.size,0)
})
test('no recording of the land takes the name of another one',()=>{
  const seen=new Set([...Object.keys(beds),...Object.keys(oneShots)]),twice=[]
  for(const [pack,list] of Object.entries(packs))for(const name of Object.keys(list)){if(seen.has(name))twice.push(pack+' '+name);seen.add(name)}
  assert.deepEqual(twice,[])
  assert.ok(NEW.every(pack=>Object.keys(packs[pack]).length>3))
  // Nor does a recipe hide one that another list has for the same event.
  const kinds=lists.flatMap(list=>Object.keys(list))
  assert.deepEqual(kinds.filter((kind,i)=>kinds.indexOf(kind)!==i),[])
})
test('nothing of the land is heard in the old city, and its parts forget it when the listener comes back',t=>{
  const s=place(t),wood=find(BIOME.WOOD)
  s.arena.weather={wind:vec(3,0,0),rain:0,storm:0}
  s.run(3)
  const city=[...s.audio.loops.live.keys()].sort()
  s.eye.copy(wood)
  s.run(4)
  assert.ok(s.level('leaves')+s.level('needles')>.01)
  s.eye.set(0,1.7,0)
  s.run(8)
  assert.deepEqual([...s.audio.loops.live.keys()].sort(),city)
})
test('the woods rush louder in a storm, sing by day and hold an owl at night',t=>{
  const s=place(t),wood=find(BIOME.WOOD,(x,z)=>groundAt(x,z)<60&&biomeAt(x+60,z)===BIOME.WOOD&&biomeAt(x-60,z)===BIOME.WOOD)
  s.eye.copy(wood)
  s.arena.weather={wind:vec(3,0,0),rain:0,storm:0}
  s.arena.look='day'
  const heard=new Set(s.run(60).map(a=>a.kind)),calm=s.level('leaves')+s.level('needles')
  assert.ok(s.level('birdsong')>.01&&heard.has('birdSong')&&!heard.has('owl'))
  s.arena.weather.wind.set(17,0,0)
  s.run(6)
  assert.ok(s.level('leaves')+s.level('needles')>1.6*calm)
  s.arena.look='night'
  s.run(8)
  const night=new Set(s.run(90).map(a=>a.kind))
  assert.ok(!s.level('birdsong')&&s.level('field crickets')>0&&night.has('owl')&&!night.has('birdSong'))
})
test('brooks are heard where they have been dug',t=>{
  assert.deepEqual(BROOKS,DUG.map(brook=>brook.line))
  const s=place(t),out={x:0,z:0}
  assert.ok(nearestWater(-330,-1128,out)<25&&Math.abs(out.x+352)<9)
  s.eye.set(-352+22,groundAt(-330,-1128)+1.7,-1128)
  s.run(4)
  // The view points north, so the water is on the left.
  assert.ok(s.level('brook')>.03&&s.loop('brook').last.pan<-.3)
  s.eye.x+=260
  s.run(6)
  assert.ok(!s.level('brook'))
})
test('birds fall silent after a bang and come back',t=>{
  const s=place(t),wood=find(BIOME.WOOD,(x,z)=>groundAt(x,z)<60)
  s.eye.copy(wood)
  s.run(4)
  const before=s.level('birdsong')
  assert.ok(before>.01)
  s.audio.play('blast',vec(wood.x+30,wood.y,wood.z),12)
  s.run(6)
  assert.ok(s.level('birdsong')<.1*before)
  s.run(50)
  assert.ok(s.level('birdsong')>.8*before)
})
test('a far jet is heard late, is lower once it has passed, and engines idle at the gate',t=>{
  const s=place(t),plane={id:1,type:'wide',p:vec(-1500,120,1000),q:still({y:-Math.SQRT1_2,w:Math.SQRT1_2}),state:'climb',speed:90}
  s.eye.set(0,1.7,1000)
  s.arena.airtraffic={planes:[plane]}
  const fly=seconds=>{for(let i=0;i<seconds*60;i++){plane.p.x+=1.5;s.run(1/60)}}
  fly(10)
  const coming=s.pitch('liner roar'),level=s.level('liner roar')
  assert.ok(level>.01)
  fly(14)
  assert.ok(plane.p.x>300&&s.pitch('liner roar')<coming*.75)
  // It is gone at once. What it has sent out before still arrives.
  s.arena.airtraffic.planes.length=0
  s.run(.5)
  assert.ok(s.level('liner roar')>0)
  s.run(9)
  assert.ok(!s.audio.loops.live.has('liner roar')&&!s.audio.world.airfield.planes.size)
  const parked={id:2,type:'narrow',p:vec(20,3,1010),q:still(),state:'docked',speed:0}
  s.arena.airtraffic.planes.push(parked)
  s.run(3)
  assert.ok(s.level('gate whine')>.005&&!s.level('liner roar'))
})
test('the thrust of an engine follows from what its plane does',()=>{
  const at=o=>thrust({air:0,speed:0,gain:0,climb:0,...o})
  // A parked plane has its engines off, however high its hull stands above the ground.
  assert.ok(at({state:'docked'})===0&&at({state:'docked',air:1})===0&&at({state:'starting'})>0)
  assert.equal(at({speed:40,gain:2}),1)
  assert.ok(at({speed:50,gain:-3})>.6&&at({speed:8})<.3&&at({})<at({speed:8}))
  assert.ok(at({air:1,speed:80,climb:6})>at({air:1,speed:80,climb:-4})+.3)
  assert.equal(at({air:1,speed:80,state:'crashed'}),0)
  assert.ok(craftOf({type:'regional'}).prop&&craftOf({type:'heavy'}).loud>craftOf({type:'bizjet'}).loud)
})
test('after a crash the airport sounds the alarm for a while and nobody reads out flights',t=>{
  const s=place(t)
  s.eye.set(480,1.7,760)
  assert.ok(s.run(60).some(a=>a.kind==='flightCall'))
  s.audio.play('planeCrash',vec(400,2,1000),20,{type:'wide'})
  const after=s.run(60)
  assert.ok(s.level('crash alarm')>.02&&!after.some(a=>a.kind==='flightCall'))
  s.run(30)
  assert.ok(!s.audio.loops.live.has('crash alarm'))
  // Loudspeakers need current.
  s.arena.power={lit:()=>false}
  s.run(30)
  assert.ok(!s.run(90).some(a=>a.kind==='flightCall'))
})
test('a forest fire roars from where it burns, louder as it grows, and ends',t=>{
  const s=place(t),wood=find(BIOME.WOOD),hot=vec(wood.x+60,0,wood.z)
  s.eye.copy(wood)
  let size=20
  s.arena.wildfire={burning:4,heat:(x,z)=>Math.hypot(x-hot.x,z-hot.z)<size?1:0}
  s.run(4)
  const small=s.level('forest roar')
  assert.ok(small>.02&&s.loop('forest roar').last.pan>.2)
  size=60
  s.arena.wildfire.burning=300
  assert.ok(s.run(12).some(a=>a.kind==='sap'))
  assert.ok(s.level('forest roar')>1.5*small)
  s.arena.wildfire.burning=0
  s.run(12)
  assert.ok(!['forest roar','forest draught','forest crackle'].some(name=>s.audio.loops.live.has(name)))
})
test('a cabin sings on its rope and clatters over a tower, and a broken dam roars until it is empty',t=>{
  const s=place(t),cabin={p:vec(60,20,-1700),v:8,way:100,towers:[108]}
  s.eye.set(60,groundAt(60,-1690)+2,-1690)
  s.arena.cableway={cabins:[cabin]}
  let clatter=0
  for(let i=0;i<120;i++){cabin.way+=8/60;clatter+=s.run(1/60).filter(a=>a.kind==='cableTower').length}
  assert.ok(clatter===1&&s.level('ropeway')>.05)
  cabin.v=0
  s.run(3)
  assert.ok(!s.level('ropeway'))
  // Snow that runs down the mountain roars from where its front is.
  const snow=s.arena.cableway.snow={running:50,front:3,at:()=>vec(40,groundAt(40,-1720),-1720)}
  s.run(1.5)
  assert.ok(s.level('avalanche')>.3)
  snow.running=0
  s.run(11)
  assert.ok(!s.audio.loops.live.has('avalanche'))
  let deep=9
  const {dam}=RESERVOIR
  s.eye.set(dam.x+60,groundAt(dam.x+60,dam.z+90)+2,dam.z+90)
  s.arena.reservoir={level:26,broken:false,depthAt:()=>deep}
  s.run(3)
  assert.ok(s.level('fall')>.01&&!s.level('torrent'))
  s.audio.play('damCrack',vec(dam.x,20,dam.z),6)
  assert.ok(s.run(20).some(a=>a.kind==='damGroan'))
  s.arena.reservoir.broken=true
  s.run(4)
  assert.ok(s.level('torrent')>.3&&!s.level('fall'))
  deep=0
  s.run(24)
  assert.ok(!s.audio.loops.live.has('torrent'))
})
test('animals speak with their own voices, and only while they live',t=>{
  const s=place(t),names=new Set()
  for(const [kind,voice] of [['stag','stag'],['hind','deer'],['roe','deer'],['boar','boar'],['cow','cow'],['sheep','sheep'],['horse','horse'],['hen','hen'],['dog','dog'],['cat','cat'],
    ['crow','crow'],['goose','goose'],['eagle','eagle'],['dolphin','dolphin'],['seal','seal'],['whale','blow'],['hare',null],['rooster','rooster'],['pigeon','coo']])assert.equal(voiceOf({kind}).voice,voice,kind)
  // Wolves and bears say themselves what they do, and flocks and herds give a number or a tribe.
  assert.ok(voiceOf({tribe:'wolf',voice:'howl'}).voice==='wolf'&&voiceOf({tribe:'bear',voice:'growl'}).voice==='bear'&&voiceOf({kind:3,tribe:'boar'}).voice==='boar')
  const cow={kind:'cow',p:vec(20,1,0),hp:1}
  s.arena.livestock={list:[cow],awake:[{herds:[]}]}
  for(const call of s.run(40))if(call.kind==='animalCall')for(const name of s.names(call.parts))names.add(name)
  assert.deepEqual([...names],['cow'])
  cow.dead=true
  assert.ok(!s.run(30).some(a=>a.kind==='animalCall'))
  // The list of the voices follows the list of the birds.
  assert.deepEqual(FLOCKS.map(f=>f.kind),KINDS.map(k=>k.name))
  assert.ok(FLOCKS.every(f=>voiceOf(f).voice))
  // Packs and flocks are kept in other ways, and a flock only says how many go up.
  s.arena.wildlife={groups:[],awake:[{tribe:'boar',kind:3,members:[{x:14,y:0,z:9}]}]}
  s.arena.birds={pool:{flocks:[{kind:2,alive:true,crew:[],x:-12,y:6,z:8}]}}
  names.clear()
  for(const call of s.run(60))if(call.kind==='animalCall')for(const name of s.names(call.parts))names.add(name)
  assert.deepEqual([...names].sort(),['boar','crow'])
  s.audio.play('birdsRise',vec(-12,7,8),9)
  assert.ok(s.run(1).some(a=>a.kind==='birdsRise'&&s.names(a.parts).includes('crow')))
})
test('a tree cracks when it begins to lean, once, and lands later',t=>{
  const s=place(t),o={p:vec(9,8,-9),s:vec(.5,18,.5)},f={o,landed:false}
  s.arena.forest={falls:{bodies:[f]}}
  const first=s.run(2.4).map(a=>a.kind)
  f.landed=true
  s.audio.play('treeFall',vec(12,.5,-12),4)
  assert.deepEqual([...first,...s.run(2).map(a=>a.kind)],['treeCrack','treeFall'])
})
test('the voice in the terminal calls flights, and only sends people out while the hall is cleared',t=>{
  const s=place(t)
  s.eye.set(610,1.7,668)
  const calm=s.run(30).map(a=>a.kind)
  assert.ok(calm.includes('flightCall')&&!calm.includes('terminalAlarm'))
  s.arena.concourse={alarm:75}
  s.run(1)
  const left=s.run(40).map(a=>a.kind)
  assert.ok(left.filter(k=>k==='terminalAlarm').length>1&&!left.includes('flightCall'))
  s.arena.concourse.alarm=0
  assert.ok(!s.run(30).some(a=>a.kind==='terminalAlarm'))
})
test('the horns of the fire station sound after a crash, and not in the next city',t=>{
  const s=place(t)
  s.eye.set(56,1.7,640)
  s.audio.play('planeCrash',vec(120,1,760),12,{type:'narrow'})
  s.run(3)
  assert.ok(s.level('crash alarm')>.05)
  s.audio.releaseRun()
  s.run(3)
  assert.ok(!s.level('crash alarm'))
})
test('whoever backs up on the apron beeps, and a water bomber has propellers',t=>{
  const s=place(t),car={p:vec(480,1,790)},unit={car,v:2,s:40,goal:10}
  s.eye.set(480,1.7,800)
  const tender={nozzle:vec(470,4,790),jet:{end:vec(440,1,760)}},brigade={jets:[],calls:[]}
  s.arena.ramp={fleet:{units:[unit]},brigade}
  s.run(1)
  assert.ok(s.level('back up')>.05)
  unit.goal=90
  s.run(2)
  assert.ok(!s.level('back up')&&!s.level('foam cannon'))
  brigade.jets.push(tender)
  s.run(1)
  assert.ok(s.level('foam cannon')>.05)
  brigade.jets.length=0
  s.run(1)
  assert.ok(!s.level('foam cannon'))
  const craft={kind:'plane',name:'Water bomber',p:vec(300,60,800),q:still()},copter={out:false,craft:{kind:'plane',name:'Fire helicopter',p:vec(470,30,820)}}
  s.arena.wildfire={burning:0,watch:{air:{fleet:[{out:true,craft},{out:false,craft:null}],copter}}}
  for(let i=0;i<240;i++){craft.p.x+=1;s.run(1/60)}
  assert.ok(s.level('prop beat')>.05&&!s.level('liner roar')&&!s.level('rotor'))
  // The helicopter with the bucket is no unit of the police, and is heard all the same.
  copter.out=true
  s.run(1)
  assert.ok(s.level('rotor')>.05)
})
test('only what is light and fast drives with petrol, on the apron and in the quarry as well',()=>{
  for(const kind in drives)assert.equal(engineOf({kind}).texture,drives[kind].top>41?'petrol':'diesel',kind)
  assert.ok(engineOf({kind:'dozer'}).tracks>0&&engineOf({kind:'dumper'}).idle<500)
})
test('with everything at once the mixer stays within its limits',t=>{
  const s=place(t),wood=find(BIOME.WOOD)
  s.eye.copy(wood)
  s.arena.wildfire={burning:400,heat:()=>1}
  s.arena.airtraffic={planes:Array.from({length:12},(_,i)=>({id:i,type:i%3?'wide':'regional',p:vec(wood.x+i*40,200,wood.z),q:still(),state:'climb'}))}
  s.arena.cableway={cabins:[{p:vec(wood.x+20,wood.y+9,wood.z),v:8,way:0,towers:[]}]}
  s.arena.reactor={state:'critical',heat:1,left:20,p:vec(600,8,200),front:0}
  for(let i=0;i<20;i++){for(const [kind,size,obj=null] of EVENTS)s.audio.play(kind,vec(wood.x+i,wood.y,wood.z-20),size,obj);s.run(.25)}
  assert.ok(s.audio.loops.live.size<=BEDS[2]&&s.audio.voices.live.size>0)
  assert.ok(recipes.reactorShock.loud()*recipes.reactorShock.weight>1.5*Math.max(...Object.entries(recipes).filter(([kind])=>kind!=='reactorShock').map(([,r])=>r.loud(20,{type:'heavy'})*r.weight)))
})
