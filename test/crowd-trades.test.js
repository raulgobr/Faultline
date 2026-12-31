import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Crowd} from '../src/game/crowd.js'
import {Effects} from '../src/game/effects.js'
import {Score} from '../src/game/score.js'
import {looks} from '../src/game/looks.js'
import {KIT,outfit} from '../src/game/crowd-outfit.js'
import {manner} from '../src/game/crowd-manner.js'
import {wardrobe} from '../src/game/wardrobe.js'
import {AREAS} from '../src/game/world.js'
import {PITCH,seeded,vec} from '../src/game/common.js'
import {Library} from '../src/render/people-model.js'
import {GATHERING,shoreCity} from './helpers/shore-city.js'

const dt=1/60
function town(ids,extra){
  const fx=new Effects(),city=shoreCity(ids,extra)
  const arena={fx,city,score:new Score(),projectiles:[],wells:[],cars:[],physics:{ray:()=>null},response:{units:[],shots:[]},emit(){}}
  const crowd=new Crowd(arena)
  arena.crowd=crowd
  return {arena,crowd}
}
const middle=id=>{
  const {left,right,top,bottom}=AREAS.find(a=>a.id===id)
  return vec((left+right)*.5*PITCH,1.7,(top+bottom)*.5*PITCH)
}
const locals=(crowd,id)=>{
  const {left,right,top,bottom}=AREAS.find(a=>a.id===id)
  return crowd.people.filter(({p})=>p.x>left*PITCH-60&&p.x<right*PITCH+60&&p.z>top*PITCH&&p.z<bottom*PITCH)
}

test('a trade never touches the random stream, and people without one keep every number',()=>{
  const plain=seeded(7),dressed=seeded(7)
  for(let i=0;i<200;i++){
    const a=wardrobe('civilian',plain),b=wardrobe('civilian',dressed,['worker','traveller','visitor','soldier'][i%4])
    assert.ok(a.skin===b.skin&&a.size===b.size&&a.width===b.width&&a.trade===null)
  }
  assert.equal(plain(),dressed())
})

test('each district has the people who belong there',()=>{
  const seen={}
  for(const id of ['docks','refinery','power','airport','pier','fort','hills']){
    const {crowd}=town([id])
    crowd.step(dt,middle(id))
    const folk=locals(crowd,id),looksOf=folk.map(a=>outfit(a.style,a.role))
    assert.ok(folk.length>=35,id+' '+folk.length)
    const share=test=>looksOf.filter(test).length/folk.length
    seen[id]={helmets:share(l=>l.hat==='helmet'&&l.vest>0),bags:folk.filter(a=>a.style.bag).length/folk.length,
      light:folk.filter(a=>a.style.short).length/folk.length,fatigues:share(l=>l.camo&&!l.tool&&!l.vest)}
    assert.ok(folk.every(a=>a.role==='civilian'&&!crowd.armed.has(a)&&manner(a.style).age>=21),'adults, and nobody a target')
  }
  for(const id of ['docks','refinery','power'])assert.ok(seen[id].helmets>.6,id+' '+seen[id].helmets)
  assert.ok(seen.airport.bags>.7&&seen.hills.bags<.5)
  assert.ok(seen.pier.light>.45&&seen.pier.helmets<.1)
  assert.ok(seen.fort.fatigues>.35)
  assert.ok(seen.hills.helmets<.15)
})

test('what the clothes ask for reaches the shader, and no worker gets the body of somebody in a dress',()=>{
  const rng=seeded(3),worker=wardrobe('civilian',rng,'worker'),soldier=[1,2,3,4,5,6].map(()=>wardrobe('civilian',rng,'soldier'))
  assert.ok(outfit(worker,'civilian').kit&KIT.WAISTCOAT)
  assert.ok(soldier.some(s=>outfit(s,'civilian').kit&KIT.CAMO))
  assert.equal(outfit(wardrobe('civilian',rng),'civilian').kit&(KIT.CAMO|KIT.BELT),0)
  const root=new URL('../src/assets/',import.meta.url)
  const people=new Library(JSON.parse(readFileSync(new URL('people.json',root))),readFileSync(new URL('people.bin',root)))
  const wears=new Set()
  for(let i=0;i<300;i++){
    const style=wardrobe('civilian',rng,'worker')
    wears.add(people.models[people.choose(outfit(style,'civilian'),'civilian',style)].clothes)
  }
  assert.ok(!wears.has('dress')&&!wears.has('coat')&&!wears.has('suit')&&wears.size>1,[...wears].join())
})

test('two who are out together take the same way for minutes, and part when one of them runs',()=>{
  const {crowd}=town(['pier','oldtown'],{places:[GATHERING]}),eye=middle('pier')
  crowd.step(dt,eye)
  const pairs=locals(crowd,'pier').filter(a=>a.mate&&a.id<a.mate.id)
  assert.ok(pairs.length>8,pairs.length+' pairs')
  for(let i=0;i<60*45;i++)crowd.step(dt,eye)
  const close=pairs.filter(a=>a.mate&&a.p.distanceTo(a.mate.p)<9)
  assert.ok(close.length>pairs.length*.6,close.length+' of '+pairs.length)
  const [a]=close,b=a.mate
  crowd.alarm(b,vec(b.p.x+3,0,b.p.z))
  for(let i=0;i<60*25&&a.mate;i++)crowd.step(dt,eye)
  assert.ok(!a.mate||a.panic>0||b.panic<=0)
})

test('at night fewer people are out, on the shores and on the island, and nobody vanishes before the eyes of the player',t=>{
  looks.push({...looks[0],id:'dark',night:1})
  t.after(()=>looks.pop())
  const {arena,crowd}=town(['oldtown']),eye=vec(0,1.7,24)
  arena.response.player={eye,dir:vec(0,0,-1)}
  crowd.step(dt,eye)
  const day=crowd.people.length,score=JSON.stringify(arena.score)
  arena.look='dark'
  const watched=()=>crowd.people.filter(a=>a.p.distanceTo(eye)<158&&(a.p.z-eye.z)/a.p.distanceTo(eye)<-.4)
  for(let i=0;i<60*20;i++){
    const before=watched()
    crowd.step(dt,eye)
    if(i%5===0)assert.ok(before.every(a=>crowd.people.includes(a)),'gone in full view')
  }
  assert.ok(crowd.people.length<day*.62,crowd.people.length+' of '+day)
  arena.look='day'
  for(let i=0;i<60*20;i++){
    const known=new Set(crowd.people)
    crowd.step(dt,eye)
    if(i%5===0)assert.ok(watched().every(a=>known.has(a)),'out of nowhere')
  }
  assert.ok(crowd.people.length>day*.85)
  assert.equal(JSON.stringify(arena.score),score)
  // Whoever jumps to another district at night finds it quiet at once.
  arena.look='dark'
  const {arena:other,crowd:second}=town(['oldtown'])
  other.look='dark'
  second.step(dt,vec(640,1.7,0))
  second.step(dt,vec(640,1.7,0))
  const all=second.districts[0].folk.people
  assert.ok(second.people.length<all*.75,second.people.length+' of '+all)
})
