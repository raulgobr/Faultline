import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,seeded,ID,TAU} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {CrowdRig} from '../src/game/crowd-model.js'
import {captureWalk,displayWalk,strideLength} from '../src/game/crowd-motion.js'
import {outfit} from '../src/game/crowd-outfit.js'
import {wardrobe} from '../src/game/wardrobe.js'
import {crowdShapes} from '../src/game/crowd-mesh.js'
import {Score} from '../src/game/score.js'

const view={eye:vec(0,1.67,24),q:ID,quality:'high',aspect:16/9}
function fixture(){
  const arena={city:{towers:[],props:[]},cars:[],ruins:[],score:new Score()}
  const crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  return {crowd,a:crowd.add(vec(0,.02,20))}
}
const walker=speed=>({id:1,role:'civilian',p:vec(0,.02,60),face:vec(0,0,1),speed,phase:.3,pending:0,
  panic:speed>2?4:0,recover:0,style:Object.assign(wardrobe('civilian',seeded(5)),{size:1})})

// Follow the edge of the sole that carries the weight, two poses per tick.
function gait(speed){
  const a=walker(speed),rig=new CrowdRig(),contact=[null,null],edge=vec()
  let slip=0,lowest=9,airborne=0,poses=0
  for(let i=0;i<240;i++){
    captureWalk(a,1/60)
    a.p.z+=speed/60
    a.phase+=TAU*speed/60/strideLength(speed)
    for(const alpha of [0,.5]){
      const {feet}=displayWalk(a,{alpha},1/60,0,null)
      rig.begin()
      rig.draw(a,0,displayWalk(a,{alpha},1/60,0,null))
      let down=0
      rig.parts.filter(p=>p.shape==='boot').forEach((boot,k)=>{
        const toe=feet[k].pitch>0
        edge.set(0,-.06,toe?.071:-.109).applyQuaternion(boot.q).add(boot.p)
        lowest=Math.min(lowest,edge.y)
        const last=contact[k],planted=feet[k].planted>=0
        if(planted){
          down++
          if(last?.toe===toe&&last.cycle===feet[k].cycle)slip=Math.max(slip,Math.hypot(edge.x-last.x,edge.z-last.z))
        }
        contact[k]=planted?{x:edge.x,z:edge.z,toe,cycle:feet[k].cycle}:null
      })
      poses++
      if(!down)airborne++
    }
  }
  return {slip,lowest,airborne:airborne/poses}
}
test('a foot that carries weight stays where it is, and only a run leaves the ground',()=>{
  for(const speed of [.6,1.4,2,3,4.7]){
    const {slip,lowest,airborne}=gait(speed)
    assert.ok(slip<.004,`sole slides ${(slip*1000).toFixed(1)} mm between two poses at ${speed} m/s`)
    assert.ok(lowest>.018,`sole is ${((.02-lowest)*1000).toFixed(1)} mm below the road at ${speed} m/s`)
    if(speed<2)assert.ok(airborne===0)
    if(speed>4)assert.ok(airborne>.25&&airborne<.6,`${airborne} of the run is spent in the air`)
  }
})

test('a person who stands at a detail limit keeps one model',()=>{
  const {crowd,a}=fixture()
  const at=distance=>{
    crowd.build({...view,eye:vec(0,1.67,a.p.z+distance)})
    return a.figure.lod
  }
  assert.ok(at(8)===0)
  let changes=0,last=0
  for(let i=0;i<60;i++){
    const lod=at(12+(i%2?.4:-.4))
    if(lod!==last)changes++
    last=lod
  }
  assert.ok(changes===0,`${changes} changes while standing at the limit`)
  assert.ok(at(14)===1&&at(12.4)===1&&at(11)===0)
  assert.ok(at(46)===2&&at(41)===2&&at(38)===1)
})

test('hands ease over the head near falling debris and come down again',()=>{
  const {crowd,a}=fixture()
  const hands=()=>{
    crowd.time+=1/60
    const parts=crowd.build(view),head=parts.find(p=>p.shape==='face').p.y
    return parts.filter(p=>/^hand/.test(p.shape)).map(p=>p.p.y-head)
  }
  assert.ok(hands().every(y=>y<-.4))
  a.speed=0
  a.panic=5
  a.threat.set(3,9,18)
  let last=hands(),jump=0
  for(let i=0;i<90;i++){
    const now=hands()
    now.forEach((y,k)=>{jump=Math.max(jump,Math.abs(y-last[k]))})
    last=now
  }
  assert.ok(last.every(y=>y>.05),'both hands are above the middle of the head')
  assert.ok(jump<.16,`a hand jumps ${jump.toFixed(2)} m in one frame`)
  a.panic=0
  for(let i=0;i<120;i++)last=hands()
  assert.ok(last.every(y=>y<-.4))
})

test('bystanders turn their heads towards a collapse for a few seconds',()=>{
  const {crowd,a}=fixture(),ahead=vec()
  a.face.set(0,0,1)
  // Someone who stands still also glances around, which is not measured here.
  a.speed=1.3
  const gaze=()=>{
    crowd.time+=1/60
    return ahead.set(0,0,1).applyQuaternion(crowd.build(view).find(p=>p.shape==='face').q)
  }
  gaze()
  crowd.spectacle={p:vec(40,30,40),until:crowd.time+2}
  for(let i=0;i<110;i++)gaze()
  assert.ok(gaze().x>.5&&ahead.y>.2,'the face points sideways and up')
  for(let i=0;i<240;i++)gaze()
  assert.ok(a.figure.look===0)
  assert.ok(Math.abs(gaze().x)<.2&&Math.abs(ahead.y)<.2,'the face returns to the walk')
})

test('drawing again reuses every part instead of making new ones',()=>{
  const {crowd}=fixture()
  for(let i=0;i<20;i++)crowd.add(vec(i%5-2,.02,20-i%4))
  const first=[...crowd.build(view)],size=crowd.rig.pool.length
  assert.ok(first.length>200)
  for(let i=0;i<5;i++){
    const again=crowd.build(view)
    assert.ok(again.length===first.length&&again.every((p,k)=>p===first[k]))
  }
  assert.ok(crowd.rig.pool.length===size)
})

test('the wardrobe gives a street of different silhouettes from known meshes',()=>{
  const rng=seeded(41),shapes=crowdShapes()
  const seen={torso:new Set(),hair:new Set(),drape:new Set(),hat:new Set()}
  let bags=0,shorts=0,vests=0
  for(let i=0;i<400;i++){
    const style=wardrobe('civilian',rng),look=outfit(style,'civilian')
    assert.ok(outfit(style,'civilian')===look,'an outfit is worked out once')
    assert.ok(shapes[look.torso]&&(!look.hair||shapes[look.hair]))
    for(const key in seen)seen[key].add(look[key]||'none')
    if(style.bag)bags++
    if(look.bareShins&&!look.drape)shorts++
    if(look.vest)vests++
  }
  assert.ok(seen.torso.size===4&&seen.hair.size>=6&&seen.drape.size===3&&seen.hat.size>=3)
  assert.ok(bags>20&&shorts>10&&vests>2)
})
