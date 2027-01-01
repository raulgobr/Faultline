import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {makeTower} from '../src/game/district.js'
import {Score,blame} from '../src/game/score.js'
import {settleRuins} from '../src/game/ruins.js'
import {weakestJoint} from '../src/game/structure.js'
import {blast} from '../src/game/arena-blast.js'
import {closeSystems,createSystems,hearSystems} from '../src/game/systems.js'
import {H,seeded,suiteAddress,vec} from '../src/game/common.js'
import {createBlaze} from '../src/game/blaze.js'
import {DEEDS} from '../src/game/pay.js'
import {BURN,OUT,SMOULDER,SOAKED,MOST} from '../src/game/blaze-fire.js'
import {HEIGHT,WIDTH,lotOf} from '../src/game/blaze-soot.js'

await Physics.ready()

const house=(nx,nz,levels,{x=0,z=0,index=12}={})=>{
  const b=makeTower(x,z,nx,nz,levels,1,seeded(10),index)
  b.kind='tower'
  b.floorsAtStart=levels
  return b
}
// Everything that the fire needs, without solver, effects or people.
function stage(towers,seed=5,more={}){
  const events=[]
  const a={time:0,city:{towers},score:new Score(),emit:(kind,p,size)=>events.push({kind,size,at:a.time}),
    wound(b,tiles,p,source,chain){
      const joint=weakestJoint(b)
      if(joint)b.failure??={joint,source:p,at:a.time,chain}
    },...more}
  const z=a.blaze=createBlaze(a)
  z.rng=seeded(seed)
  const run=(seconds,until=()=>false)=>{
    for(let i=0;i<Math.round(seconds/dt)&&!until();i++){a.time+=dt;z.step(dt)}
    return a.time
  }
  const count=kind=>events.filter(e=>e.kind===kind).length
  return {a,z,events,run,count,first:kind=>events.find(e=>e.kind===kind)?.at??Infinity}
}
// The middle of the south wall.
const wall=(b,f,i=Math.floor(b.nx/2))=>vec(b.x+(i+.5-b.nx/2)*b.dx,b.base+(f+.5)*H,b.z+b.d*.5)
const bays=(fire,wanted)=>{
  const list=[],{b,N}=fire
  if(!b)return list // it is out
  for(let n=0;n<N*b.rows.length;n++)if(wanted.includes(fire.stage[n]))list.push({f:n/N|0,i:(n%N)/b.nz|0,j:n%b.nz})
  return list
}
const touched=fire=>bays(fire,[BURN,OUT])

test('flames climb the facade much faster than they move sideways, and hardly go down',()=>{
  const b=house(6,6,24),s=stage([b]),fire=s.z.ignite(b,wall(b,8),1)
  s.run(100)
  const seen=touched(fire),up=Math.max(...seen.map(o=>o.f))-8,down=8-Math.min(...seen.map(o=>o.f))
  const wide=Math.max(...seen.map(o=>Math.abs(o.i-3)))
  assert.ok(up>=4,`only ${up} storeys up`)
  assert.ok(up>=wide*2,`${up} storeys up and ${wide} bays sideways`)
  assert.ok(down<=1,`${down} storeys down`)
})

test('a bay burns for one to two minutes, is black afterwards and does not burn again',()=>{
  const b=house(3,4,6),s=stage([b]),fire=s.z.ignite(b,wall(b,2,1),1)
  const [{f,i,j}]=bays(fire,[BURN]),n=f*fire.N+i*b.nz+j
  const out=s.run(200,()=>fire.stage[n]!==BURN)
  assert.ok(out>=59&&out<=121,`burnt for ${out} s`)
  assert.equal(fire.stage[n],OUT)
  assert.equal(s.z.soot.burnt(b,f,b.rows[f].tiles[i*b.nz+j]),1)
  assert.ok(s.z.ignite(b,wall(b,2,1),1)===fire)
  assert.equal(fire.stage[n],OUT,'ashes caught fire')
})

test('most small flames die by themselves, a real fire takes hold',()=>{
  const spreads=heat=>{
    let n=0
    for(let k=0;k<40;k++){
      const b=house(4,4,8),s=stage([b],k*31+7),fire=s.z.ignite(b,wall(b,2),heat)
      s.run(75)
      if(touched(fire).length>1||fire.count>1)n++
    }
    return n
  }
  const small=spreads(.3),real=spreads(1)
  assert.ok(small>=4&&small<=20,`${small} of 40 small flames grew`)
  assert.equal(real,40)
})

test('burnt bays carry less, and the storey with them',()=>{
  const b=house(5,5,12),s=stage([b]),before=b.rows.map(r=>r.tiles.map(t=>t.strength))
  s.z.ignite(b,wall(b,3),1)
  s.run(120)
  const row=b.rows[3],lost=row.tiles.filter((t,k)=>t.strength<before[3][k]*.5)
  assert.ok(lost.length>=2,'nothing got weak')
  assert.ok(Math.abs(row.load-row.tiles.reduce((v,t)=>v+(t.alive?t.strength:0),0))<1e-6,'the storey does not add up')
  assert.ok(row.load<row.capacity)
  row.tiles.forEach((t,k)=>assert.equal(t.strength>1,before[3][k]>1,'a column is drawn as something else'))
  assert.equal(b.rows[0].load,b.rows[0].capacity,'a storey that never burnt got weak')
})

test('the frame groans, then single floors drop, then a storey gives way',()=>{
  const b=house(6,6,20),s=stage([b])
  const marks=()=>{const list=[];s.z.marks((p,text)=>list.push(text));return list.length}
  s.z.ignite(b,wall(b,2),1)
  s.run(60)
  assert.equal(marks(),0)
  let marked=Infinity
  s.run(600,()=>{if(marks()&&marked===Infinity)marked=s.a.time;return b.failure})
  assert.ok(b.failure,'it stands for ever')
  assert.ok(marked<s.a.time-8,'nobody was told to run')
  assert.ok(s.first('steelGroan')+30<s.first('floorCave'),'no warning')
  assert.ok(s.first('floorCave')+20<s.first('steelBreak'),'no floor dropped before the end')
  assert.ok(s.count('steelGroan')>=5)
})

for(const [name,size,from,to] of [['a tower of 20 storeys',[6,6,20],4,6],['a small house',[3,4,4],1.5,2.5],['a house of 9 storeys',[5,5,9],2.4,4]]){
  test(`${name} that nobody puts out gives way after ${from} to ${to} minutes`,()=>{
    for(const seed of [1,2,3,4]){
      const b=house(...size,{index:seed*9}),s=stage([b],seed)
      s.z.ignite(b,wall(b,1+seed%2,seed%size[0]),1)
      const minutes=s.run(900,()=>b.failure)/60
      assert.ok(b.failure&&minutes>=from&&minutes<=to,`${minutes.toFixed(1)} minutes`)
    }
  })
}

test('heavy rain slows a fire down',()=>{
  const grown=rain=>{
    const b=house(6,6,20),s=stage([b],5,{weather:{rain,wind:vec()}}),fire=s.z.ignite(b,wall(b,3),1)
    s.run(130)
    const seen=touched(fire)
    return {bays:seen.length,up:Math.max(...seen.map(o=>o.f))-3}
  }
  const dry=grown(0),wet=grown(1)
  assert.ok(wet.bays*2.5<dry.bays,`${wet.bays} bays in the rain and ${dry.bays} without`)
  assert.ok(wet.up<=dry.up*.65,`${wet.up} storeys up in the rain and ${dry.up} without`)
})

test('a close building catches fire, one across the street does not',()=>{
  const b=house(5,5,14),close=house(5,5,14,{x:31,index:13}),far=house(5,5,14,{x:-60,index:14}),s=stage([b,close,far])
  s.z.ignite(b,vec(b.x+b.w*.5,b.base+10,b.z),1)
  s.run(400,()=>s.z.of(close))
  assert.ok(s.z.of(close),'it never jumped a gap of five metres')
  assert.equal(s.z.of(far),null)
  // The same cause, so the same chain of damage.
  assert.ok(s.z.of(close).chain===s.z.of(b).chain)
})

test('a collapse through fire begins with what has lit the fire',()=>{
  const light=(s,b,deed)=>{
    s.a.deed=deed
    s.z.ignite(b,vec(b.x+b.w*.5,b.base+10,b.z),4)
    s.a.deed=null
  }
  for(const [deed,cause] of [[DEEDS.meteor,'meteor'],[null,'']]){
    // The steel of the house gives way, or the fire has reached the next one before.
    const alone=house(5,5,8),s=stage([alone])
    light(s,alone,deed)
    s.run(900,()=>!!alone.failure)
    assert.equal(alone.failure?.chain.cause??'nothing',cause)
    const b=house(5,5,14),close=house(5,5,14,{x:31,index:13}),two=stage([b,close])
    light(two,b,deed)
    two.run(400,()=>two.z.of(close))
    assert.equal(two.z.of(close)?.chain.cause??'nothing',cause)
  }
  // A fire of the city's own forces becomes the player's as soon as he adds to it.
  const b=house(5,5,8),s=stage([b])
  s.a.unpaid=true
  light(s,b,null)
  s.a.unpaid=false
  light(s,b,DEEDS.well)
  s.run(900,()=>!!b.failure)
  assert.ok(b.failure.chain.cause==='well'&&!b.failure.chain.unpaid)
})

test('no more than eight houses and 400 bays burn at once',()=>{
  const towers=Array.from({length:11},(_,i)=>house(6,6,26,{x:i*100,index:i})),s=stage(towers)
  for(const b of towers)for(let f=2;f<26;f+=3)s.z.ignite(b,wall(b,f),1)
  let most=0
  s.run(150,()=>{most=Math.max(most,s.z.alight);return false})
  assert.equal(s.z.fires.length,8)
  assert.ok(most<=MOST&&most>MOST*.9,`${most} bays`)
  assert.equal(s.z.alight,s.z.fires.reduce((v,o)=>v+o.count,0),'the count is off')
})

// A hose takes strength from the record in the list of fires, see firefight().
function hoses(s,fx,power){
  return ()=>{
    for(const f of fx.fires)if(f.p.y<=28)f.life-=power*dt
    return s.z.fires.length===0
  }
}
test('hoses put a small fire out as high as they reach, once somebody has called',()=>{
  const fx={fires:[]},b=house(5,5,7),s=stage([b],3,{fx}),fire=s.z.ignite(b,wall(b,1),1)
  s.run(15)
  assert.equal(fx.fires.length,0,'the brigade was there before anybody could call it')
  s.run(10)
  assert.ok(fx.fires.length>0&&fx.fires[0].p.z>b.z+b.d*.5,'no flame in front of the wall')
  s.run(400,hoses(s,fx,9.6))
  assert.ok(!b.failure&&!s.z.fires.length,'the crew lost the house')
  assert.equal(fx.fires.length,0,'a flame was left behind')
  const worst=Math.max(...b.rows.map(row=>1-row.load/row.capacity))
  assert.ok(fire.saved>2&&worst<.2,`${fire.saved} rooms saved, a storey has lost ${worst.toFixed(2)} of its strength`)
})
test('one engine saves rooms, but not the tower that a missile has set on fire',()=>{
  for(const [levels,low] of [[9,1],[20,2]]){
    const fx={fires:[]},b=house(5,5,levels),s=stage([b],3,{fx}),fire=s.z.ignite(b,wall(b,low),3)
    let saved=0
    // Two nozzles, wherever they stand.
    const spray=()=>{
      const seen=fx.fires.filter(f=>f.p.y<=28)
      for(const f of seen)f.life-=6.4/seen.length*dt
      saved=Math.max(saved,fire.saved)
      return b.failure
    }
    s.run(420,spray)
    assert.ok(b.failure,`${levels} storeys still stand, ${saved} rooms saved`)
    assert.ok(saved>=4,`${saved} rooms saved`)
  }
})
test('above their reach the fire goes on',()=>{
  const fx={fires:[]},b=house(5,5,16),s=stage([b],3,{fx})
  s.z.ignite(b,wall(b,9),1)
  s.run(600,()=>{hoses(s,fx,9.6)();return b.failure})
  assert.ok(b.failure&&b.failure.joint.row.f>=7)
})
test('a burst hydrant nearby leaves the crew with half the water',()=>{
  const saved=burst=>{
    const fx={fires:[]},b=house(5,5,6),s=stage([b],3,{fx}),fire=s.z.ignite(b,wall(b,1),1)
    if(burst)s.z.event('hydrantBurst',vec(b.x+20,0,b.z+20),1)
    s.run(50)
    s.run(60,hoses(s,fx,4))
    return fire.saved
  }
  const full=saved(false),half=saved(true)
  assert.ok(half>0&&half<=full*.7,`${half} and ${full} bays`)
})

test('the flood wave puts out what it covers and nothing above',()=>{
  const b=house(5,5,10),s=stage([b]),fire=s.z.ignite(b,wall(b,1),1)
  s.run(80)
  const above=touched(fire).filter(o=>o.f>1).length
  assert.ok(above>0&&touched(fire).some(o=>o.f===1))
  s.a.flood={active:true,levelAt:()=>9}
  s.run(2)
  assert.equal(bays(fire,[BURN,SMOULDER]).filter(o=>o.f<2).length,0)
  assert.ok(bays(fire,[SOAKED]).every(o=>o.f<2)&&touched(fire).filter(o=>o.f>1).length>=above)
  s.a.flood.active=false
  s.run(60)
  assert.equal(bays(fire,[BURN,SMOULDER]).filter(o=>o.f<2).length,0,'wet rooms burn')
})

test('fire engines and the crowd hear of it while it burns',()=>{
  const heard={response:0,crowd:0},b=house(5,5,8)
  const s=stage([b],5,{fx:{fires:[]},response:{event:kind=>{if(kind==='fire')heard.response++}},
    crowd:{time:3,event:kind=>{if(kind==='fire')heard.crowd++}}})
  s.z.ignite(b,wall(b,1),1)
  s.run(16)
  assert.ok(heard.response===0&&heard.crowd>=1,JSON.stringify(heard))
  s.run(40)
  assert.ok(heard.response>=5&&heard.crowd>=5,JSON.stringify(heard))
  assert.ok(s.a.crowd.spectacle.until>3,'nobody looks up')
  assert.ok(s.z.holds(vec(b.x+20,0,b.z+30))&&!s.z.holds(vec(b.x+200,0,b.z)))
})

test('what comes with fuel lights several rooms at once and never fails',()=>{
  const causes={
    'a jet':(s,b)=>s.z.blasted(wall(b,8),11,{obj:b},{kind:'fighter'},null),
    'a helicopter':(s,b)=>s.z.blasted(wall(b,8),9,{obj:b},{kind:'helicopter'},null),
    'a tanker':(s,b)=>s.z.blasted(vec(b.x,1,b.z+b.d*.5+9),17.5,null,{kind:'tanker',vehicle:true},null),
    // As far as the three stations of the city are from the nearest house.
    'a petrol station':(s,b)=>s.z.event('petrolBlast',vec(b.x,1,b.z+b.d*.5+32),22)
  }
  for(const [name,cause] of Object.entries(causes))for(let seed=1;seed<=8;seed++){
    const b=house(5,5,12),s=stage([b],seed)
    cause(s,b)
    s.run(8)
    assert.ok(bays(s.z.of(b),[BURN]).length>=3,`${name}, seed ${seed}`)
  }
  const near=house(5,5,12),far=house(5,5,12,{x:90,index:13}),s=stage([near,far])
  s.z.event('petrolBlast',vec(near.x,1,near.z+near.d*.5+32),22)
  assert.ok(s.z.of(near)&&!s.z.of(far))
})

test('what is left standing burns on at the top',()=>{
  const b=house(5,5,14),s=stage([b]),fire=s.z.ignite(b,wall(b,7),3)
  s.run(75)
  b.front={}
  b.rows.length=6
  s.run(6)
  assert.equal(bays(fire,[SMOULDER,BURN]).filter(o=>o.f>3).length,0,'it burns while the storeys still come down')
  b.front=null
  s.run(9)
  const left=bays(fire,[SMOULDER,BURN])
  assert.ok(left.filter(o=>o.f>3).length>=2&&left.every(o=>o.f<6),left.map(o=>o.f).join())
  assert.equal(s.z.alight,fire.count)
})

test('the player hears once that a tower burns and once that it will fall',()=>{
  const told=heat=>{
    const news=[],b=house(5,5,9),s=stage([b])
    s.a.emit=(kind,p,size,dir,obj)=>{if(kind==='notice')news.push({at:s.a.time,...obj})}
    s.z.ignite(b,wall(b,2),heat)
    s.run(400,()=>b.failure)
    return {news,b,s}
  }
  const {news,b,s}=told(1)
  assert.ok(b.failure)
  assert.deepEqual(news.map(n=>n.tone),['warn','bad'])
  assert.ok(news[0].at>10&&news[1].at<s.a.time-8,`${news.map(n=>n.at)} and the end at ${s.a.time}`)
  assert.match(news[1].text,/about to fall/)
})

test('the soot lies under the address of the panels and stays when the glow is gone',()=>{
  const b=house(4,5,6,{index:77}),s=stage([b]),fire=s.z.ignite(b,vec(b.x+b.w*.5,b.base+6,b.z),1)
  const [{f,i,j}]=bays(fire,[BURN]),bay=suiteAddress(b,i,j)%4096-1,{soot}=s.z
  s.run(30)
  // As in facade-fire.js: 56 buildings side by side, 64 storeys each.
  const lot=Math.floor(bay/36),texel=((Math.floor(lot/56)*64+f)*WIDTH+lot%56*36+bay%36)*2
  assert.ok(lot===lotOf(b)&&texel<WIDTH*HEIGHT*2)
  assert.ok(soot.data[texel]>150&&soot.data[texel+1]>150,`${soot.data[texel]} ${soot.data[texel+1]}`)
  assert.ok(soot.version>0)
  s.run(900,()=>!s.z.fires.length||b.failure)
  if(s.z.fires.length)s.z.close(fire)
  assert.equal(soot.data[texel],0,'cold ashes glow')
  assert.equal(soot.data[texel+1],255,'the wall is clean again')
})

test('missiles, meteors and fuel set buildings on fire, a gravity well does not',()=>{
  const fires=(...cause)=>{
    let n=0
    const b=house(5,5,6),s=stage([b])
    for(let k=0;k<400;k++){
      s.z.blasted(wall(b,2),9,null,...cause)
      if(s.z.fires.length){n++;s.z.close(s.z.fires[0])}
    }
    return n/400
  }
  const bolt=fires(null,{kind:'impulse'}),rock=fires(null,{kind:'meteor',first:true}),missile=fires(null,{homing:true})
  const car=fires({vehicle:true,kind:'traffic'},null),tanker=fires({vehicle:true,kind:'tanker'},null)
  assert.ok(bolt>0&&bolt<.1,`bolt ${bolt}`)
  assert.ok(rock>.3&&missile>.3&&car>.2&&tanker>.85,`${rock} ${missile} ${car} ${tanker}`)
  assert.equal(fires(null,null),0)
})
test('a burning wreck at the wall and a cloud of petrol set a building on fire',()=>{
  const b=house(5,5,6),s=stage([b]),wreck={vehicle:true,s:vec(2,1.5,4.4)}
  s.z.rng=()=>.2
  s.z.event('fire',wall(b,0).add(vec(0,0,14)),2,null,wreck)
  s.z.event('fire',wall(b,0).add(vec(0,0,2)),2,null,null)
  assert.equal(s.z.fires.length,0,'lit from across the street, or by nothing')
  s.z.event('fire',wall(b,0).add(vec(0,0,2)),2,null,wreck)
  assert.equal(s.z.fires.length,1)
  const far=stage([house(5,5,6),house(5,5,6,{x:90,index:3})])
  far.z.rng=()=>.2
  far.z.event('petrolBlast',vec(-20,1,0),22)
  assert.equal(far.z.fires.length,1)
})

// With the solver, so that the building really comes down.
function site(t,b){
  const events=[]
  const a=Object.assign(Object.create(Arena.prototype),{
    city:{towers:[b]},physics:new Physics(),score:new Score(),objects:[],active:new Set(),rubble:new Set(),
    changed:new Set(),ruins:[],ruinOwners:new Set(),settling:new Set(),falling:[],bridges:[],revision:0,ruinRevision:0,
    emit(kind,p,size,dir,obj){events.push(kind);hearSystems(a,kind,p,size,dir,obj)},random:seeded(445),time:1
  })
  createSystems(a,null)
  t.after(()=>a.physics.dispose())
  a.physics.rebuild(b)
  const run=(seconds,until=()=>false)=>{
    for(let i=0;i<Math.round(seconds/dt)&&!until();i++){
      a.time+=dt
      a.advanceFalls(dt)
      settleRuins(a)
      a.blaze.step(dt)
    }
  }
  return {a,events,run}
}
test('the ordinary collapse brings a burnt house down, and it is paid for',t=>{
  const b=house(3,4,4),s=site(t,b)
  s.a.emit('ignite',wall(b,1),6)
  assert.equal(s.a.blaze.fires.length,1)
  s.run(240,()=>s.a.score.collapses>0)
  assert.equal(s.a.score.collapses,1)
  assert.ok(s.a.falling.length>0&&b.rows.length<4)
  assert.ok(s.events.includes('floorCave')&&s.events.includes('collapse'))
  assert.ok(s.a.score.total>2000,`${s.a.score.total} points`)
})
for(const [who,light] of [['the city itself',(a,p)=>blame(a,true,()=>a.emit('ignite',p,6))],
  ['lightning',(a,p)=>{a.emit('lightning',p.clone(),1);a.emit('ignite',p,6)}]]){
  test(`nobody is paid for a house that ${who} has set on fire`,t=>{
    const b=house(3,4,4),s=site(t,b)
    light(s.a,wall(b,1))
    s.run(240,()=>s.a.score.collapses>0||s.events.includes('collapse'))
    s.run(1)
    assert.ok(s.events.includes('collapse'),'it did not fall')
    assert.equal(s.a.score.total,0)
  })
}
test('the blast of a meteor opens the wall and lights the rooms behind it',t=>{
  const b=house(5,5,8),s=site(t,b),p=wall(b,4)
  s.a.projectiles=[];s.a.wells=[];s.a.lamps=[]
  s.a.blaze.rng=()=>.1
  blast(s.a,p,9,vec(0,0,-1),{obj:b,p,normal:vec(0,0,1)},null,{kind:'meteor',first:true})
  const [fire]=s.a.blaze.fires
  assert.ok(fire?.b===b,'no fire')
  assert.ok(fire.tile(fire.live[0]).alive,'a bay burns that is gone')
})
test('nothing is left of a fire in the next city',t=>{
  const b=house(3,4,4),s=site(t,b),fx={fires:[]}
  s.a.fx=fx
  s.a.blaze.ignite(b,wall(b,1),1)
  s.run(25)
  assert.ok(fx.fires.length>0)
  const old=s.a.blaze
  closeSystems(s.a)
  assert.equal(fx.fires.length,0)
  assert.ok(s.a.blaze===null&&!old.fires.length&&!old.alight&&old.soot===null)
  const next=site(t,house(3,4,4))
  assert.equal(next.a.blaze.fires.length,0)
  assert.equal(next.a.blaze.soot,null,'memory for a city without a fire')
})
