import {test} from 'node:test'
import assert from 'node:assert/strict'
import {guest} from './helpers/visitor.js'
import {fireShell} from '../src/game/shotgun.js'
import {markInside} from '../src/game/indoor-damage.js'
import {rubbleImpact} from '../src/game/rubble-impact.js'
import {clearRooms,inWell} from '../src/game/tank-rooms.js'
import {lampHarm} from '../src/game/room-light.js'
import {TornWall} from '../src/game/wall-tear.js'
import {breakTile} from '../src/game/structure.js'
import {bayAt} from '../src/game/indoor-pieces.js'
import {blame} from '../src/game/score.js'
import {Effects} from '../src/game/effects.js'
import {H,ID,vec,part} from '../src/game/common.js'

const alive=b=>b.rows.reduce((n,row)=>n+row.tiles.filter(t=>t.alive).length,0)
const isDesk=a=>a.goods&&!a.thing

// In the middle of the largest room of this use. `seen` finds the first piece
// of a kind that he sees from there, `high` metres above his eyes.
function visit(t,index,f,use){
  const v=guest(index,f,r=>r.use===use),{arena,b,him}=v
  t.after(()=>arena.dispose())
  const s=[...arena.indoors.storeys].find(s=>s.b===b&&s.f===f)
  const seen=(fits,high=0,reach=30)=>{
    const eye=him.eye.clone().add(vec(0,high,0))
    for(let k=0;k<90;k++)for(const down of [0,-.12,-.25,-.4]){
      const dir=vec(Math.cos(k*Math.PI/45),down,Math.sin(k*Math.PI/45)).normalize(),hit=arena.physics.ray(eye,dir,reach,null,true)
      if(hit?.fitting&&fits(hit.fitting))return {eye,dir,hit}
    }
    assert.fail('nothing like that in the room')
  }
  const shoot=({eye,dir},n=1)=>{for(let i=0;i<n;i++){arena.cooldowns[8]=0;fireShell(arena,eye,dir)}}
  return {...v,s,seen,shoot,step:n=>{for(let i=0;i<n;i++){arena.indoors.step(1/60);arena.physics.sync()}}}
}

test('strips beside a hole know which way their wall runs, and what flies out of a room is small',()=>{
  for(const thinX of [true,false]){
    const wall=new TornWall({...part(0,1.8,0,thinX?.14:3,3.6,thinX?3:.14),param:4000})
    wall.sheet.open(1.5,1.4,.35,.4,()=>.5)
    const pieces=wall.pieces()
    assert.ok(pieces.length>2&&pieces.every(a=>Math.floor(a.param/1048576)===(thinX?1:2)&&a.param%1048576===4000))
  }
  const fx=new Effects()
  fx.emit('shatter',vec(0,2,0),2,vec(0,2,3),vec(0,0,1),{glazing:0,colors:[0xffffff]})
  assert.ok(fx.chips.length>2&&fx.chips.every(a=>a.color===0xffffff&&Math.max(a.s.x,a.s.y,a.s.z)<.22))
})

test('two shells at a partition open it and leave the bay behind it whole',t=>{
  const {arena,b,s,seen,shoot,step}=visit(t,26,5,'flat'),before=alive(b)
  const at=seen(a=>a.wall),{hit,eye,dir}=at,k=hit.fitting.solid.wall
  assert.ok(hit.storey===s&&hit.row===b.rows[5]&&hit.part===hit.fitting.solid&&k>=0)
  shoot(at,2)
  step(2)
  assert.equal(alive(b),before)
  assert.ok(hit.tile.alive&&!hit.tile.boreHits,'the bay has taken no damage')
  // No body moves in this test: the slab that was knocked out still hangs there.
  const [slab]=arena.rubble,beyond=arena.physics.ray(eye,dir,30,slab,true)
  assert.ok(!beyond||beyond.dist>hit.dist+.1,'the next shot flies through the hole')
  assert.ok(s.wreckage.walls.has(k)&&!s.parts.includes(s.made.parts[k]),'and one sees through it')
})

test('a desk breaks, what stood on it flies, and nothing of it is drawn or solid any more',t=>{
  const {arena,b,s,seen,shoot,step}=visit(t,21,3,'office'),before=alive(b),{made}=s
  const at=seen(isDesk,-.55),{hit,eye,dir}=at,n=hit.part.piece,own=made.parts.filter(a=>a.piece===n)
  const on=made.loose.filter(a=>a.on===n),bodies=arena.rubble.size
  assert.ok(own.length&&own.every(a=>s.parts.includes(a)))
  for(let i=0;i<3&&(s.wreckage?.pieces.has(n)??true);i++)shoot(at)
  step(2)
  assert.ok(!s.wreckage.pieces.has(n)&&!own.some(a=>s.parts.includes(a)),'none of its parts is drawn')
  assert.ok(on.every(a=>s.gone.has(a)||a.on===0),'what stood on it has left')
  const again=arena.physics.ray(eye,dir,30,null,true),fresh=arena.rubble.size-bodies
  assert.ok(!again||again.part!==hit.part)
  assert.ok(fresh>0&&fresh<=14,`${fresh} bodies`)
  assert.ok(s.wreckage.rest.length>4,'boards lie where it stood')
  assert.equal(alive(b),before)
})

test('axe and cutter work on furniture, a chair flies off once, and the tower stays whole',t=>{
  const {arena,b,s,seen,step}=visit(t,21,3,'office'),before=alive(b)
  const {hit,dir}=seen(isDesk,-.55),n=hit.part.piece
  for(let i=0;i<9&&(s.wreckage?.pieces.has(n)??true);i++)assert.ok(arena.indoors.strike(hit,dir,.2))
  assert.ok(!s.wreckage.pieces.has(n))
  step(1)
  const next=seen(isDesk,-.55)
  arena.cut(next.hit,next.dir)
  assert.ok(!s.wreckage.pieces.has(next.hit.part.piece))
  step(1)
  const chair=seen(a=>a.thing&&a.thing.s.y>.8,-.5),bodies=arena.rubble.size
  assert.ok(arena.indoors.strike(chair.hit,chair.dir,.06)&&arena.indoors.strike(chair.hit,chair.dir,.06))
  assert.ok(s.gone.has(chair.hit.fitting.thing))
  assert.equal(arena.rubble.size-bodies,1)
  assert.equal(alive(b),before)
})

test('the gravity grip lifts a desk with all that stands on it',t=>{
  const {arena,b,s,seen,step}=visit(t,21,3,'office'),before=alive(b)
  const {hit,eye,dir}=seen(a=>isDesk(a)&&s.made.loose.some(l=>l.on===a.solid.piece),-.55),n=hit.part.piece
  const on=s.made.loose.filter(a=>a.on===n)
  assert.ok(arena.grab(eye,dir))
  step(1)
  assert.ok(arena.held.parts.length>on.length&&arena.held.p.distanceTo(hit.part.p)<.6)
  assert.ok(on.every(a=>s.gone.has(a))&&!s.parts.some(a=>a.piece===n))
  assert.equal(alive(b),before)
})

test('a shot puts a lamp out, and its fitting stays dark',t=>{
  const {arena,s,step,him}=visit(t,21,3,'office'),lamps=s.made.lamps.length,harm=s.row.harm??0
  const piece=s.goods.filter(a=>a.lamp).sort((a,b)=>a.solid.p.distanceTo(him.eye)-b.solid.p.distanceTo(him.eye))[0]
  const eye=piece.solid.p.clone().setY(him.eye.y),hit=arena.physics.ray(eye,vec(0,1,0),4,null,true),{lamp}=piece
  assert.ok(hit.fitting===piece)
  assert.ok(arena.indoors.strike(hit,vec(0,1,0),.06))
  step(1)
  assert.ok(s.lamps.length<lamps&&!s.lamps.includes(lamp)&&(s.row.harm??0)>=harm)
  assert.ok(!s.parts.includes(lamp.fitting)&&!s.goods.some(a=>a.lamp===lamp))
})

test('a blast wrecks what stands around its crater and spares the far end of the storey',t=>{
  const {arena,b,s,step}=visit(t,26,5,'flat'),{made}=s,lamps=made.lamps.length,harm=lampHarm(b,5)
  const y=b.base+5*H+1.5,center=vec(b.x-b.w/2+.5,y,b.z-b.d/2+.5),radius=6,far=p=>p.distanceTo(center)
  const chairs=made.loose.map(a=>({a,d:far(a.p),y:a.p.y})),bodies=arena.rubble.size
  arena.indoors.blast(center,radius)
  step(2)
  const {wreckage:w}=s,whole=[...w.pieces.values()].filter(a=>a.solids.length)
  assert.ok(!whole.some(a=>far(a.solids[0].p)<radius),'nothing whole stands in the crater')
  assert.ok(whole.some(a=>far(a.solids[0].p)>16),'the far rooms are untouched')
  assert.ok(chairs.filter(c=>c.d<radius).every(c=>s.gone.has(c.a)||c.a.p.y<c.y+.3))
  assert.ok(chairs.filter(c=>c.d>16).every(c=>!s.gone.has(c.a)))
  assert.ok(made.lamps.length<lamps&&made.lamps.every(l=>far(l.p)>radius))
  assert.ok(w.walls.size>0,'partitions are torn')
  assert.ok(lampHarm(b,5)>harm)
  assert.ok(arena.rubble.size-bodies<=21,`${arena.rubble.size-bodies} bodies`)
})

test('a blast in the street or a storey further down does not get through what is still whole',t=>{
  const {arena,b,s,him}=visit(t,26,5,'flat'),y=b.base+5*H+1.5
  arena.indoors.blast(vec(b.x-b.w/2-2,y,b.z),7)
  arena.indoors.blast(vec(him.eye.x,y-H,him.eye.z),6)
  assert.ok(!s.wreckage&&!s.gone?.size)
  for(const tile of b.rows[4].tiles)tile.alive=false
  arena.indoors.blast(vec(him.eye.x,y-H,him.eye.z),6)
  assert.ok(s.wreckage,'only when the floor has gone')
})

test('what tumbles out of a broken bay belongs to whoever has broken it',t=>{
  for(const unpaid of [true,false]){
    const {arena,b,s,step}=visit(t,26,5,'flat'),tile=s.row.tiles[bayAt(b,s.made.loose[0].p)]
    blame(arena,unpaid,()=>{
      breakTile(s.row,tile)
      arena.wound(b,[tile],tile.slab.p.clone(),'impact')
    })
    arena.rebuild()
    const before=new Set(arena.rubble)
    step(8)
    const fell=[...arena.rubble].filter(o=>!before.has(o))
    assert.ok(fell.length>0,'nothing has fallen')
    assert.deepEqual([...new Set(fell.map(o=>o.unpaid))],[unpaid])
  }
})

test('marks stay on a partition until it is gone there',t=>{
  const {arena,s,seen,step}=visit(t,26,5,'flat'),{hit,dir}=seen(a=>a.wall&&Math.max(a.solid.s.x,a.solid.s.z)>1.8)
  const {p,s:size}=hit.part,along=size.x>size.z?'x':'z',near=part(hit.p.x,hit.p.y,hit.p.z,.05,.05,.004,0x222222)
  const at=hit.p.clone()
  at[along]=p[along]+(hit.p[along]>p[along]?-1:1)*(size[along]*.5-.1)
  const away=part(at.x,at.y,at.z,.05,.05,.004,0x222222)
  markInside(arena,hit,near)
  markInside(arena,hit,away)
  step(1)
  assert.ok(s.parts.includes(near)&&s.parts.includes(away))
  arena.indoors.strike(hit,dir,.5)
  step(1)
  assert.ok(!s.parts.includes(near)&&s.parts.includes(away))
})

test('a beam that comes down on a desk crushes the desk, not the floor',t=>{
  const {arena,b,s,seen,step}=visit(t,21,3,'office'),before=alive(b),{hit}=seen(isDesk,-.55),n=hit.part.piece
  const p=hit.part.p.clone().setY(hit.part.p.y+hit.part.s.y/2),beam={kind:'rubble',rubble:true,mass:1.1,p:p.clone(),s:vec(2,.4,.4),q:ID}
  const land=speed=>rubbleImpact(arena,beam,b,p,vec(0,1,0),vec(0,-speed,0),hit)
  land(1.2)
  assert.ok(!s.wreckage,'too gentle')
  for(let i=0;i<4&&(s.wreckage?.pieces.has(n)??true);i++){
    arena.time+=.5
    land(11)
  }
  step(1)
  assert.ok(!s.wreckage.pieces.has(n))
  assert.ok(hit.tile.alive&&!hit.tile.impactWear&&alive(b)===before)
})

test('a tank and a gun work on the same rooms, and all of it is still broken when he returns',t=>{
  const {arena,b,s,him,seen,step}=visit(t,26,5,'flat')
  // Not one of the stairwell: those are concrete and stop the tank.
  const {hit,dir}=seen(a=>a.wall&&a.solid.s.y>3&&Math.max(a.solid.s.x,a.solid.s.z)>2&&!inWell(s.plan.core,a.solid.p)),k=hit.part.wall
  arena.indoors.strike(hit,dir,.5)
  assert.ok(s.shell.some(a=>a.solid?.wall===k))
  const out=hit.part.s.x<hit.part.s.z?vec(Math.sign(dir.x)):vec(0,0,Math.sign(dir.z)),long=vec(3.4,2.4,7)
  const tank={kind:'tank',p:hit.part.p.clone().addScaledVector(out,-3.7).setY(b.base+5*H+1.2),s:long}
  assert.ok(clearRooms(arena,tank,b,out,6)>0)
  const left=()=>s.shell.filter(a=>a.solid?.wall===k),standing=left().length
  assert.ok(!left().some(a=>Math.hypot(a.solid.p.x-tank.p.x-out.x*3.7,a.solid.p.z-tank.p.z-out.z*3.7)<1),'the way is free')
  // A later shot at the rest of it must not put back what the tank took away.
  const rest=left()[0]
  if(rest)arena.indoors.strike({...hit,fitting:rest,part:rest.solid,p:rest.solid.p.clone()},dir,.5)
  assert.ok(left().length<=standing+3&&!left().some(a=>Math.hypot(a.solid.p.x-tank.p.x-out.x*3.7,a.solid.p.z-tank.p.z-out.z*3.7)<1))
  step(3)
  const drawn=s.parts.length,gone=s.gone.size
  him.eye.set(b.x+b.w/2+90,2,b.z)
  step(400)
  assert.ok(!arena.indoors.storeys.has(s)&&s.colliders.every(c=>!c),'closed')
  him.eye.copy(hit.p).addScaledVector(dir,-1).setY(b.base+5*H+1.7)
  step(120)
  const again=[...arena.indoors.storeys].find(a=>a.b===b&&a.f===5)
  assert.ok(again.gone?.size===gone&&Math.abs(again.parts.length-drawn)<3)
  assert.ok(again.colliders[0]&&!again.shell.some(a=>a.drawn===again.made.parts[k]))
})
