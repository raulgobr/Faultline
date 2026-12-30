// Reproduce the heavy-fragment comparison without a browser. The report
// keeps its original results so regressions cannot replace their baseline.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Crowd} from '../src/game/crowd.js'
import {Response} from '../src/game/response.js'
import {Effects} from '../src/game/effects.js'
import {seeded} from '../src/game/common.js'

const {stats:[original,previous,last,baseline],contact:documented}=JSON.parse(readFileSync(new URL('../audit/study.json',import.meta.url),'utf8'))
await Physics.ready()
const random=Math.random
Math.random=seeded(10987)
const player=new Player()
player.eye.set(3,66,96)
player.pitch=-.35
player.yaw=-.335
player.orient()
const fx=new Effects()
const arena=new Arena('free',(kind,pos,size,dir,obj)=>{
  fx.emit(kind,pos,size,player.eye,dir,obj)
  arena.crowd?.event(kind,pos,size,dir,obj)
  arena.response?.event(kind,pos,size)
})
const measured={rise:0,up:0,width:0,longest:0,crashes:0,pieces:0}
const contact={impacts:0,chips:0,breaks:0,slabs:0,loose:0,bays:0,buildings:0,floors:0,bestChain:0,piles:0}
const struck=new Set(),receivers=new Set()
const starts=new WeakMap()
// Capture the release point before the first physics step. A fragment
// may be created and removed between two samples of the live set.
const add=arena.addRubble
arena.addRubble=function(obj,...rest){
  if(obj.kind==='section'){
    starts.set(obj,obj.p.y)
    measured.pieces++
    measured.width=Math.max(measured.width,obj.s.x,obj.s.z)
  }
  return add.call(this,obj,...rest)
}
const crash=arena.crash
arena.crash=function(...args){
  measured.crashes++
  return crash.apply(this,args)
}
// Record only contacts accepted by the very same damage path as the
// game. Exclude returning fragments, main spans and decorative dust.
const resolve=arena.resolve
arena.resolve=function(a,b,hit){
  const piece=a.kind==='tower'?b:b.kind==='tower'?a:null
  const neighbor=piece===a?b:a
  const before=piece?.lastStrike
  resolve.call(this,a,b,hit)
  if(!piece?.originTower||piece.originTower===neighbor||before===piece.lastStrike)return
  const {tile}=piece.lastStrike
  if(!tile.impactWear)return
  struck.add(tile)
  receivers.add(neighbor)
  contact.impacts++
  if(tile.alive)contact.chips++
  else{
    contact.breaks++
    if(piece.kind==='section')contact.slabs++
    else contact.loose++
  }
}
try{
  arena.fx=fx
  arena.detail=2
  arena.weather='sunset'
  arena.crowd=new Crowd(arena)
  arena.response=new Response(arena,player)
  for(let n=1;n<=890;n++){
    arena.step(stepSize,{origin:player.eye,dir:player.dir,weapon:0,fire:n<=36})
    arena.crowd.step(stepSize,player.eye,player)
    fx.step(stepSize,arena)
    arena.score.tick(stepSize)
    for(const obj of arena.rubble){
      if(obj.kind!=='section'||!obj.body)continue
      measured.rise=Math.max(measured.rise,obj.p.y-starts.get(obj))
      measured.up=Math.max(measured.up,obj.body.linvel().y)
      measured.longest=Math.max(measured.longest,arena.time-obj.spawned)
    }
  }
  contact.bays=struck.size
  contact.buildings=receivers.size
  contact.floors=arena.score.counts.floors
  contact.bestChain=arena.score.bestChain
  contact.piles=arena.ruins.length
}finally{
  Math.random=random
  arena.dispose()
}
const round=x=>Math.round(x*100)/100
console.log('Two Impulse shots, 890 steps. Distance in m, speed in m/s, time in s.')
console.table(Object.entries(measured).map(([metric,x])=>({
  metric,'0.3':original[metric],'0.4':previous[metric],'0.5':last[metric],'0.7.3':baseline?.[metric],replay:round(x)
})))
console.log('Impacts on other buildings')
console.log(JSON.stringify(contact))
if(process.argv.includes('--measure')){
  console.log(JSON.stringify(Object.fromEntries(Object.entries(measured).map(([k,x])=>[k,round(x)]))))
}else{
  assert.deepEqual(contact,documented)
  assert.ok(contact.slabs>0&&contact.loose>0&&contact.bestChain>1)
  assert.equal(contact.impacts,contact.chips+contact.breaks)
  for(const [metric,x] of Object.entries(measured)){
    assert.equal(round(x),baseline[metric],metric+' differs from the recorded 0.7.3 replay')
  }
}
