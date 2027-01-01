import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Surge,arrives} from '../src/game/reactor-surge.js'
import {bare} from '../src/game/reactor-things.js'
import {recipes} from '../src/game/audio-recipes.js'
import {SurfaceHistory} from '../src/game/history-map.js'
import {Response} from '../src/game/response.js'
import {blame} from '../src/game/score.js'
import {onLand} from '../src/game/world.js'
import {blast} from './helpers/meltdown.js'

const offer=(a,id)=>a.missions.offers().find(o=>o.mission.id===id).state

test('missions about the station are won by its end, and not offered again',async t=>{
  const {a,run,boom}=await blast(t,vec(330,40,-330))
  assert.equal(offer(a,'cooling'),'ready')
  assert.ok(a.missions.start('cooling'))
  boom()
  run(4)
  assert.ok(a.missions.result,'it has ended')
  assert.equal(a.missions.result.mission.id,'cooling')
  assert.ok(a.missions.result.points>0,a.missions.result.why)
  for(const id of ['cooling','dark'])assert.equal(offer(a,id),'gone',id)
})

test('no patrol, truck or engine is sent to the ruins, but aircraft still come',async t=>{
  const {a,reactor,run,boom}=await blast(t,vec(330,40,-330)),{p}=reactor
  const sent=kind=>{
    const r=Object.create(Response.prototype)
    Object.assign(r,{arena:a,units:[],updateDifficulty(){throw new Error('sent')}})
    try{return r.deploy(kind,p.clone())}catch(e){return e.message}
  }
  assert.equal(sent('police'),'sent')
  boom()
  for(const kind of ['police','truck','fire'])assert.equal(sent(kind),null,kind)
  assert.equal(sent('helicopter'),'sent')
  run(9)
  assert.equal(reactor.state,'after')
  assert.equal(sent('police'),null)
  assert.ok(reactor.closed(p)&&!reactor.closed(vec(p.x-300,0,p.z)))
})

test('airliners in the wave are hit when it reaches them, and only in its reach',async t=>{
  const {a,reactor,run,boom}=await blast(t,vec(330,40,-330)),hits=new Map(),{p}=reactor
  const plane=(name,d)=>({name,p:vec(p.x+d,190,p.z)}),planes=[plane('near',250),plane('half',560),plane('far',1400)]
  a.airtraffic={planes,full:()=>100,divert(){},damage:{harm(o,amount){hits.set(o.name,[amount,reactor.front])}}}
  boom()
  run(1)
  assert.deepEqual([...hits.keys()],[])
  run(6)
  assert.deepEqual([...hits.keys()],['near','half'])
  assert.ok(hits.get('near')[0]>100&&hits.get('half')[0]<60)
  assert.ok(hits.get('near')[1]>=250&&hits.get('half')[1]>=560)
})

for(const foreign of [true,false])test(foreign?'nobody pays for a dome that a disaster has broken':
  'a dome that the player has broken pays, whoever hit it before',async t=>{
  const {a,reactor,run}=await blast(t,vec(330,40,-330)),s=reactor.cooling.domes[1].o,before=a.score.total
  const hit=(unpaid,m,amount)=>blame(a,unpaid,()=>a.structures.strike(m,amount,m.p.clone(),vec(1,0,0)))
  // What counts is who broke it in the end.
  hit(!foreign,s.members[1],1)
  hit(foreign,s.members[0],1e6)
  run(1)
  assert.equal(reactor.state,'critical')
  assert.ok(reactor.unpaid===foreign)
  reactor.left=.01
  run(1/60)
  assert.equal(reactor.state,'blast')
  const won=a.score.total-before
  assert.ok(foreign?won===0:won>=25000,'points '+won)
})

test('the ground is black around the pit, streaked farther out and clean beyond',async t=>{
  const {a,reactor,run,boom}=await blast(t,vec(330,40,-330)),{p}=reactor,history=new SurfaceHistory()
  a.fx={history,time:0}
  boom()
  run(7)
  // Soot from 0 to 1 on a ring around the core, where there is land, and coal above that.
  const ring=r=>{
    const list=[]
    for(let i=0;i<48;i++){
      const x=p.x+Math.sin(i*Math.PI/24)*r,z=p.z+Math.cos(i*Math.PI/24)*r,k=history.indexAt(x,z)
      if(onLand(x,z,2))list.push(k<0?0:history.data[k]/213)
    }
    return list
  }
  const coal=Math.min(...ring(40),...ring(90))
  assert.ok(coal>1.15,'coal near the pit '+coal)
  const rim=ring(330)
  assert.ok(Math.max(...rim)>.6&&Math.min(...rim)<.2,'streaks '+Math.min(...rim)+' '+Math.max(...rim))
  assert.equal(Math.max(0,...ring(460)),0)
})

test('burnt ground goes on across the line between two squares of the map of marks',()=>{
  const history=new SurfaceHistory(),soot=(x,z)=>{const k=history.indexAt(x,z);return k<0?-1:history.data[k]}
  history.char(-16,-16,300,16,x=>x<280?1:.5)
  for(const x of [-15,0,238,239.5,240.5,242,279])assert.equal(soot(x,0),213,'at '+x)
  assert.equal(soot(290,0),107)
  assert.equal(soot(310,0),0)
  assert.equal(soot(0,20),0)
  // A weaker fire does not wash it off, and squares that it does not touch stay free.
  history.char(0,0,8,8,()=>.2)
  assert.equal(soot(4,4),213)
  history.char(100,0,108,8,()=>1.3)
  assert.equal(soot(104,4),255)
  assert.equal(history.banks.length,2)
})

test('in the sandbox the stars go to the top, and a counter crackles in the zone, faster close to the pit',async t=>{
  const {a,reactor,player,heard,run,boom}=await blast(t,vec(330,40,-330)),{p}=reactor
  a.score.mode='sandbox'
  boom()
  assert.equal(a.response.level,6)
  run(9)
  assert.equal(reactor.state,'after')
  assert.ok(!heard.includes('reactorDose'),'outside of it there is nothing to hear')
  player.eye.set(p.x-90,40,p.z)
  run(2)
  const told=heard.filter(kind=>kind==='reactorDose').length
  assert.ok(told>=7&&told<=9,told+' in two seconds')
  const clicks=size=>{let n=0;for(let i=0;i<400;i++)recipes.reactorDose.play({size,sweep(){n++}});return n/400}
  assert.ok(clicks(1)>5&&clicks(.15)>.4&&clicks(.15)<1.3,clicks(1)+' '+clicks(.15))
})

test('the water that was pushed away runs into the bay, lifts the boats and breaks on the quays',()=>{
  const p=vec(584,8,-433),splashes=[],boat=(x,z)=>({p:vec(x,0,z),afloat:true,push:vec(),spin:vec()}),near=boat(430,-433),far=boat(584,900)
  let time=0
  const arena={boats:[near,far],fx:{foam:[]},emit(kind,at,size){splashes.push({kind,at,size,time})}}
  const surge=new Surge(arena,p)
  while(!surge.survey());
  surge.begin()
  assert.equal(arena.fx.foam.length,1)
  assert.ok(arena.fx.foam[0].size>200)
  let most=0,steps=0
  while(steps++<2000){
    const before=splashes.length,goes=surge.step(1/60)
    time+=1/60
    most=Math.max(most,splashes.length-before)
    if(!goes)break
  }
  assert.ok(time>10&&time<30,'it has run out after '+time.toFixed(1)+' s')
  assert.ok(splashes.length>12&&most<=2,splashes.length+' splashes, '+most+' in one step')
  for(const s of splashes){
    const d=Math.hypot(s.at.x-p.x,s.at.z-p.z)
    assert.ok(s.kind==='splash'&&!onLand(s.at.x,s.at.z)&&s.time>=arrives(d)-.1)
  }
  assert.ok(splashes.at(-1).time>splashes[0].time+1)
  assert.ok(near.push.x< -1&&Math.abs(near.spin.z)>.2,'pushed away from the core')
  assert.equal(far.push.length(),0)
})

test('large pieces that came down next to the pit are gone once the dust settles',()=>{
  const p=vec(584,8,-433),piece=(x,size)=>({p:vec(x,1,-433),s:vec(size,1,1)})
  const beam=piece(520,22),chip=piece(530,1),far=piece(440,22),mine=piece(650,22)
  const arena={viewer:vec(690,2,-433),rubble:new Set([beam,chip,far,mine]),remove(o){this.rubble.delete(o)}}
  bare(arena,p)
  assert.ok(!arena.rubble.has(beam))
  assert.ok([chip,far,mine].every(o=>arena.rubble.has(o)),'small ones, those farther out and those beside the player stay')
})
