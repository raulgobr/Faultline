import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Batch,Instances,bodyModel,STRIDE} from '../src/game/batches.js'
import {ResidentBatch} from '../src/game/resident-batch.js'
import {GeometryPass} from '../src/render/geometry-pass.js'
import {indexed} from '../src/render/indexed.js'
import {geometry} from '../src/game/geometry.js'
import {vec,rot,seeded} from '../src/game/common.js'

const part=(x,shape='box',size=1)=>({shape,p:vec(x,1,-x),s:vec(size,size,size),q:rot(.3,x*.1,.2),color:0x336699,mat:4,param:x})
// The real upload code, on a graphics card that is only an array.
function card(){
  let bound=null
  const calls=[],stored=new Map()
  const gl={ARRAY_BUFFER:1,DYNAMIC_DRAW:2,STREAM_DRAW:3,
    bindBuffer:(_,buffer)=>{bound=buffer},
    bufferData(_,data,usage,from=0,length=data.length-from){
      calls.push(['all',usage])
      bound.data=new Float32Array(typeof data==='number'?data/4:length).fill(typeof data==='number'?NaN:0)
      if(typeof data!=='number')bound.data.set(data.subarray(from,from+length))
    },
    bufferSubData(_,offset,data,from,length){
      calls.push(['range',offset/64,length/STRIDE])
      bound.data.set(data.subarray(from,length?from+length:undefined),offset/4)
    }}
  return {
    calls,
    send(list){
      if(!stored.has(list))stored.set(list,{buffer:{},size:0})
      const d=stored.get(list)
      calls.length=0
      if(list.dirty||!d.size)GeometryPass.prototype.upload.call({ctx:{gl}},list,d)
      return calls
    },
    holds(list){
      const {data}=stored.get(list).buffer
      for(let i=0;i<list.count*STRIDE;i++)if(data[i]!==list.array[i])return false
      return true
    }
  }
}

test('a packed body placed at a pose equals its parts written one by one',()=>{
  const parts=[part(1),part(-2,'drum',.4),part(3)],p=vec(12,3,-40),q=rot(.4,1.1,-.7)
  const packed=new Batch(),direct=new Batch()
  packed.place(bodyModel(parts),p,q)
  direct.parts(parts,p,q)
  for(const [shape,a] of direct.shapes){
    const b=packed.shapes.get(shape)
    assert.equal(b.count,a.count)
    for(let i=0;i<a.count*STRIDE;i++)assert.ok(Math.abs(a.array[i]-b.array[i])<1e-5,shape+' float '+i)
  }
})

test('a list reports the changed range and keeps its resident front on reset',()=>{
  const list=new Instances(2)
  for(let i=0;i<5;i++)list.push(vec(i),vec(1),rot(),0,0,0,1)
  assert.ok(list.dirty&&list.dirtyFrom===-1,'a new list is sent whole')
  list.fixed=3
  list.dirty=false
  list.reset()
  assert.ok(list.count===3&&list.dirtyFrom===3)
  list.push(vec(9),vec(1),rot(),0,0,0,1)
  assert.ok(list.dirtyFrom===3&&list.dirtyTo>=4,'the tail is sent, the front is not')
  list.mark(1,2)
  assert.ok(list.dirtyFrom===1&&list.dirtyTo>=4)
  assert.equal(list.array[STRIDE*2],2)
})

test('owners replace, leave and move without disturbing each other or the copy on the card',()=>{
  const rng=seeded(4711),batch=new ResidentBatch(),expected=new Map(),gpu=card(),owners=Array.from({length:14},(_,id)=>({id}))
  for(let step=0;step<400;step++){
    const owner=owners[Math.floor(rng()*owners.length)],draft=new Batch(1)
    const n=rng()<.2?0:Math.floor(rng()*18)
    const parts=Array.from({length:n},(_,i)=>part(owner.id*1000+step+i*.01,rng()<.7?'box':'drum'))
    draft.parts(parts)
    batch.put(owner,n?draft:null)
    expected.set(owner,parts)
    if(step%90===89)batch.arrange((a,b)=>a.id-b.id)
    for(const list of batch.lists){
      gpu.send(list)
      assert.ok(gpu.holds(list),'the card differs after step '+step)
    }
    let count=0
    for(const [shape,list] of batch.shapes)for(let i=0;i<list.count;i++)if(list.array[i*STRIDE+4]){
      count++
      const x=list.array[i*STRIDE],home=expected.get(owners[Math.floor(x/1000)])
      assert.ok(home.some(a=>a.shape===shape&&Math.fround(a.p.x)===x),'stray instance after step '+step)
    }
    assert.equal(count,[...expected.values()].reduce((sum,list)=>sum+list.length,0))
  }
})

test('replacing one owner sends only its own range',()=>{
  const batch=new ResidentBatch(),owners=[{},{},{}],model=x=>{const b=new Batch();b.parts([part(x),part(x+1)]);return b}
  owners.forEach((owner,i)=>batch.put(owner,model(i*10)))
  const list=batch.shapes.get('box'),gpu=card()
  gpu.send(list)
  batch.put(owners[1],model(50))
  assert.ok(list.dirtyFrom>0&&list.dirtyTo<list.count)
  assert.equal(list.array[0],0)
  assert.equal(list.array[list.dirtyFrom*STRIDE],50)
})

test('empty slots stay few, also after owners shrink, so the card does no work for nothing',()=>{
  const batch=new ResidentBatch(),owners=Array.from({length:40},(_,id)=>({id})),order=(a,b)=>a.id-b.id
  const fill=(owner,n,shape='box')=>{const b=new Batch();b.parts(Array.from({length:n},(_,i)=>part(owner.id+i*.001,shape)));batch.put(owner,b)}
  const empty=()=>{let n=0;for(const {array,count} of batch.shapes.values())for(let i=0;i<count;i++)if(!array[i*STRIDE+4])n++;return n}
  for(const owner of owners)fill(owner,2,'oakCrown0')
  assert.equal(empty(),0,'a short run has no spare slot')
  for(const owner of owners)fill(owner,400)
  // Most of the city moves out of the near band.
  for(const owner of owners)fill(owner,owner.id<4?400:30)
  assert.ok(empty()>10000)
  batch.arrange(order)
  const {count}=batch.shapes.get('box')
  assert.ok(empty()<count/8&&count<3200,empty()+' of '+count)
  const {array}=batch.shapes.get('box')
  batch.arrange(order)
  assert.ok(batch.shapes.get('box').array===array,'a tidy list is left alone')
})

test('every shape keeps its exact triangles when corners are shared',()=>{
  let before=0,after=0
  for(const [name,data] of Object.entries(geometry())){
    const {index,corners}=indexed(data)
    assert.equal(index.length,data.length/8)
    assert.ok(corners.length/8<65536,name+' fits sixteen bits')
    let same=true
    for(let i=0;same&&i<index.length;i++)for(let k=0;k<8;k++)same&&=corners[index[i]*8+k]===data[i*8+k]
    assert.ok(same,name)
    before+=index.length
    after+=corners.length/8
  }
  assert.ok(after<before*.75,after+' of '+before)
  // Both zeros are the same place.
  assert.equal(indexed(new Float32Array(16).fill(-0,8)).corners.length,8)
})
