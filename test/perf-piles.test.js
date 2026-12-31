import {test} from 'node:test'
import assert from 'node:assert/strict'
import {SceneBatches} from '../src/game/render-scene.js'
import {HANDFUL,RuinBuilder,ruinParts} from '../src/game/ruin-model.js'
import {STRIDE} from '../src/game/batches.js'
import {ID,rot,vec} from '../src/game/common.js'

const TREAD=.31
let revision=0
// A heap as ruins.js piles it up: every tread lies within the one below it.
function raise(ruin){
  const {steps,s,p,latest}=ruin,w=s.x-steps.length*.87
  steps.push({p:vec(p.x,p.y+s.y+TREAD*.5,p.z),s:vec(w,TREAD,w),q:ID,finish:latest})
  s.y+=TREAD
  ruin.revision=++revision
}
function pile(x,z,w,treads){
  const latest={volume:400,residential:false,color:0x546d84}
  const ruin={p:vec(x,0,z),s:vec(w,0,w),seed:4711+x,steps:[],materials:[latest],latest,volume:400,heap:true}
  for(let i=0;i<treads;i++)raise(ruin)
  return ruin
}
const plain=parts=>parts.map(({p,s,q,color,mat,shape})=>[...p,...s,q.x,q.y,q.z,q.w,color,mat,shape].join(' '))

// The scene of a city with nothing but piles. `frame` draws the next picture
// and returns how many handfuls of fragments were laid for it.
function scene(t,ruins){
  const arena={city:{towers:[],fixed:[]},objects:[],active:new Set(),falling:[],revision:0,time:0,ruins,ruinRevision:0}
  const drawn=new SceneBatches(),{step}=RuinBuilder.prototype,camera={position:vec(0,2,0),quaternion:rot(),fov:72,aspect:16/9}
  let laid=0,within=false
  RuinBuilder.prototype.step=function(){
    if(within)return step.call(this)
    within=true
    laid++
    try{return step.call(this)}finally{within=false}
  }
  t.after(()=>{RuinBuilder.prototype.step=step})
  drawn.setup(arena)
  const frame=(later=1/60,cast=false)=>{
    laid=0
    arena.time+=later
    arena.ruinRevision=revision
    drawn.update(arena,camera,'high',cast,{})
    return laid
  }
  const shown=ruin=>drawn.ruins.find(e=>e.ruin===ruin),fresh=ruin=>shown(ruin).version===ruin.revision&&shown(ruin).lod===shown(ruin).wanted
  return {arena,drawn,frame,shown,fresh}
}
const instances=batch=>{
  let n=0
  for(const {array,count} of batch.shapes.values())for(let i=0;i<count;i++)if(array[i*STRIDE+4])n++
  return n
}

test('A pile has the same model whether it is built at once or in handfuls, even if it grows meanwhile',()=>{
  const heap=pile(0,0,30,12),whole=plain(ruinParts({...heap},0)),work=new RuinBuilder(heap,0)
  let handfuls=1,most=0
  for(let before=0;!work.step();handfuls++){
    const {parts}=work.stages?work:work.under
    if(parts.length>before)most=Math.max(most,parts.length-before)
    before=parts.length
    if(handfuls%3===0)raise(heap)
  }
  assert.deepEqual(plain(work.parts),whole)
  assert.ok(whole.length>1500&&handfuls>whole.length/HANDFUL*.8,`${handfuls} handfuls for ${whole.length} fragments`)
  assert.ok(most<=HANDFUL+40,`${most} fragments in one go`)
  assert.notDeepEqual(plain(ruinParts(heap,0)),whole,'the grown pile looks different')
})

test('Far away only a few handfuls are laid per picture, and a pile is drawn as it was until it is its turn',t=>{
  const heaps=[-60,-20,20,60].map(x=>pile(x,-70,30,9)),{frame,shown,fresh}=scene(t,heaps)
  frame()
  assert.ok(heaps.every(fresh),'the first picture is complete')
  const before=heaps.map(r=>shown(r).parts)
  heaps.forEach(raise)
  let most=0,frames=0
  while(!heaps.every(fresh)){
    most=Math.max(most,frame())
    frames++
    if(frames===1)assert.ok(heaps.every((r,i)=>shown(r).parts===before[i]))
    assert.ok(frames<40)
  }
  assert.ok(most>4&&most<=9,`${most} handfuls in one picture`)
  assert.ok(heaps.every(r=>shown(r).parts===ruinParts(r,shown(r).lod)))
  assert.equal(frame(),0,'nothing is built again')
})

test('A new pile is in the picture at once, in a simple shape until it is its turn',t=>{
  const heaps=[pile(0,-80,30,9)],{arena,drawn,frame,shown,fresh}=scene(t,heaps)
  frame()
  const before=instances(drawn.world),late=[pile(-50,-80,30,1),pile(50,-80,30,1)]
  arena.ruins.push(...late)
  frame()
  assert.deepEqual(late.map(r=>shown(r).lod),[2,2])
  assert.ok(instances(drawn.world)>=before+2*8)
  for(let i=0;i<14;i++)frame()
  assert.ok(late.every(fresh)&&late.every(r=>shown(r).lod<2))
})

test('Close to the player the largest heap comes first and is at most two pictures late',t=>{
  const far=pile(0,-75,38,20),close=pile(0,40,38,20),{frame,shown,fresh}=scene(t,[far,close])
  frame()
  raise(far)
  frame()
  assert.ok(shown(far).job&&!fresh(far),'the far one has been begun')
  raise(close)
  frame()
  frame()
  assert.ok(fresh(close)&&!fresh(far))
  for(let i=0;i<12;i++)frame()
  assert.ok(fresh(far))
})

test('The largest change comes first, but nobody waits for ever',t=>{
  const large=pile(-30,-70,32,6),small=pile(30,-70,32,6),{frame,shown,fresh}=scene(t,[small,large])
  frame()
  raise(small)
  for(let i=0;i<5;i++)raise(large)
  while(!fresh(large)&&!fresh(small))frame()
  assert.ok(fresh(large)&&!fresh(small))
  let waited=0
  for(raise(small);!fresh(small);waited++){
    for(let i=0;i<4;i++)if(waited%4===0)raise(large)
    frame()
    assert.ok(waited<60)
  }
  assert.ok(shown(small).since===0)
})

test('After a pause without pictures every pile is up to date in the first one',t=>{
  const heaps=[-60,-20,20,60].map(x=>pile(x,-70,30,9)),{frame,fresh}=scene(t,heaps)
  frame()
  heaps.forEach(raise)
  frame(1)
  assert.ok(heaps.every(fresh))
})

test('The shadow shows the model that is in the picture, and a cleared pile leaves both',t=>{
  const heap=pile(0,-60,30,9),other=pile(60,-60,20,4),{arena,drawn,frame,shown}=scene(t,[heap,other])
  frame(1/60,true)
  raise(heap)
  frame(1/60,true)
  assert.ok(shown(heap).job,'its next model has been begun')
  assert.equal(instances(drawn.shadowObjects),instances(drawn.world))
  for(let i=0;i<9;i++)frame(1/60,true)
  assert.equal(instances(drawn.shadowObjects),shown(heap).parts.length+shown(other).parts.length)
  raise(heap)
  frame(1/60,true)
  arena.ruins.shift()
  revision++
  for(let i=0;i<9;i++)frame(1/60,true)
  assert.deepEqual([instances(drawn.world),instances(drawn.shadowObjects)],[1,1].map(()=>shown(other).parts.length))
})
