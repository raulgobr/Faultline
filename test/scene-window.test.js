import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MAT,ID,part,seeded,vec} from '../src/game/common.js'
import {makeTower} from '../src/game/district.js'
import {AREAS} from '../src/game/world.js'
import {BlockMap,MAP,SURFACE} from '../src/render/block-map.js'
import {MapFrame} from '../src/render/block-frame.js'
import {GRID,LightSchedule} from '../src/render/city-light-schedule.js'
import {CityLight} from '../src/render/city-light.js'
import {Environment} from '../src/render/environment.js'
import {FRAME_FLOATS} from '../src/render/frame.js'
import {RenderContext} from '../src/render/gl.js'
import {fakeGL} from './helpers/webgl.js'

const wrap=(v,n)=>((v%n)+n)%n
const texel=(x,z)=>(wrap(Math.floor(z)-MAP.top,MAP.depth)*MAP.width+wrap(Math.floor(x)-MAP.left,MAP.width))*2
const kind=(map,x,z)=>map.facade[texel(x,z)]>>>24,height=(map,x,z)=>map.levels[0][texel(x,z)]
const centre=a=>[(a.left+a.right)*28,(a.top+a.bottom)*28]
// A house and a road in every district of the land.
function land(){
  const towers=[makeTower(28,28,5,5,6,2,seeded(3),0)],fixed=[]
  for(const [i,a] of AREAS.entries()){
    const [x,z]=centre(a)
    towers.push(makeTower(x,z,5,5,3+i%4,2,seeded(i+5),i+1))
    fixed.push(part(x+40,-.03,z,15,.08,60,0x67696f,MAT.ROAD,ID))
  }
  return {city:{towers,fixed,props:[],areas:[...AREAS]},bridges:[],revision:1}
}
const finish=(map,run)=>{
  let steps=0
  while(map.growing&&++steps<20000)map.update(run)
  if(map.moving)map.arrive()
  return steps
}
const settled=run=>{const map=new BlockMap();map.update(run);finish(map,run);return map}
const stands=(map,b)=>kind(map,b.x-b.w*.4,b.z)>=SURFACE.TOWER&&Math.abs(height(map,b.x-b.w*.4,b.z)-b.top)<1.5

test('the window stays over the old city and gives the player room wherever he goes',()=>{
  const frame=new MapFrame()
  for(const [x,z] of [[0,0],[370,-700],[-370,370]])assert.equal(frame.follow({x,z}),false)
  for(const a of AREAS){
    const [x,z]=centre(a),u=x-MAP.left,v=z-MAP.top
    frame.follow({x,z})
    const {x0,z0,x1,z1}=frame.whole
    assert.ok(Math.min(u-x0,x1-u,v-z0,z1-v)>=448,a.id)
    assert.equal(frame.follow({x,z}),false,a.id+' settles at once')
  }
})

test('a rectangle keeps its texels wherever the window is, in up to four pieces',()=>{
  const frame=new MapFrame(),rect={x0:1500,z0:1900,x1:1900,z1:2300}
  assert.deepEqual(frame.stored(rect),[{x0:1500,z0:1900,x1:1664,z1:2048}])
  frame.set(384,512)
  const pieces=frame.stored(rect),area=pieces.reduce((n,r)=>n+(r.x1-r.x0)*(r.z1-r.z0),0)
  assert.equal(pieces.length,4)
  assert.equal(area,400*400)
  assert.ok(pieces.some(r=>r.x0===1500&&r.z0===1900&&r.x1===1664&&r.z1===2048),'the part from before lies where it was')
  assert.ok(pieces.every(r=>r.x0>=0&&r.z0>=0&&r.x1<=MAP.width&&r.z1<=MAP.depth))
})

test('every district rises when the player comes near, and the rest of the map stays right',()=>{
  const run=land(),map=settled(run)
  for(const [i,a] of AREAS.entries()){
    const [x,z]=centre(a),b=run.city.towers[i+1]
    map.follow({x,z})
    finish(map,run)
    assert.ok(stands(map,b),a.id)
    assert.equal(kind(map,b.x+40,b.z),SURFACE.ROAD,a.id)
  }
  assert.equal(map.towers.length,run.city.towers.length,'every house is listed, and none twice')
  map.follow({x:0,z:0})
  finish(map,run)
  assert.ok(stands(map,run.city.towers[0]))
})

test('the pyramid holds after a move, and the window shows no trace of what left it',()=>{
  const run=land(),map=settled(run),[x,z]=centre(AREAS.find(a=>a.id==='meridian'))
  map.follow({x,z})
  finish(map,run)
  for(let level=1;level<MAP.levels;level++){
    const w=MAP.width>>level,fine=map.levels[level-1],coarse=map.levels[level]
    let same=true
    for(let v=0;v<MAP.depth>>level&&same;v++)for(let u=0;u<w;u++){
      const i=(v*w*2+u)*4,j=i+w*4
      if(coarse[(v*w+u)*2]!==Math.max(fine[i],fine[i+2],fine[j],fine[j+2])){same=false;break}
    }
    assert.ok(same,'level '+level)
  }
  const {x0,z0,x1,z1}=map.frame.whole
  const holds=b=>b.x-MAP.left>x0+32&&b.x-MAP.left<x1-32&&b.z-MAP.top>z0+32&&b.z-MAP.top<z1-32
  const roofs=run.city.towers.filter(holds)
  let texels=0,known=0
  for(let i=0;i<map.facade.length;i+=2)if(map.facade[i]>>>24>=SURFACE.TOWER)texels++
  for(const b of roofs)known+=Math.round(b.w)*Math.round(b.d)
  assert.ok(roofs.length>1&&texels<=known*1.05,texels+' texels of roofs, '+known+' in the window')
})

test('a house that fell out of sight is gone when the window comes back',()=>{
  const run=land(),map=settled(run),b=run.city.towers[0]
  map.follow({x:1176,z:0})
  finish(map,run)
  b.rows=[];b.crown=[]
  run.revision++
  map.update(run)
  map.follow({x:0,z:0})
  finish(map,run)
  assert.equal(height(map,b.x,b.z),0)
})

test('after a cut all of the new land comes in one picture, and the card hears of it',()=>{
  const run=land(),map=settled(run),meridian=AREAS.findIndex(a=>a.id==='meridian')
  assert.ok(map.follow({x:1176,z:0},true))
  const sent=map.update(run),inside=(x,z)=>sent.some(r=>x>=r.x0&&x<r.x1&&z>=r.z0&&z<r.z1)
  assert.ok(!map.growing&&stands(map,run.city.towers[meridian+1]))
  for(const r of map.frame.unknown)for(let x=r.x0+1;x<r.x1;x+=31)for(let z=r.z0+1;z<r.z1;z+=31)assert.ok(inside(x,z),x+' '+z)
})

test('light blocks follow the window and keep their places in the store',()=>{
  const s=new LightSchedule(),eye={x:1176,z:30}
  while(s.pick(16,{x:0,z:0}).length);
  s.follow({x:1152,z:0})
  s.open([{x0:1664,z0:0,x1:2816,z1:2048}],[])
  assert.ok(s.dark)
  const first=s.pick(1,eye)[0]
  // The block below the player, 2008 m from the corner of the map.
  assert.equal(first.x,Math.floor(2008/64)%GRID.across)
  assert.equal(first.z,Math.floor(1246/64))
  let jobs=1,list
  while((list=s.pick(16,eye)).length)jobs+=list.length
  assert.equal(jobs,18*GRID.down*2,'only what came in is lit, and open water costs two sweeps')
})

test('the light of the new town spreads once it is there, without an error of the card',()=>{
  const gl=fakeGL(),ctx=new RenderContext(gl),environment=new Environment(ctx)
  ctx.upload(ctx.frameBuffer,new Float32Array(FRAME_FLOATS))
  environment.setLook('day')
  const light=new CityLight(ctx,environment),run=land(),sun=vec(-.13,.94,.37).normalize()
  light.resize(640,360,2)
  let time=0
  const step=(eye,cut=false)=>light.update({arena:run,eye,sun,sunColor:[4,3.9,3.6],cut,dt:1/60,time:time+=1/60})
  const {frame}=light.map
  for(let i=0;i<3000&&(light.map.growing||!i);i++)step(vec(0,2,0))
  assert.deepEqual(light.rim,frame.whole)
  step(vec(1176,2,0))
  assert.ok(frame.away&&light.rim.x1===MAP.width,'no light where nothing has been built yet')
  let pictures=0
  while(light.rim.x1<frame.whole.x1&&++pictures<20000)step(vec(1176,2,0))
  assert.deepEqual(light.rim,frame.whole)
  assert.ok(!light.map.moving&&!light.schedule.dark)
  assert.deepEqual(gl.errors,[])
})
