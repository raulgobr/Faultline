import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {district} from '../src/game/district.js'
import {Batch,geometry} from '../src/game/geometry.js'
import {StreetBatches} from '../src/game/street-batches.js'
import {WALK} from '../src/game/street-plan.js'
import {PITCH,SIDE,MAT as M,vec} from '../src/game/common.js'

await Physics.ready()
const KINDS=['newsbox','mailbox','meter','sign','bollard','planter','bags','cafe','vendor','barrier','cone','stack','cabinet','kiosk','rack','shed']
const city=district({expanded:false})
const dressed=city.props.filter(o=>KINDS.includes(o.kind)&&Math.max(Math.abs(o.p.x),Math.abs(o.p.z))<SIDE*PITCH)

// Distance from the middle of the block toward the road, and place along the kerb.
function place(o){
  const x=o.p.x-(Math.floor(o.p.x/PITCH)+.5)*PITCH,z=o.p.z-(Math.floor(o.p.z/PITCH)+.5)*PITCH
  const out=Math.max(Math.abs(x),Math.abs(z)),along=Math.min(Math.abs(x),Math.abs(z)),turned=Math.abs(o.q.y)>.6&&Math.abs(o.q.y)<.8
  const [hx,hz]=turned?[o.s.z*.5,o.s.x*.5]:[o.s.x*.5,o.s.z*.5]
  return Math.abs(x)>Math.abs(z)?{out,along,depth:hx,half:hz,hx,hz}:{out,along,depth:hz,half:hx,hx,hz}
}

test('the streets carry every kind of kerbside object, each standing on the pavement',()=>{
  for(const kind of KINDS)assert.ok(dressed.filter(o=>o.kind===kind).length>=8,kind)
  const shapes=geometry()
  for(const o of dressed){
    assert.ok(Math.abs(o.p.y-o.s.y*.5-.22)<1e-6&&o.mass>0&&o.mass<3,o.kind)
    for(const a of [...o.parts,...(o.streetDetail||[]),...(o.hulls||[])]){
      assert.ok(shapes[a.shape],a.shape)
      assert.ok([a.p.x,a.p.y,a.p.z,a.s.x,a.s.y,a.s.z].every(Number.isFinite)&&Math.min(a.s.x,a.s.y,a.s.z)>0,o.kind)
    }
  }
})

test('nothing stands in the walking lane, the road, a crossing or a doorway',()=>{
  for(const o of dressed){
    const {out,along,depth,half}=place(o)
    assert.ok(out> -WALK[0]||out< -WALK[1],o.kind+' in the lane at '+out)
    assert.ok(out+depth<20.55,o.kind+' over the kerb at '+out)
    assert.ok(along+(o.kind==='shed'?0:half)<17.6,o.kind+' in a crossing at '+along)
    if(out<16.6)assert.ok(along-half>4.5,o.kind+' in a doorway at '+along)
  }
})

test('kerbside objects do not run into one another, trees, lamps, benches or shelters',()=>{
  const blocks=new Map()
  for(const o of city.props){
    if(o.kind==='shed'||o.p.y>9)continue
    const key=Math.floor(o.p.x/PITCH)+'/'+Math.floor(o.p.z/PITCH)
    if(!blocks.has(key))blocks.set(key,[])
    blocks.get(key).push({o,...place(o)})
  }
  for(const list of blocks.values())for(const [i,a] of list.entries())if(KINDS.includes(a.o.kind))for(const [j,b] of list.entries()){
    if(i===j||KINDS.includes(b.o.kind)&&j<i)continue
    const clear=Math.abs(a.o.p.x-b.o.p.x)>=a.hx+b.hx-.02||Math.abs(a.o.p.z-b.o.p.z)>=a.hz+b.hz-.02
    assert.ok(clear,a.o.kind+' touches '+b.o.kind)
  }
})

test('lamps have a slim pole and keep their head above the pool of light on the road',()=>{
  for(const o of city.props.filter(a=>a.kind==='lamp').slice(0,8)){
    const shaft=o.parts.filter(a=>a.shape==='drum'&&a.s.y>3)
    assert.ok(shaft.length===2&&shaft.every(a=>a.s.x<.18)&&shaft[1].s.x<shaft[0].s.x)
    const [light]=o.parts.filter(a=>a.mat===M.GLOW&&!a.signal)
    assert.ok(Math.abs(light.p.x+3.1)<.1&&light.s.x<.7)
  }
})

test('resting objects are packed once and leave their cell on the first blow',()=>{
  const props=city.props.filter(o=>o.p.distanceTo(vec(0,0,0))<70),street=new StreetBatches(),eye=vec(4,1.7,4)
  const scene={visible:()=>true,sight:{hidden:()=>false}}
  const count=()=>{
    const batch=new Batch();street.draw(batch)
    return [...batch.shapes.values()].reduce((n,a)=>n+a.count,0)
  }
  street.setup(props)
  assert.ok(street.update(scene,eye,2))
  const all=count()
  assert.ok(all>props.length)
  // A still camera repacks nothing.
  assert.ok(!street.update(scene,eye,2))
  const box=props.find(o=>o.kind==='newsbox')||props.find(o=>o.kind==='meter')
  assert.ok(props.every(o=>street.holds(o)))
  box.active=true
  assert.ok(!street.holds(box)&&props.every(o=>o===box||street.holds(o)))
  assert.ok(street.update(scene,eye,2))
  assert.ok(count()<all)
  // It never goes back, even when it comes to rest elsewhere.
  box.active=false
  assert.ok(!street.holds(box))
})

test('every kind can be knocked loose and settles with a finite pose',t=>{
  const arena=new Arena('free',()=>{})
  t.after(()=>arena.dispose())
  const hit=KINDS.map(kind=>arena.city.props.find(o=>o.kind===kind))
  for(const o of hit){
    arena.activate(o)
    o.body.setLinvel(vec(1.5,2,0),true)
  }
  for(let i=0;i<90;i++)arena.step(1/60,{origin:vec(0,90,200),dir:vec(0,0,-1),weapon:0,fire:false})
  for(const o of hit){
    assert.ok(o.active&&[o.p.x,o.p.y,o.p.z,o.q.w].every(Number.isFinite),o.kind)
    assert.ok(o.p.y>-1&&o.p.y<7,o.kind+' at '+o.p.y)
  }
})
