import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MAT,vec} from '../src/game/common.js'
import {Device} from '../src/game/device.js'
import {Player} from '../src/game/player.js'
import {Effects} from '../src/game/effects.js'
import {CollapseMotion} from '../src/game/motion.js'
import {SLOT} from '../src/game/charges.js'
import {chargeEffects} from '../src/game/effects-charges.js'
import {placedParts} from '../src/game/charges-model.js'
import {geometry} from '../src/game/geometry.js'
import {showDevice} from '../src/game/input-names.js'
import {demolition,dt,inner,lay} from './helpers/charges.js'

// What the renderer offers to a system, see systems.js.
function stage(eye){
  const placed=[],shades=[]
  return {placed,shades,eye,visible:()=>true,model:parts=>parts,tracks:{follow:()=>0},
    moving:{place:(parts,p,q)=>placed.push({parts,p:p.clone(),q:q.clone()})},
    shadowObjects:{place:(parts,p)=>shades.push({parts,p:p.clone()})}}
}
const drawn=(run,eye,view={},cast=false)=>{const s=stage(eye);run.charges.draw(s,view,cast);return s}
const numbers=s=>s.placed.filter(a=>a.parts.some(b=>b.mat===MAT.STRIPE))
const rings=s=>s.placed.filter(a=>a.parts.every(b=>b.mat===MAT.PANEL))

test('each charge is drawn where it sits, with its number, and not from afar',()=>{
  const run=demolition(),eye=vec(0,1.67,33)
  for(const x of [-1.6,0,1.6])run.click(eye,vec(x,0,31))
  run.player.weapon=0
  const near=drawn(run,eye,{},true)
  assert.equal(numbers(near).length,3)
  assert.equal(near.shades.length,3)
  numbers(near).forEach((a,i)=>assert.ok(a.p.distanceTo(run.charges.list[i].p)<1e-9))
  // 1 burns two bars, 2 and 3 burn five.
  const bars=n=>placedParts(n,false).filter(a=>a.mat===MAT.GLOW).length
  assert.deepEqual([1,2,3,8].map(bars),[2,5,5,7])
  assert.equal(numbers(drawn(run,vec(0,40,150))).length,0)
  run.arena.dispose()
})

test('a charge on a moving car is drawn on the car between two steps',()=>{
  const run=demolition(),{arena,charges,live}=run,car=arena.cars.find(a=>a.speed>5&&!a.active)
  run.click(car.p.clone().add(vec(0,2.6,0)),car.p.clone())
  live(30)
  const motion=new CollapseMotion(),view={}
  motion.frame(view,1)
  motion.beforeStep(arena)
  const before=charges.list[0].p.clone()
  live(1)
  const after=charges.list[0].p.clone()
  assert.ok(after.distanceTo(before)>.02)
  motion.frame(view,.5)
  const [a]=numbers(drawn(run,after.clone().add(vec(3,2,0)),view))
  assert.ok(a.p.distanceTo(before.lerp(after,.5))<.01)
  arena.dispose()
})

test('rings mark the columns of the storey at hand by what they carry',()=>{
  const run=demolition(),{arena,player,charges,live}=run,b=arena.city.towers[0]
  player.eye.set(b.x-b.w/2-6,1.67,b.z-b.d/2+2.6)
  player.dir.set(1,-.02,0).normalize()
  live(9)
  const at=vec(b.x,1,b.z),seen=rings(drawn(run,player.eye))
  assert.ok(seen.length>2&&seen.length<=14,`${seen.length}`)
  for(const {p} of seen)assert.ok(Math.abs(p.x-at.x)<b.w/2+1&&Math.abs(p.z-at.z)<b.d/2+1&&Math.abs(p.y-b.base)<.01)
  // Three rings of four bars for a column, one for a stretch of wall. Only the
  // corner that he looks at has a frame of four uprights as well.
  const kinds=seen.map(a=>a.parts.length)
  assert.ok(kinds.includes(12)&&kinds.includes(4)&&kinds.filter(n=>n===16).length===1,kinds.join())
  // Nothing without the tool, and nothing in an open street.
  player.weapon=0
  assert.equal(rings(drawn(run,player.eye)).length,0)
  player.weapon=SLOT
  player.eye.set(0,1.67,33)
  player.dir.set(0,0,1)
  live(9)
  assert.equal(rings(drawn(run,player.eye)).length,0)
  arena.dispose()
})

// Every part that the hand puts in front of the camera.
function instances(batch){
  const result=[]
  for(const [shape,{count,array:a}] of batch.shapes)for(let i=0;i<count*16;i+=16)
    result.push({shape,p:vec().fromArray(a,i),s:vec().fromArray(a,i+4)})
  return result
}
const gloves=all=>all.filter(a=>a.shape==='hand').sort((a,b)=>a.p.x-b.p.x).map(a=>a.p)

test('the hands hold a charge and the remote, and move when they are used',()=>{
  const run=demolition(),{arena,charges,live,click}=run,player=new Player(),shapes=geometry()
  player.weapon=SLOT
  for(const aspect of [1879/922,16/9,.56]){
    const device=new Device(),look=()=>instances(device.update(dt,arena.time,aspect,player,arena))
    for(let i=0;i<40;i++)look()
    const rest=look(),[left,right]=gloves(rest)
    assert.ok(rest.length>90&&rest.length<330,`${rest.length} parts`)
    for(const {shape,p,s} of rest){
      assert.ok(shapes[shape],shape)
      assert.ok(Number.isFinite(p.x+p.y+p.z)&&s.x>0&&s.y>0&&s.z>0&&p.z<-.065,shape)
    }
    // Sticking one on moves the left hand forward, and the remote stays.
    const eye=vec(0,1.67,33)
    click(eye,vec(0,0,31))
    charges.placedAt=arena.time-.08
    const put=gloves(look())
    assert.ok(left.z-put[0].z>.08&&right.distanceTo(put[1])<.03)
    // The guard flips up and the right hand rises with the remote.
    charges.fire()
    live(8)
    const fired=gloves(look())
    assert.ok(fired[1].y-right.y>.02)
    live(60)
    assert.equal(charges.list.length,0)
  }
  arena.dispose()
})

test('the card says how many are set and what will happen',()=>{
  const run=demolition(),{charges,player,arena,live}=run,b=arena.city.towers[0]
  assert.match(charges.hud().title,/0\/6/)
  assert.match(charges.hud().text,/^Click on a column. Red ones/)
  lay(run,b,[[0,1],[0,2]])
  const some=charges.hud()
  assert.ok(/2\/6/.test(some.title)&&/will stand/.test(some.text)&&some.bar>0&&some.bar<1&&some.tone==='warn')
  // He still looks at the one that he has just set.
  assert.match(some.text,/Right click sets them off. Click takes this one back/)
  lay(run,b,inner(b).west)
  player.dir.set(0,1,0)
  live(9)
  const all=charges.hud()
  assert.ok(/^Falls west/.test(all.text)&&all.bar===1&&all.tone==='good')
  assert.match(all.text,/Right click sets them off from the bottom up. Hold it for all at once/)
  // The buttons of a gamepad have other names.
  showDevice('xbox')
  const pad=charges.hud().text
  showDevice(null)
  assert.ok(!/Right click/.test(pad),pad)
  const marks=[]
  charges.marks((p,text)=>marks.push(text))
  assert.deepEqual(marks,['1','2','3','4'])
  charges.fire()
  live(3)
  assert.match(charges.hud().title,/1 of 4/)
  // Whatever is left keeps its number while they go off.
  live(21)
  const left=[]
  charges.marks((p,text)=>left.push(text))
  assert.deepEqual(left,['2','3','4'])
  assert.match(charges.hud().title,/2 of 4/)
  const [next]=numbers(drawn(run,charges.list[0].p.clone().add(vec(1,0,0))))
  assert.ok([true,false].some(lit=>next.parts===placedParts(2,lit)))
  player.weapon=0
  live(120)
  assert.equal(charges.hud(),null)
  arena.dispose()
})

test('a blow makes sparks, smoke and light, and the lamps throw red light',()=>{
  const run=demolition(),{arena,charges,click,live}=run,fx=new Effects(),dir=vec(1,0,0),eye=vec(0,1.67,33)
  const before=fx.sprites.length
  for(const kind of ['chargeSet','chargeBeep','chargeBlow'])fx.emit(kind,vec(0,1.5,30),1,eye,dir,null)
  assert.ok(fx.sprites.length>before+8&&fx.bursts.length>0)
  for(const s of fx.sprites)assert.ok(Number.isFinite(s.p.x+s.p.y+s.p.z+s.v.x+s.v.y+s.v.z))
  for(let i=0;i<4;i++)click(eye,vec(i-1.5,0,31))
  let lit=0
  const seen=[],list={add:(p,strength)=>{seen.push(strength);lit++}}
  for(let i=0;i<60;i++){
    live(1)
    chargeEffects.draw({eye,lit:list},arena)
  }
  // Each of the four blinks about once a second and is dark most of the time.
  assert.ok(lit>12&&lit<90,`${lit} lights in 60 pictures`)
  seen.length=0
  charges.fire()
  chargeEffects.draw({eye,lit:list},arena)
  assert.ok(Math.max(...seen)>1.5)
  chargeEffects.draw({eye,lit:list},{})
  arena.dispose()
})
