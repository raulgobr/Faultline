import { test } from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {H, MAT, UP, ID, vec, seeded, rot} from '../src/game/common.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {breakTile, shear, weakestJoint, fragments, chipSection} from '../src/game/structure.js'
import {makeTower} from '../src/game/district.js'
import {crushGroup, brokenSlab} from '../src/game/crush.js'
import {MAX_RUBBLE} from '../src/game/debris.js'
import {footing} from '../src/game/footing.js'
import {bayLoad} from '../src/game/masonry.js'
import {Effects} from '../src/game/effects.js'

await Physics.ready()

function pier(){
  const b=makeTower(28,28,5,5,17,1,seeded(10),12)
  const row=b.rows[2]
  for(const t of row.tiles)if(t.i>2)breakTile(row,t)
  return shear(b,weakestJoint(b),vec(b.x+b.w/2,30,b.z))
}

test('fracture details follow a rotating breach and leave the source panes untouched',()=>{
  const s=pier()
  assert.ok(s.fractureParts.length>4&&s.fractureParts.length<=96)
  assert.ok(s.parts.some(a=>a.glassEdge))
  assert.ok(s.parts.filter(a=>a.mat>=MAT.FACADE&&a.mat<MAT.ROOF).every(a=>a.releasedBay<0))
  const live=s.layers.flatMap(r=>r.tiles)
  assert.ok(!live.some(t=>t.parts.some(a=>a.glassEdge)))
  const earlier=s.fractureParts
  const tile=s.layers[1].tiles[0]
  s.q.setFromAxisAngle(s.axis,.51)
  s.p.add(vec(0,-3,8))
  const at=tile.p.clone().sub(s.center).applyQuaternion(s.q).add(s.p)
  assert.ok(chipSection(s,at,4,UP).length>0)
  assert.ok(!tile.alive)
  assert.ok(s.fractureParts!==earlier&&s.fractureParts.length<=96)
  for(const a of s.fractureParts){
    assert.ok([...a.p.toArray(),...a.q.toArray(),...a.s.toArray()].every(Number.isFinite))
  }
})

test('shards occupy at most a single bay and distribute only surviving masonry',()=>{
  const s=pier()
  for(let i=3;i<9;i++)breakTile(s.layers[i],s.layers[i].tiles[7])
  const pieces=fragments(s).flatMap((g,i)=>crushGroup(s,g,i))
  const count=s.layers.reduce((n,r)=>n+r.tiles.filter(t=>t.alive).length,0)
  assert.ok(pieces.length>=12&&pieces.length<=60)
  let volume=0
  for(const o of pieces){
    assert.ok(o.s.x<=s.tower.dx&&o.s.z<=s.tower.dz&&o.s.y<H)
    assert.ok(o.parts.every(a=>a.mat<MAT.FACADE||a.mat>=MAT.ROOF))
    assert.ok(o.mass>=1&&o.mass<=21&&o.masonry.tower===s.tower)
    assert.ok(o.fractureParts.some(a=>a.mat===MAT.METAL))
    volume+=o.masonry.volume
  }
  const solid=s.layers.flatMap(r=>r.tiles).reduce((v,t)=>v+bayLoad(s.tower,t).volume,0)
  assert.ok(Math.abs(volume-solid)<1e-6)
  assert.ok(volume>count*5.19*5.19*.27&&volume<count*s.tower.dx*s.tower.dz*H*.14)
  const mesh=brokenSlab(8377)
  assert.ok(mesh.every(Number.isFinite)&&mesh.length%24===0)
  for(let i=0;i<mesh.length;i+=8){
    assert.ok(Math.abs(Math.hypot(mesh[i+3],mesh[i+4],mesh[i+5])-1)<1e-5)
  }
})

test('two opening bolts and a secondary rooftop collapse cannot catapult floor stacks',t=>{
  const origin=vec(3,66,96),dir=vec(0,0,-1).applyQuaternion(rot(-.35,-.335))
  const a=new Arena()
  t.after(()=>a.dispose())
  const low=new WeakMap()
  let fragments=0,highestRise=0,maxUp=0,crashes=0,peak=0
  a.emit=(kind,p,size)=>{if(kind==='impact'&&size>=10)crashes++}
  for(let tick=1;tick<=630;tick++){
    a.step(stepSize,{origin,dir,fire:tick<=36})
    peak=Math.max(a.rubble.size,peak)
    const world=footing(a)
    for(const o of a.rubble){
      if(o.kind!=='section')continue
      if(!low.has(o)){low.set(o,o.p.y);fragments++}
      assert.ok(Number.isFinite(o.p.x+o.p.y+o.p.z))
      assert.ok(Math.max(o.s.x,o.s.z)<5.3&&o.s.y<4)
      // A growing heap may lift what lies on it. Nothing may leap off it.
      if(o.p.y<world.level(o.p.x,o.p.z)+3)low.set(o,o.p.y)
      low.set(o,Math.min(low.get(o),o.p.y))
      highestRise=Math.max(o.p.y-low.get(o),highestRise)
      maxUp=Math.max(maxUp,o.body.linvel().y)
    }
  }
  assert.ok(crashes>=2&&fragments>=25)
  assert.ok(peak<=MAX_RUBBLE)
  // Slabs that got into each other lift one another a little. How far depends on
  // the finest detail of the run: with an aim a few centimetres beside this one it
  // was .01 to 1.56 m in 34 runs, and never faster than 2.5 m/s.
  assert.ok(highestRise<2,'an airborne floor jumped '+highestRise+' m')
  assert.ok(maxUp<3.3,'an airborne floor rose at '+maxUp+' m/s')
  // The neighbour may be coming down by now, but every floor slab that has
  // landed breaks up within moments.
  assert.ok(!a.objects.some(o=>o.kind==='section'&&a.time-o.spawned>5))
  assert.ok(a.ruins.some(r=>r.volume>10))
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
})

test('concrete and glazing shed different debris with the same particle ceiling',()=>{
  const fx=new Effects()
  fx.quality=0
  const p=vec(0,7,-4)
  fx.emit('shatter',p,6,p,UP,{glazing:0})
  assert.ok(fx.chips.length>0&&fx.chips.every(a=>!a.glass))
  fx.emit('shatter',p,6,p,UP,{glazing:.78})
  assert.ok(fx.chips.some(a=>a.glass))
  const s=pier()
  for(const g of fragments(s))fx.breakSurface(g,vec(4,-8,0))
  assert.ok(fx.chips.some(a=>/^(slab|panel)/.test(a.shape)))
  assert.ok(fx.chips.length<=250&&fx.sprites.length<=105)
  const arena={projectiles:[],wells:[],response:{units:[],shots:[]}}
  const fx2=new Effects()
  fx2.spray('glass',vec(0,0,-4),4,0,1)
  const result=fx2.build(arena,{q:ID,eye:vec(),quality:'high',fov:67,aspect:1.75},{weapon:0})
  const panes=batch=>[...batch.shapes].some(([name,list])=>name.startsWith('glass')&&list.count>0)
  assert.ok(panes(result.alpha)&&!panes(result.opaque))
})

