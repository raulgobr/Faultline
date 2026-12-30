import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,rot,FORWARD} from '../src/game/common.js'
import {AudioFX} from '../src/game/audio.js'
import {CAP,SLOW} from '../src/game/audio-voices.js'
import {recipes} from '../src/game/audio-recipes.js'
import {FakeAudioContext,installAudio} from './helpers/fake-audio.js'

const dt=1/60,SOUND=343,ear=vec(0,1.7,0),view=FORWARD.clone()
const EAST=rot(0,-Math.PI/2,0),WEST=rot(0,Math.PI/2,0)
const LAYERS=['jet roar','jet tear','jet whine']

// A mixer on the stand-in device, with an empty city and an empty sky.
function stage(t){
  const {ctx,restore}=installAudio(new FakeAudioContext()),audio=new AudioFX()
  t.after(()=>{audio.pause();restore()})
  audio.configure({volume:1})
  audio.unlock()
  audio.paint()
  const arena={city:{towers:[]},cars:[],falling:[],rubble:new Set(),response:{units:[],shots:[],missiles:[]}}
  const {units,missiles}=arena.response
  // One picture of the game: everything in the air moves, then the mixer looks.
  const frame=(slow=false)=>{
    for(const o of [...units,...missiles])if(o.v)o.p.addScaledVector(o.v,dt*(slow?.25:1))
    for(const o of missiles)o.age+=dt
    ctx.advance(dt)
    audio.update(ear,view,0,slow,false,false,arena,{fires:[],chips:[],contacts:[]})
  }
  const run=(seconds,each)=>{for(let i=0;i<seconds/dt;i++){frame();each?.(ctx.currentTime)}}
  const loop=name=>audio.loops.live.get(name)
  const level=name=>loop(name)?.gain.gain.value??0
  const pitch=name=>loop(name)?.node.playbackRate.value??0
  return {audio,ctx,arena,units,missiles,frame,run,loop,level,pitch,
    loud:()=>LAYERS.reduce((sum,name)=>sum+level(name)**2,0)**.5}
}
// They run in with little thrust, as the simulation flies them.
const jet=(x,y,z,vx=160,extra={})=>({kind:'fighter',hp:100,maxHp:100,p:vec(x,y,z),v:vec(vx,0,0),q:(vx>0?EAST:WEST).clone(),burner:.3,...extra})
const missile=(x,y,z,vx=220,extra={})=>({p:vec(x,y,z),v:vec(vx,0,0),q:(vx>0?EAST:WEST).clone(),age:0,burning:true,homing:true,...extra})
// What physics says about a straight flight along x that is `ahead` metres
// before its closest point now and misses the ear by `miss` metres.
function heard(ahead,miss,speed){
  // Emission time -s solves (ahead+speed*s)^2+miss^2=(SOUND*s)^2.
  const a=SOUND**2-speed**2,b=-ahead*speed,c=-(ahead**2+miss**2)
  const s=(-b+Math.sqrt(b*b-a*c))/a,x=ahead+speed*s
  return {lag:s,distance:SOUND*s,rate:1/(1-speed*(x/Math.hypot(x,miss))/SOUND)}
}

test('a jet that passes at 160 m/s falls in pitch exactly as far as physics says',t=>{
  const {units,run,pitch,arena}=stage(t),miss=60,seen=[]
  units.push(jet(-1000,ear.y+miss,0))
  run(11,()=>{if(pitch('jet whine'))seen.push({ahead:-units[0].p.x,rate:pitch('jet whine')})})
  assert.ok(seen.length>400&&arena.response.units.length===1)
  // Far out on both sides, where the shift changes slowly.
  const before=seen.find(s=>s.ahead<=560),after=seen.find(s=>s.ahead<=-560)
  for(const s of [before,after])assert.ok(Math.abs(s.rate/heard(s.ahead,miss,160).rate-1)<.03,s.ahead+' m: '+s.rate)
  // (343+160)/(343-160)=2.75 between coming and going.
  assert.ok(Math.abs(before.rate/after.rate-503/183)<.12,String(before.rate/after.rate))
})
test('the noise of a jet comes from where it was, not from where it is seen',t=>{
  const {units,run,pitch,ctx}=stage(t)
  // It is seen at its closest, 343 m away, and heard there one second later.
  units.push(jet(-800,ear.y+SOUND,0))
  let seen=0,crossed=0
  run(9,now=>{
    if(!seen&&units[0].p.x>=0)seen=now
    if(!crossed&&seen&&pitch('jet whine')<=1)crossed=now
  })
  assert.ok(ctx.currentTime>8&&Math.abs(crossed-seen-1)<.05,'lag '+(crossed-seen))
})
test('exhaust tears behind a jet and the turbine whines ahead of it',t=>{
  // Both hang still 300 m away, so that nothing but the direction differs.
  const at=vx=>{
    const s=stage(t)
    s.units.push(jet(-300,ear.y,0,vx,{v:vec()}))
    s.run(2)
    return {tear:s.level('jet tear'),whine:s.level('jet whine')}
  }
  const coming=at(160),going=at(-160)
  assert.ok(going.tear>coming.tear*4,'tear '+going.tear/coming.tear)
  assert.ok(coming.whine>going.whine*4,'whine '+coming.whine/going.whine)
})
test('the afterburner adds level and moves the roar down',t=>{
  const at=burner=>{
    const s=stage(t)
    s.units.push(jet(-200,ear.y+80,0,-160,{burner,v:vec()}))
    s.run(2)
    return {roar:s.level('jet roar'),tear:s.level('jet tear'),hz:s.loop('jet roar').band.frequency.value}
  }
  const dry=at(0),wet=at(1)
  assert.ok(wet.roar>dry.roar*1.45&&wet.tear>dry.tear*2.5)
  assert.ok(wet.hz<dry.hz*.85)
})
test('a jet grows out of the city from a kilometre away and covers everything within 150 m',t=>{
  const {units,run,loud,audio}=stage(t),levels=[]
  units.push(jet(-1000,ear.y+60,0))
  run(.2)
  const far=loud()
  assert.ok(far>.004,'at 1000 m '+far)
  run(12,()=>levels.push(loud()))
  const top=Math.max(...levels),peak=levels.indexOf(top)
  assert.ok(top>.6,'at its closest '+top)
  // No drop on the way in, and a long rumble on the way out.
  for(let i=30;i<peak;i+=30)assert.ok(levels[i]>levels[i-30]*.97)
  const left=levels[peak+5*60]
  assert.ok(left<top*.4&&left>top*.03,'five seconds later '+left/top)
  assert.ok(audio.loops.live.get('hum').last.level<.1)
})
test('a tower between the ear and a jet takes its highs and spares the rumble',t=>{
  const at=towers=>{
    const s=stage(t)
    s.arena.city.towers=towers
    s.units.push(jet(-250,60,0,-160,{v:vec()}))
    s.run(2)
    return {air:s.loop('jet tear').air.frequency.value,tear:s.level('jet tear'),roar:s.level('jet roar')}
  }
  const open=at([]),covered=at([{x:-30,z:0,w:24,d:40,top:90,rows:[{}]}])
  assert.ok(covered.air<open.air*.6&&covered.tear<open.tear*.75)
  assert.ok(covered.roar/open.roar>covered.tear/open.tear)
})
test('one jet leads at a time, and the other takes over without a jump in pitch',t=>{
  const {units,run,audio,loop,ctx}=stage(t)
  units.push(jet(-300,ear.y+120,0),jet(-1100,ear.y+90,0))
  const nodes=new Set()
  let most=0,jump=0,last=null
  run(9,()=>{
    const lead=loop('jet tear')
    if(!lead)return
    const rate=lead.node.playbackRate.value
    if(last?.node===lead.node)jump=Math.max(jump,rate-last.rate)
    last={node:lead.node,rate}
    nodes.add(lead.node)
    most=Math.max(most,[...ctx.playing].filter(node=>node.buffer===audio.bank.tear).length)
  })
  assert.ok(nodes.size>=2&&nodes.size<=4,'handovers '+nodes.size)
  assert.ok(most<=2&&jump<.12,'most '+most+', jump '+jump)
})
test('a jet that is hit coughs, runs down and falls silent',t=>{
  const {units,arena,run,level,pitch,loop}=stage(t)
  units.push(jet(-60,ear.y+60,40,40))
  run(2)
  const [hit]=units,steady=level('jet roar'),spool=pitch('jet roar'),levels=[]
  assert.ok(steady>.1)
  // The simulation shuts the burner at once.
  hit.failing=true
  hit.burner=0
  run(1.2,()=>levels.push(level('jet roar')))
  let turns=0
  for(let i=2;i<levels.length;i++)if((levels[i]-levels[i-1])*(levels[i-1]-levels[i-2])<0)turns++
  assert.ok(turns>=6,'turns '+turns)
  assert.ok(pitch('jet roar')<spool*.93)
  // It leaves the list of units as a wreck and must not come back to life.
  hit.failing=false;hit.wrecked=true;hit.hp=0
  units.length=0
  arena.response.wrecks=[{u:hit}]
  run(5)
  assert.ok(level('jet roar')<.001)
  run(1.5)
  assert.ok(!loop('jet roar')&&!loop('jet tear')&&!loop('jet whine'))
})
test('a jet that keeps falling as a unit does not start its engine again',t=>{
  const {units,run,loud}=stage(t)
  units.push(jet(-60,ear.y+90,60,40))
  run(1)
  units[0].failing=true
  run(4.5)
  let most=0
  run(6,()=>{most=Math.max(most,loud())})
  assert.ok(most<.001,'heard again at '+most)
})
test('a wreck that hits the ground is quiet at once, a jet that leaves fades away',t=>{
  const after=(seconds,end)=>{
    const s=stage(t)
    s.units.push(jet(20,ear.y+30,30,60))
    s.run(1)
    const before=s.loud()
    end(s)
    s.run(seconds)
    return s.loud()/before
  }
  const crash=s=>{s.units[0].failing=true;s.units[0].v.set(0,0,0)}
  assert.ok(after(.65,crash)<.02)
  const gone=s=>{s.units.length=0}
  const soon=after(.6,gone),late=after(4,gone)
  assert.ok(soon>.3&&soon<.95&&late<.02,soon+' then '+late)
})

test('the crack of a pass arrives with the jet and is stronger the closer it is',t=>{
  const at=metres=>{
    const {audio,ctx,frame}=stage(t)
    audio.play('jetPass',vec(0,ear.y+metres,0),metres,{kind:'fighter'})
    frame()
    const voice=[...audio.voices.live].find(v=>v.kind==='jetPass')
    return {level:voice.level,sum:[...voice.parts].reduce((n,p)=>n+p.gain.gain.value,0),
      late:Math.min(...[...voice.parts].map(p=>p.node.began))-ctx.currentTime}
  }
  const near=at(60),middle=at(150),far=at(343)
  assert.ok(near.level>middle.level*1.4&&middle.level>far.level*1.3)
  assert.ok(near.sum>middle.sum*1.4&&middle.sum>far.sum*1.3)
  assert.ok(Math.abs(far.late-1)<.01&&Math.abs(near.late-60/SOUND)<.01)
})
test('a launch is heard after its travel time, and so is the missile itself',t=>{
  const {audio,ctx,missiles,run,level,frame}=stage(t)
  frame()
  const p=vec(-SOUND,ear.y,0),start=ctx.currentTime
  missiles.push(missile(-SOUND,ear.y,0,0.1))
  audio.play('missileLaunch',p,1,missiles[0])
  frame()
  const voice=[...audio.voices.live].find(v=>v.kind==='missileLaunch')
  assert.ok(voice&&voice.parts.size>=3)
  // One second for the way, and a moment on the rail before the motor lights.
  assert.ok(Math.abs(Math.min(...[...voice.parts].map(x=>x.node.began))-start-1.17)<.03)
  let first=0
  run(2,now=>{if(!first&&level('missile hiss')>.002)first=now-start})
  assert.ok(first>.97&&first<1.2,'first heard after '+first)
})
test('a missile that comes at the ear rises in pitch, drops as it passes and thins out after burnout',t=>{
  const {missiles,run,pitch,level}=stage(t),seen=[]
  const m=missile(-600,ear.y+5,0,150)
  missiles.push(m)
  run(5,()=>{
    m.v.x=Math.min(260,m.v.x+44*dt)
    if(pitch('missile hiss')&&level('missile hiss')>.001)seen.push({x:m.p.x,rate:pitch('missile hiss')})
  })
  const coming=seen.filter(s=>s.x<-40),after=seen.filter(s=>s.x>150)
  for(let i=20;i<coming.length;i+=20)assert.ok(coming[i].rate>=coming[i-20].rate*.995)
  assert.ok(coming.at(-1).rate>coming[0].rate*1.2,coming[0].rate+' to '+coming.at(-1).rate)
  assert.ok(after[0].rate<.75)
  const burn=stage(t),coast=stage(t)
  for(const [s,burning] of [[burn,true],[coast,false]]){
    s.missiles.push(missile(-80,ear.y,0,0,{burning,age:3}))
    s.run(1.2)
  }
  assert.ok(coast.level('missile motor')<burn.level('missile motor')*.1)
  assert.ok(coast.level('missile hiss')<burn.level('missile hiss')*.7&&coast.level('missile hiss')>0)
})
test('the missile that is heard is the nearest, and its noise ends when it hits',t=>{
  const {missiles,run,loop,level}=stage(t)
  const far=missile(-500,ear.y,0,10),near=missile(0,ear.y,-90,0)
  far.age=near.age=4
  missiles.push(far,near)
  run(1)
  assert.ok(Math.abs(loop('missile hiss').pan.pan.value)<.2)
  missiles.length=0
  run(1.6)
  assert.ok(level('missile hiss')<.002)
  run(1.5)
  assert.ok(!loop('missile hiss')&&!loop('missile motor'))
})

test('the missile warning is a clean tone in the ear that rises as the missile closes in',t=>{
  const beep=size=>{
    const {audio,ctx,frame}=stage(t)
    audio.play('missileWarning',ear,size)
    const [voice]=audio.voices.live,parts=[...voice.parts]
    assert.ok(!voice.world&&parts.every(p=>p.node.kind==='oscillator'))
    const start=ctx.currentTime
    let top=0,length=0,hz=0
    for(let i=0;i<24;i++){
      ctx.advance(.005)
      const level=parts[0].gain.gain.value
      if(level>top){top=level;hz=parts[0].node.frequency.value}
      if(level>top*.5)length=ctx.currentTime-start
    }
    frame()
    return {hz,top,length}
  }
  const far=beep(0),near=beep(1),again=beep(1)
  assert.equal(near.hz,again.hz)
  assert.ok(near.hz>far.hz*1.1&&near.hz<far.hz*1.6)
  assert.ok(near.top>far.top*1.1&&near.top<far.top*2)
  // Long enough to be a tone and short enough for ten in a second.
  assert.ok(near.length>.04&&near.length<.1,'length '+near.length)
})
test('a launch and a pass are heard through a collapse and gunfire',t=>{
  const {audio,arena,frame}=stage(t),heard=new Set()
  arena.falling.push({p:vec(0,40,-50),velocity:vec(0,-14,0),spin:0,s:vec(26,30,26),materialMass:3400})
  for(let i=0;i<150;i++){
    if(i%3===0)audio.play('chunkHit',vec(i%7,1,-30-i%11),14,{mass:900,speed:17})
    if(i%7===0)audio.play('auto',ear,1)
    if(i%40===0)audio.play('blast',vec(3,1,-20),9.65)
    if(i===70)audio.play('missileLaunch',vec(-420,120,60),1)
    if(i===90)audio.play('jetPass',vec(20,150,40),160)
    frame()
    for(const voice of audio.voices.live)heard.add(voice.kind)
  }
  assert.ok(heard.has('missileLaunch')&&heard.has('jetPass'))
})
test('of two jets that attack as a pair, every launch and both passes are heard',t=>{
  // Seconds and metres of a real attack. Two launches arrive almost together,
  // and the closer jet passes right behind the other one.
  const attack=[[0,'missileLaunch',708],[.62,'missileLaunch',708],[.98,'missileLaunch',562],[1.35,'missileLaunch',600],
    [6,'jetPass',240],[6.35,'jetPass',182]]
  const {audio,frame}=stage(t),voices=new Set()
  for(let i=0;i<8/dt;i++){
    while(attack.length&&attack[0][0]<=i*dt){
      const [,kind,metres]=attack.shift()
      audio.play(kind,vec(0,ear.y,-metres),kind==='jetPass'?metres:1)
    }
    frame()
    for(const voice of audio.voices.live)voices.add(voice)
  }
  const count=kind=>[...voices].filter(v=>v.kind===kind).length
  assert.equal(count('missileLaunch'),4)
  assert.equal(count('jetPass'),2)
})
test('no beep of a hurried warning is lost under a collapse, a jet and gunfire, nor slowed with time',t=>{
  const {audio,arena,units,frame}=stage(t)
  units.push(jet(-300,ear.y+70,0))
  arena.falling.push({p:vec(0,40,-50),velocity:vec(0,-14,0),spin:0,s:vec(26,30,26),materialMass:3400})
  const beeps=new Set()
  let sent=0
  for(let i=0;i<240;i++){
    if(i%2===0)audio.play('chunkHit',vec(i%7,1,-30-i%11),14,{mass:900,speed:17})
    if(i%7===0)audio.play('auto',ear,1)
    if(i%30===0)audio.play('blast',vec(3,1,-20),9.65)
    if(i%5===0){audio.play('missileWarning',ear,i/240);sent++}
    for(const voice of audio.voices.live)if(voice.kind==='missileWarning')beeps.add(voice)
    frame(i>120)
    assert.ok(audio.voices.sources<=CAP[2])
  }
  assert.equal(beeps.size,sent)
})

test('an empty sky costs nothing, and pausing silences whatever flies',t=>{
  const {audio,ctx,units,missiles,run,frame}=stage(t)
  run(1)
  assert.ok(![...audio.loops.live.keys()].some(name=>/jet|missile/.test(name)))
  units.push(jet(-200,ear.y+80,0),jet(-260,ear.y+90,0))
  missiles.push(missile(-90,ear.y+5,0,150,{age:2}),missile(-120,ear.y+5,0,150,{age:2}))
  run(.4)
  assert.ok(audio.loops.live.has('jet roar')&&audio.loops.live.has('missile hiss'))
  audio.pause()
  ctx.advance(.2)
  assert.equal(ctx.playing.size,0)
  // A jet that was already in the air is heard at once when play goes on.
  for(let i=0;i<8;i++)frame()
  assert.ok(audio.loops.live.has('jet roar'))
})
test('slow motion lowers a jet and stretches its delay instead of tearing its sound apart',t=>{
  const {units,run,frame,pitch}=stage(t)
  units.push(jet(-500,ear.y+100,0))
  run(1.5)
  const before=pitch('jet whine'),seen=[]
  for(let i=0;i<60;i++){frame(true);seen.push(pitch('jet whine'))}
  assert.ok(Math.abs(seen.at(-1)/before-SLOW)<.05)
  for(let i=1;i<seen.length;i++)assert.ok(seen[i]<=seen[i-1]*1.01)
})
test('broken numbers from the air never reach the audio device',t=>{
  const {audio,units,missiles,run}=stage(t)
  units.push(jet(-200,NaN,0),{kind:'fighter',hp:5,p:vec(-90,40,0)},{kind:'fighter',hp:5})
  missiles.push(missile(NaN,2,0),{p:vec(-30,4,2)},{})
  run(1.5)
  for(const kind of ['jetPass','missileLaunch','missileWarning']){
    assert.ok(recipes[kind],kind)
    audio.play(kind,vec(3,NaN,1),NaN,null)
    audio.play(kind,null,-4)
    audio.play(kind,vec(3,2,1))
  }
  run(.5)
  assert.ok(!audio.disabled)
})
test('a healthy jet that flies into something falls silent with the crash',t=>{
  const {units,arena,run,loud}=stage(t),u=jet(-330,60,40)
  units.push(u)
  run(2.2)
  const before=loud()
  assert.ok(before>0)
  Object.assign(u,{crashed:true,wrecked:true,hp:0})
  arena.response.units=[]
  // The last of its noise is still on the way.
  run(u.p.distanceTo(ear)/SOUND+.3)
  assert.ok(loud()<before*.06,'still at '+(loud()/before).toFixed(2))
})
