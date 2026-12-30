import {test} from 'node:test'
import assert from 'node:assert/strict'
import {GRIDS,gridShape,texelOf,cellOf} from '../src/render/dust-grid.js'
import {DustSolids} from '../src/render/dust-solids.js'
import {Dust,relaxation,MAX_STEPS} from '../src/render/dust.js'
import {RenderContext} from '../src/render/gl.js'
import {DustFeed} from '../src/game/dust-feed.js'
import {H,vec} from '../src/game/common.js'
import {fakeGL} from './helpers/webgl.js'
import {smallArena} from './helpers/scene.js'

const calm=()=>({falling:[],rubble:new Set(),ruins:[]})
const run=(feed,seconds,arena=calm())=>{for(let t=0;t<seconds;t+=1/60)feed.step(1/60,arena);return feed}
const amount=e=>.857*e.density*e.size[0]*e.size[1]*e.size[2]
const near=(a,b,share=.12)=>assert.ok(Math.abs(a-b)<=Math.abs(b)*share,a+' is not close to '+b)

test('Every cell of the dust grid has its own texel and finds its way back',()=>{
  for(const s of [gridShape(1),gridShape(2)]){
    const seen=new Set()
    for(const y of [0,1,s.columns-1,s.columns,s.ny-1])for(const x of [0,s.nx-1])for(const z of [0,7,s.nz-1]){
      const [px,py]=texelOf(s,x,y,z)
      assert.ok(px>=0&&py>=0&&px<s.width&&py<s.height)
      assert.deepEqual(cellOf(s,px,py),[x,y,z])
      seen.add(px+','+py)
    }
    assert.equal(seen.size,5*2*3)
    assert.equal(s.width*s.height,s.nx*s.ny*s.nz)
    assert.equal(s.packedWidth*s.packedHeight*4,s.nx*s.ny*s.nz)
    // Blocks for empty space and half-size flow need whole numbers.
    for(const n of [s.nx,s.ny,s.nz])assert.equal(n%4,0)
  }
  assert.equal(gridShape(0),null)
  assert.ok(GRIDS[1].nx*GRIDS[1].ny*GRIDS[1].nz<GRIDS[2].nx*GRIDS[2].ny*GRIDS[2].nz)
})
test('Pressure weights never amplify any wave of the pressure field',()=>{
  for(const count of [10,14,16,18,24]){
    const weights=relaxation(count)
    assert.equal(weights.length,count)
    // An error wave shrinks by (1-w*k) per iteration, k between 0 and 2.
    for(let k=.002;k<=2.0001;k+=.002){
      const left=weights.reduce((e,w)=>e*(1-w*k),1)
      assert.ok(Math.abs(left)<=1.0001,count+' iterations amplify wave '+k.toFixed(3)+' by '+left)
    }
    const slow=weights.reduce((e,w)=>e*(1-w*.02),1)
    assert.ok(Math.abs(slow)<.65,'long waves settle too: '+slow)
  }
})
test('Dust ages faster only once a collapse is over',()=>{
  const dust=Object.create(Dust.prototype),crush={p:vec(4,9,-2),size:[8,4,8],density:1}
  const wait=(seconds,every)=>{for(let i=0;i<seconds*30;i++)dust.track(i%every?[]:[crush],1/30)}
  wait(4,6)
  assert.equal(dust.calm(),0,'storeys still fall')
  wait(1,Infinity)
  assert.ok(dust.calm()<.5,'a short pause changes little')
  wait(3,Infinity)
  assert.equal(dust.calm(),1)
  wait(4,6)
  assert.equal(dust.calm(),0,'the next building starts over')
})

const tower=(floors,scar=null)=>{
  const dx=5,dz=5,tiles=[]
  for(let i=0;i<16;i++)tiles.push({alive:true,p:vec(20+(i%4-1.5)*dx,0,20+(Math.floor(i/4)-1.5)*dz)})
  const rows=Array.from({length:floors},()=>({scar:null,tiles:tiles.map(t=>({...t}))}))
  rows[floors-1].scar=scar
  return {x:20,z:20,w:20,d:20,dx,dz,base:0,rows}
}
test('Solid columns follow a tower as it loses bays and floors',()=>{
  const s=gridShape(1),solids=new DustSolids(s),corner=[-60,-60]
  const arena={revision:1,ruinRevision:0,ruins:[],city:{towers:[tower(10)]}}
  const at=(x,z)=>solids.heights[Math.floor((z-corner[1])/s.cell)*s.nx+Math.floor((x-corner[0])/s.cell)]
  assert.equal(solids.update(arena,corner),true)
  assert.equal(at(20,20),10*H)
  assert.equal(at(35,20),0)
  assert.equal(solids.update(arena,corner),false,'nothing changed, nothing to upload')
  // Two storeys of one corner bay go.
  const b=arena.city.towers[0]
  b.rows[9].scar=b.rows[8].scar={}
  b.rows[9].tiles[0].alive=b.rows[8].tiles[0].alive=false
  arena.revision++
  assert.equal(solids.update(arena,corner),true)
  assert.equal(at(12.6,12.6),8*H)
  assert.equal(at(27,27),10*H)
  // High rubble blocks the street where the tower stood.
  arena.city.towers=[]
  arena.ruins=[{p:vec(20,0,20),s:vec(18,5,18)}]
  arena.ruinRevision++
  solids.update(arena,corner)
  assert.equal(at(20,20),5)
  assert.equal(solids.update(arena,[-50,-60]),true,'moves with the grid')
})

test('Dust follows the volume that was crushed',()=>{
  const total=(volume,storeys=1)=>{
    const feed=new DustFeed()
    feed.event('crushFront',vec(0,30,0),14,null,{width:28,depth:28,storeys,volume,speed:12})
    run(feed,1)
    return feed.queue.reduce((sum,e)=>sum+amount(e),0)
  }
  const one=total(250)
  assert.ok(one>5000,'a crushed storey makes a visible cloud: '+one)
  near(total(500),one*2)
  near(total(250,2),one)
  const hit=(mass,speed)=>{
    const feed=new DustFeed()
    feed.event('chunkHit',vec(0,1,0),2,null,{mass,speed})
    return feed.queue.reduce((sum,e)=>sum+amount(e),0)
  }
  near(hit(80,16),hit(40,16)*2)
  assert.ok(hit(40,24)>hit(40,12)*1.5,'faster pieces crush more')
  assert.equal(hit(1,3),0,'a gentle landing raises nothing')
})
test('Rubble that lands on a heap raises dust once',()=>{
  const feed=new DustFeed(),arena=calm(),pile={p:vec(5,0,5),s:vec(12,3,12),volume:60}
  arena.ruins.push(pile)
  run(feed,3,arena)
  const first=feed.total
  assert.ok(first>1500)
  run(feed,3,arena)
  assert.equal(feed.total,first)
  pile.volume+=60
  run(feed,3,arena)
  near(feed.total,first*2,.05)
})
test('Falling floors shed dust and drag air with them',()=>{
  const feed=new DustFeed(),arena=calm()
  const section={p:vec(0,60,0),q:{x:0,y:0,z:0,w:1},s:vec(26,20,26),velocity:vec(0,-14,0),spin:0,hanging:false}
  arena.falling=[section]
  run(feed,.5,arena)
  assert.ok(feed.queue.length>=29)
  for(const e of feed.queue){
    assert.ok(e.density>0&&e.velocity[1]<0)
    assert.ok(Math.abs(e.p.y-50)<1e-6,'from the lower, broken edge')
  }
  section.hanging=true
  const before=feed.total
  run(feed,.5,arena)
  assert.equal(feed.total,before)
})
test('Every known event makes finite dust and unknown ones are ignored',()=>{
  const feed=new DustFeed(),p=vec(3,12,-4),dir=vec(1,0,0)
  const kinds={crushFront:null,facadeBurst:null,chunkHit:{mass:30,speed:20},collapse:null,impact:null,dust:null,
    shatter:{glazing:.2},creak:null,blast:null,excavate:null,shoot:null,horn:null,toString:null,slabLand:9}
  for(const [kind,obj] of Object.entries(kinds)){
    feed.event(kind,p,8,dir,obj)
    feed.event(kind,p,8,null,null)
    feed.event(kind,null)
  }
  run(feed,2)
  assert.ok(feed.queue.length>20)
  for(const e of feed.queue)for(const v of [e.p.x,e.p.y,e.p.z,...e.size,e.density??0,...e.velocity??[0],e.push??0])assert.ok(Number.isFinite(v))
})
test('The queue stays short when nobody draws, and is emptied in time order',()=>{
  const feed=new DustFeed()
  for(let i=0;i<40;i++){
    for(let k=0;k<200;k++)feed.event('dust',vec(k,1,0),4)
    run(feed,1)
  }
  assert.ok(feed.queue.length<=6000)
  assert.ok(feed.queue[0].at>=feed.clock-20.1)
  const half=feed.take(feed.clock-4)
  assert.ok(half.length&&feed.queue.length)
  assert.ok(half.every((e,i)=>!i||e.at>=half[i-1].at))
  assert.ok(half.at(-1).at<=feed.queue[0].at)
  feed.take(Infinity)
  assert.equal(feed.queue.length,0)
})
test('Sources far from the player are left out',()=>{
  const feed=new DustFeed(),arena={...calm(),viewer:vec(0,2,0)}
  feed.step(1/60,arena)
  feed.event('dust',vec(900,1,0),8)
  assert.equal(feed.queue.length,0)
  feed.event('dust',vec(60,1,0),8)
  assert.equal(feed.queue.length,1)
})
test('Dust that nobody drew for a while is caught up in a few steps',()=>{
  const dust=new Dust(new RenderContext(fakeGL())),feed=new DustFeed(),frame={quality:0,arena:smallArena({dust:feed}),eye:vec(0,2,0)}
  dust.update(frame)
  for(let i=0;i<8;i++){feed.event('dust',vec(i,1,0),6);run(feed,1)}
  let steps=0
  const advance=dust.advance
  dust.advance=function(h){steps++;advance.call(this,h)}
  frame.quality=2
  dust.update(frame)
  assert.ok(steps>0&&steps<=MAX_STEPS,steps+' steps')
  assert.ok(dust.awake&&!feed.queue.length)
})
test('A cloud in the air survives a change between medium and high quality',()=>{
  const dust=new Dust(new RenderContext(fakeGL())),feed=new DustFeed(),frame={quality:2,arena:smallArena({dust:feed}),eye:vec(0,2,0)}
  dust.update(frame)
  feed.event('dust',vec(0,1,0),6)
  run(feed,.1)
  dust.update(frame)
  const {volume}=dust
  assert.ok(dust.awake)
  frame.quality=1
  dust.update(frame)
  assert.ok(dust.awake&&dust.volume===volume&&dust.quality===2)
  dust.clear()
  dust.update(frame)
  assert.equal(dust.quality,1)
  frame.quality=0
  dust.update(frame)
  assert.ok(!dust.awake&&dust.quality===0)
})
