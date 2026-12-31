import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,seeded,PITCH} from '../src/game/common.js'
import {AREAS} from '../src/game/world.js'
import {district} from '../src/game/district.js'
import {AudioFX} from '../src/game/audio.js'
import {CAP} from '../src/game/audio-voices.js'
import {BEDS} from '../src/game/audio-loops.js'
import {recipes} from '../src/game/audio-recipes.js'
import {loops,oneShots,packs} from '../src/game/audio-textures.js'
import {Score} from '../src/game/audio-music-score.js'
import {BAR,RATE,STEP} from '../src/game/audio-music-theme.js'
import {FakeAudioContext,installAudio} from './helpers/fake-audio.js'

// The whole mixer on a device that refuses what Firefox refuses, in thousands of
// pictures of a city in which everything happens at once.
const dt=1/60
const middle=id=>{const a=AREAS.find(a=>a.id===id);return vec((a.left+a.right)*.5*PITCH,1.7,(a.top+a.bottom)*.5*PITCH)}

// The other thread hands over silence of the right length. Nobody has to wait
// for the synthesis, and every name, rate and number of takes is the real one.
function recordings(rate,pack){
  const list=Object.entries(pack?packs[pack]:{...loops,...oneShots}).flatMap(([name,e])=>
    Array.from({length:e.count||1},()=>({name,rate:e.rate,data:[new Float32Array(Math.floor(e.seconds*e.rate))],take:!!e.count})))
  return pack?list:[...list,...['street','room'].map(name=>({name,rate,data:[0,1].map(()=>new Float32Array(rate))}))]
}
// Both threads of the sound. They answer some pictures after they were asked.
function threads(slack=()=>3){
  const mail=[],crew=[]
  const hire=kind=>()=>{
    const worker={kind,ended:false,terminate(){this.ended=true},postMessage(m){
      if(this.ended)throw Error('Nobody is there')
      if(kind==='workshop')return mail.push({worker,left:slack(),data:[...recordings(m.rate,m.pack),null]})
      if(m.seed)this.score=new Score(m.seed)
      if(m.ticket===undefined)return
      const bar=m.cue?this.score.cue(m.cue):this.score.next(m.mood)
      if(!bar)return
      assert.ok(bar.steps>0&&bar.notes.every(n=>Object.values(n).every(v=>typeof v!=='number'||Number.isFinite(v))),JSON.stringify(m))
      mail.push({worker,left:slack(),data:[{ticket:m.ticket,cue:!!m.cue,seconds:bar.steps*STEP,length:Math.round((bar.steps*STEP+1.7)*RATE),
        data:[0,1].map(()=>new Float32Array(Math.round((bar.steps*STEP+1.7)*RATE)))}]})
    }}
    crew.push(worker)
    return worker
  }
  const post=()=>{
    for(const m of mail.splice(0)){
      if(--m.left>0)mail.push(m)
      else for(const data of m.data)if(!m.worker.ended)m.worker.onmessage({data})
    }
  }
  return {workshop:hire('workshop'),band:hire('band'),post,crew,at:kind=>crew.filter(w=>w.kind===kind&&!w.ended).length}
}
function city(eye){
  const player={eye,velocity:vec(),craft:null,mask:false,grounded:true,flying:false,vanished:false,slow:false}
  const response={units:[],shots:[],missiles:[],player,hp:100,level:0,pending:0,advance:0,searching:false}
  return {player,arena:{time:0,look:'day',detail:2,city:{towers:[],places:[]},cars:[],falling:[],rubble:new Set(),bridges:[],projectiles:[],landings:[],boats:[],
    melee:null,inside:null,physics:{ray:()=>null},crowd:{people:[],jets:[]},structures:{list:[]},utilities:{leaks:[],jets:[]},response}}
}
function studio(t,{slack,context=new FakeAudioContext(),seed=5}={}){
  const chance=Math.random,dice=seeded(seed)
  Math.random=seeded(seed+1)
  const {ctx,restore}=installAudio(context),work=threads(slack),audio=new AudioFX(work.workshop,work.band),eye=vec(0,1.7,0),view=vec(0,0,-1)
  t.after(()=>{audio.pause();restore();Math.random=chance})
  audio.configure({volume:1,music:.5})
  const {player,arena}=city(eye),fx={fires:[],chips:[],contacts:[]}
  const frame=(beam=false,held=false,step=dt)=>{
    ctx.advance(step)
    arena.time+=step
    work.post()
    audio.update(eye,view,player.velocity.length(),player.slow,beam,held,arena,fx)
  }
  const run=(seconds,step=dt)=>{for(let i=0;i<Math.round(seconds/step);i++)frame(false,false,step)}
  return {ctx,audio,work,eye,view,player,arena,fx,frame,dice,run}
}

// Every source that plays belongs to somebody, or its end is already set.
function strays({ctx,audio}){
  const known=new Set()
  for(const loop of audio.loops.live.values())known.add(loop.node)
  for(const voice of audio.voices.live)for(const part of voice.parts)known.add(part.node)
  for(const take of audio.music.takes)known.add(take.node)
  return [...ctx.playing].filter(node=>node.until===undefined&&!known.has(node)).length
}
// What leads somewhere apart from the lanes that wait for their next voice.
function wiring({ctx,audio}){
  let spare=0
  for(const [pool,lanes] of Object.entries(audio.voices.lanes))for(const lane of lanes)
    spare+=lane.spare.front.length+lane.spare.deep.length+(pool==='ui'?0:3)
  return ctx.wired-spare
}

// --- a city that goes wild ---
const KINDS=['helicopter','jet','car','tank','truck','boat','ambulance']
function chaos(s){
  const {dice,arena,player,eye,fx}=s,houses=district().towers,odds=p=>dice()<p,span=(a,b)=>a+(b-a)*dice(),pick=list=>list[Math.floor(dice()*list.length)]
  // At the ear, near, far, and beyond everything.
  const place=(far=pick([0,3,40,200,900,1e5]))=>vec(eye.x+span(-far,far),span(0,Math.min(far,120)),eye.z+span(-far,far))
  const some=(p,most,make)=>odds(p)?Array.from({length:1+Math.floor(dice()*most)},make):[]
  const size=()=>vec(span(1,40),span(1,14),span(2,14))
  const machine=kind=>({kind,p:place(),v:vec(span(-160,160),span(-20,20),span(-160,160)),q:{x:0,y:0,z:0,w:1},s:size(),hp:pick([0,40,90]),maxHp:90,
    rotorPower:pick([0,.4,1]),burner:dice(),failing:odds(.2),velocity:span(-20,20)})
  const craft=kind=>({obj:{...machine(kind),p:eye,load:span(0,3)},hp:span(0,100),maxHp:100,name:kind,speed:pick([0,span(0,200)]),throttle:span(-1,1),
    siren:odds(.3),cockpit:odds(.5),warning:pick(['','Stall','Pull up','Rotor damaged']),lock:{ready:pick([-1,.5,1])},
    flight:{started:true,power:dice(),ground:odds(.3),down:odds(.3),blades:pick([0,2,4])}})
  const sources={
    player(){
      eye.copy(pick([vec(0,1.7,0),vec(0,300,0),vec(1e5,2,1e5),...['airport','pier','docks','refinery','power','hills','oldtown','fort'].map(middle)]))
      Object.assign(player,{craft:odds(.6)?craft(pick(KINDS)):null,mask:odds(.3),grounded:odds(.6),flying:odds(.3),vanished:odds(.2),slow:odds(.25)})
      player.velocity.set(span(-20,20),0,span(-20,20))
      arena.inside=odds(.25)?{tower:pick(houses),floor:Math.floor(span(0,3))}:null
      if(arena.inside)eye.set(arena.inside.tower.x+span(-9,9),arena.inside.tower.base+2,arena.inside.tower.z+span(-9,9))
      arena.city={towers:odds(.6)?houses:[],places:[]}
    },
    police(){
      const {response}=arena
      Object.assign(response,{units:some(.7,12,()=>machine(pick([...KINDS,'fighter','patrol','apc']))),shots:some(.5,20,()=>({p:place(),v:vec(200,0,0)})),
        missiles:some(.4,4,()=>({p:place(),v:vec(span(-250,250),0,0),q:{x:0,y:0,z:0,w:1},age:span(0,4),burning:odds(.5),homing:odds(.5),target:player})),
        hp:span(0,100),level:Math.floor(span(0,8)),pending:odds(.3)?1:0,advance:arena.time+span(0,20),searching:odds(.3)})
    },
    traffic(){
      Object.assign(arena,{cars:some(.8,60,()=>machine('car')),landings:some(.3,2,()=>({...machine('boat'),craft:'lander',ramp:dice()})),
        boats:some(.3,3,()=>machine('boat')),projectiles:some(.3,3,()=>({...machine('meteor'),size:3})),
        melee:odds(.3)?{kind:'chainsaw',running:odds(.7),contact:dice()}:null,look:pick(['day','night','dusk']),detail:pick([0,1,2,2])})
      arena.crowd={people:some(.6,30,()=>({p:place(20),panic:odds(.2)?1:0,hp:1})),jets:some(.2,3,()=>({p:place(),jet:{}}))}
      // Blocks on their way down, pieces of them on the ground, and a bridge.
      const speed=()=>vec(span(-9,9),span(-40,0),span(-9,9))
      arena.falling=some(.5,6,()=>({p:place(),s:size(),velocity:speed(),materialMass:span(20,9e5),load:span(0,900),spin:span(-1,1),free:odds(.4),foot:odds(.5)}))
      arena.rubble=new Set(some(.5,40,()=>({kind:'section',p:place(),s:size(),mass:span(.5,60),v:speed()})))
      arena.bridges=some(.3,2,()=>({drops:some(.8,4,()=>({p:place(),s:size(),mass:span(5,90),beforeV:speed()}))}))
    },
    weather(){
      arena.weather=odds(.5)?{wind:vec(span(-20,20),0,span(-20,20)),rain:dice(),storm:dice()}:null
      arena.disasters={active:odds(.5)?{kind:pick(['quake','tornado','flood']),power:dice(),p:place(),left:9,seconds:20}:null,run:{r:span(8,40)}}
      arena.flood={active:odds(.3),phase:pick(['warning','wave','standing','draining']),front:pick([Infinity,span(-40,600)]),due:span(-9,30),
        field:{dx:0,dz:-1},depthAt:()=>dice()*2,flowAt:(x,z,out)=>out.set(0,0,-7)}
      arena.power=odds(.4)?{lit:()=>odds(.5)}:null
    },
    works(){
      arena.blaze={fires:some(.5,3,()=>({eye:place(),count:Math.floor(span(0,60))}))}
      arena.refinery={alight:some(.3,2,()=>({fire:place(),r:span(4,12)})),flare:{burning:odds(.7)}}
      arena.utilities={leaks:some(.4,3,()=>({p:place(),lit:odds(.5),r:span(.5,3),out:odds(.3)})),jets:some(.4,3,()=>({p:place(),force:dice(),out:odds(.3)}))}
      arena.hangar={falling:some(.2,2,()=>machine(pick(['helicopter','jet'])))}
      arena.structures={list:odds(.7)?[['crane','docks'],['flare stack','refinery'],['cooling tower','power']].map(([name,area])=>
        ({name,category:'works',area,p:middle(area),height:30,share:dice(),down:odds(.3)})):[]}
      fx.fires=some(.4,5,()=>({p:place(),power:dice()}))
      fx.chips=some(.4,80,()=>({p:place(pick([1,6,20])),s:vec(span(.05,1),.1,.1),glass:odds(.5),slide:odds(.8)?{speed:span(0,14)}:null,sleeping:odds(.1)}))
    },
    rails(){
      arena.train=odds(.6)?{stations:[{s:0},{s:400}],at:s=>vec(s,9,12),rakes:some(.9,2,()=>({v:pick([0,span(0,14)]),doors:dice(),cars:Array.from({length:4},()=>({p:place()}))}))}:null
      arena.boss=odds(.5)?{alive:odds(.8),p:place(),hp:span(0,1000),maxHp:1000,hitAt:pick([-Infinity,arena.time]),ventedAt:pick([-Infinity,arena.time]),
        broken:Math.floor(span(0,5)),guns:{charge:dice(),vents:dice(),turn:span(-.5,.5)}}:null
      const near=()=>vec(eye.x+span(-90,90),4,eye.z+span(-90,90))
      arena.rides=odds(.5)?{wheel:{home:near(),p:near(),roll:odds(.4)?{speed:span(0,9)}:null,state:pick(['turning','stopped','rolling','fallen']),gone:odds(.2)},
        train:{middle:near(),cars:[{p:near()},{p:near()}],v:span(0,24),at:span(0,300),lift:80,gone:odds(.2)},
        spinners:['carousel','swings'].map(kind=>({kind,p:near(),speed:span(0,1.4),gone:odds(.2)}))}:null
    }
  }
  const objects=[null,()=>machine('car'),()=>machine('boat'),()=>machine('tank'),()=>machine('fighter'),()=>({...machine('tower'),materialMass:span(10,9e5)}),
    ()=>({kind:'boss',vent:odds(.5)}),()=>({tone:pick(['info','good','warn','bad'])}),()=>({echo:odds(.5)})]
  const events=[...Object.keys(recipes),'dust','thrown','armor','petrolBurn','collapse','bossFall','missionWon','missionLost','disabled','missileWarning']
  return {
    all(){for(const name in sources)sources[name]()},
    one(){sources[pick(Object.keys(sources))]()},
    // Whatever the simulation has to say in one picture. A position may be broken.
    talk(){
      for(let i=Math.floor(span(0,9));i>0;i--){
        const obj=pick(objects)?.()??null,p=odds(.12)?null:odds(.03)?{x:NaN,y:NaN,z:NaN}:place()
        s.audio.play(pick(events),p,pick([0,1,1,2,span(0,30),span(0,900)]),obj,odds(.4)?vec(span(-90,90),0,span(-90,90)):null)
      }
      if(odds(.4))s.audio.landing(place(),span(0,6000),eye)
      if(odds(.2))fx.contacts.push({kind:pick(['slabLand','knock','glass']),p:place(),power:span(0,40)})
    },
    // Nothing is left of all this. The city stands where it was.
    calm(){
      const fresh=city(eye)
      for(const key of Object.keys(arena))if(key!=='response'&&key!=='time')delete arena[key]
      Object.assign(arena,{...fresh.arena,time:arena.time,response:Object.assign(arena.response,{...fresh.arena.response,player})})
      Object.assign(player,{...fresh.player,velocity:player.velocity.set(0,0,0)})
      fx.fires=[];fx.chips=[];fx.contacts=[]
      eye.set(0,1.7,0)
    }
  }
}
const BASE=['hum','murmur','wind','buffet']

for(const seed of [3,17])test('nothing that happens stops the frame or leaves a sound behind, run '+seed,t=>{
  const s=studio(t,{seed,slack:()=>1+Math.floor(s.dice()*20)}),{ctx,audio,work,player,arena,dice}=s,wild=chaos(s)
  audio.unlock()
  s.run(1)
  // Built when somebody first enters such a place.
  for(const name of ['street','room'])assert.ok(audio.mix.hall(name))
  let fixed=null,most=0
  for(let round=0;round<5;round++){
    wild.all()
    for(let i=0;i<360;i++){
      if(dice()<.04)wild.one()
      wild.talk()
      // The menus, the settings and a new city come in the middle of it.
      if(dice()<.004){audio.pause();if(dice()<.5)ctx.advance(dice()*3)}
      if(dice()<.003)audio.releaseRun()
      if(dice()<.004)audio.configure({volume:dice()<.3?0:dice(),music:dice()<.4?0:dice(),muted:dice()<.3})
      if(dice()<.02){audio.configure({volume:1,music:.5});audio.unlock()}
      s.frame(dice()<.3,dice()<.3)
      const {voices,loops:beds}=audio
      assert.ok(voices.sources>=0&&voices.sources<=Math.max(...CAP)&&beds.live.size<=Math.max(...BEDS),'too many sources')
      if(i%20===0)assert.equal(strays(s),0,'a source without an owner')
      most=Math.max(most,ctx.playing.size)
      assert.ok(work.at('band')<=1&&work.at('workshop')<=2,'more threads than needed')
    }
    // Everything is over. What went on because of it has to end by itself.
    wild.calm()
    audio.configure({volume:1,music:.5})
    audio.unlock()
    arena.look='day'
    s.run(26,.05)
    assert.deepEqual([...audio.loops.live.keys()].filter(name=>!BASE.includes(name)),[],'loops without a source')
    assert.equal(audio.loops.leaving.size,0)
    assert.equal(audio.voices.sources,[...audio.voices.live].reduce((sum,v)=>sum+v.parts.size,0))
    // Pause. A second later the device is silent, and as many nodes are left as
    // after the last one.
    audio.pause()
    ctx.advance(1.5)
    assert.equal(ctx.playing.size,0,'something plays on in the pause')
    assert.equal(audio.voices.live.size,0)
    if(round>1){
      fixed??=wiring(s)
      assert.equal(wiring(s),fixed,'nodes that nobody took off the wire')
    }
  }
  assert.ok(most<260,'at most '+most+' sources at once')
  assert.ok(!audio.disabled&&!audio.later.left.length)
})

// --- one at a time ---
test('the gravity tool hums the same at the airport as everywhere else',t=>{
  const s=studio(t),{audio,eye}=s,hum=()=>audio.loops.live.get('field'),levels=[]
  audio.unlock()
  eye.copy(middle('airport'))
  s.run(3)
  for(let i=0;i<120;i++){
    s.frame(false,true)
    if(i>30)levels.push(hum().last.level)
  }
  assert.ok(hum().node.buffer===audio.bank.bass,'it hums with the air of the airfield')
  assert.ok(Math.min(...levels)>.3,'it flutters down to '+Math.min(...levels))
  // Whoever lets go hears it end, and the airfield goes on.
  s.run(3)
  assert.ok(!hum()&&audio.loops.live.has('airfield'))
})
test('what came down while the map was open does not crash when it closes',t=>{
  const s=studio(t),{audio,ctx,eye}=s
  audio.unlock()
  s.run(2)
  // The map covers the game without stopping it. No picture reaches the mixer.
  for(let i=0;i<60*15;i++){
    ctx.advance(dt)
    s.work.post()
    if(i<60*8&&i%3===0)audio.landing(vec(eye.x+20,1,eye.z-20),4000,eye)
  }
  let most=0
  for(let i=0;i<120;i++){s.frame();most=Math.max(most,audio.loops.live.get('crush')?.last.level??0)}
  assert.ok(most<.05,'it grinds at '+most)
})

test('a game that starts long before its recordings are there loses only their sound',t=>{
  const s=studio(t,{slack:()=>900}),{audio,ctx}=s,wild=chaos(s)
  audio.unlock()
  for(let i=0;i<840;i++){
    if(i%120===0)wild.all()
    wild.talk()
    s.frame(i%2>0,i%3>0)
  }
  // Tones need no recording. All the rest waits, and nothing is ordered twice.
  assert.ok(!Object.keys(audio.bank).length&&!audio.loops.live.size&&s.work.at('workshop')<=2)
  assert.ok([...ctx.playing].every(node=>node.kind==='oscillator'))
  wild.calm()
  s.run(40,.05)
  assert.ok(BASE.every(name=>audio.loops.live.has(name))&&audio.bank.shotgun.length===3)
  audio.play('shotgun')
  assert.ok(audio.voices.sources>0)
})
test('without a device the game runs on in silence, and no thread is started for it',t=>{
  for(const [name,device] of [['missing',undefined],['forbidden',function(){throw Error('no device')}]]){
    const s=studio(t),{audio}=s,wild=chaos(s)
    globalThis.AudioContext=device
    wild.all()
    for(let i=0;i<200;i++){
      if(i%50===0){audio.unlock();audio.configure({volume:1,music:.5});audio.releaseRun()}
      wild.talk()
      audio.play('click')
      s.frame(true,true)
    }
    audio.pause()
    assert.ok(!audio.ctx&&!s.work.crew.length,name)
  }
})
test('a device that sleeps collects nothing, and wakes without a bang',t=>{
  const context=new FakeAudioContext(),{advance}=context
  Object.assign(context,{state:'suspended',resume:()=>Promise.resolve(),advance(){}})
  const s=studio(t,{context}),{audio,ctx}=s,wild=chaos(s)
  audio.unlock()
  const busy=pictures=>{for(let i=0;i<pictures;i++){if(i%90===0)wild.all();wild.talk();s.frame(true,true)}return ctx.nodes.length}
  const before=busy(1500),after=busy(1500)
  assert.ok(after-before<20,after-before+' nodes for nobody')
  assert.ok(!audio.pending.length&&audio.voices.sources<=CAP[2])
  // The first click wakes it.
  wild.calm()
  Object.assign(context,{state:'running',advance})
  const asleep=ctx.nodes.length
  s.frame()
  assert.ok(ctx.nodes.length-asleep<60)
  s.run(30,.05)
  assert.deepEqual([...audio.loops.live.keys()].sort(),[...BASE].sort())
  assert.equal(strays(s),0)
})
