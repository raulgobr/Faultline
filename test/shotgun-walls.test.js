import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {LOAD,fireShell} from '../src/game/shotgun.js'
import {SHEET,bite,solidWall} from '../src/game/wall-bite.js'
import {MAT,vec} from '../src/game/common.js'

await Physics.ready()
const SOLID=1024,PANE=2048
const isFront=a=>a?.mat>=MAT.FACADE&&a.mat<MAT.ROOF

function city(t){
  const arena=new Arena('free',()=>{})
  t.after(()=>arena.dispose())
  // What a level shot at a front meets, from left to right and at any height.
  const look=(b,y,x)=>{
    const eye=vec(b.x+x,b.base+y,b.z+b.d*.5+4),dir=vec(0,0,-1),hit=arena.physics.ray(eye,dir,9)
    return hit?.obj===b&&hit.tile&&hit.part?{eye,dir,hit,wall:solidWall(hit)}:null
  }
  const find=(heights,fits)=>{
    for(const b of arena.city.towers)for(const y of heights)for(let x=-b.w*.44;x<b.w*.44;x+=.31){
      const seen=look(b,y,x)
      if(seen?.wall&&fits(seen))return {...seen,b}
    }
    assert.fail('no such wall')
  }
  const marks=({hit})=>hit.tile.parts.filter(a=>a.mat===MAT.WOUND)
  return {arena,look,find,marks}
}

test('no mark reaches into a window, at any height of any kind of house',t=>{
  const {arena,look}=city(t),styles=new Set()
  let faces=0
  for(const b of arena.city.towers.filter((_,i)=>i%3===0))for(const y of [.8,2.1,3.4,3.9,8.3,11.2,14.9,18.05])for(let x=-b.w*.45;x<b.w*.45;x+=.73){
    const seen=look(b,y,x)
    if(!seen?.wall||!isFront(seen.hit.part))continue
    const {left,right,up,down}=seen.wall
    styles.add((b.residential?'brick':b.style)+(y<4?' street':''))
    faces++
    assert.ok(left>=0&&right>=0&&up>=0&&down>=0,`${b.style} ${y} ${x}`)
    // Everything between the edges is solid too, however the front is drawn.
    for(const [u,v] of [[-left,0],[right,0],[0,up],[0,-down],[-left,up],[right,-down]]){
      const near=look(b,y+v*.94,x+u*.94)
      if(near&&near.hit.part===seen.hit.part)assert.ok(near.wall,`style ${b.style} brick ${b.residential} at ${y} + ${(v*.94).toFixed(2)}, ${x.toFixed(2)} + ${(u*.94).toFixed(2)}`)
    }
  }
  assert.ok(faces>400&&styles.size>=10,`${faces} faces of ${styles.size} kinds`)
})

test('a column on the street loses its skin in a crater and is still a column',t=>{
  const {arena,find,marks}=city(t),seen=find([1.6],({hit,wall})=>hit.part.pillar&&wall.kind===SOLID&&hit.part.s.x>.6),{hit,eye,dir}=seen
  const parts=hit.tile.parts.length
  fireShell(arena,eye,dir)
  const [mark]=marks(seen)
  assert.ok(mark&&mark.param>=SOLID&&mark.param<PANE)
  assert.ok(mark.s.x>.4&&mark.s.x<=hit.part.s.x+1e-6,'as wide as the column at most')
  assert.ok(hit.tile.parts.includes(hit.part)&&hit.tile.parts.length-parts<=2)
  // The third shell brings it down. A wall goes with the first.
  fireShell(arena,eye,dir)
  assert.ok(hit.tile.alive)
  fireShell(arena,eye,dir)
  assert.ok(!hit.tile.alive)
})

test('sheet metal gets one hole for each pellet, a glass panel one wide break',t=>{
  const {arena,find,marks}=city(t)
  const board=find([3.45],({hit,wall})=>wall.kind===SHEET&&hit.part.s.x>2)
  fireShell(arena,board.eye,board.dir)
  const holes=marks(board)
  assert.ok(holes.length>=8&&holes.length<=LOAD&&holes.every(a=>a.s.x<.1&&a.param>=SHEET&&a.param<SOLID))
  const panel=find([23.6,27.6],({wall})=>wall.kind===PANE&&wall.down+wall.up>.6&&Math.min(wall.left,wall.right)>.4)
  fireShell(arena,panel.eye,panel.dir)
  const broken=marks(panel)
  assert.equal(broken.length,1)
  assert.ok(broken[0].s.x>.5&&broken[0].param>=PANE)
})

test('the edge of a wall cuts a hole off and does not push it aside',t=>{
  const {find}=city(t)
  for(const fits of [w=>w.left<.09&&w.right>.6,w=>w.right<.09&&w.left>.6,w=>w.up<.12&&w.down>.6]){
    const {hit}=find([2.1,14.9,16.6,18.05],({hit,wall})=>isFront(hit.part)&&!(wall.kind&SHEET)&&fits(wall))
    const mark=bite(hit,solidWall(hit),1,()=>.5)
    // As the shader reads it: the low bits hold the middle of the blow.
    const part=(shift,size)=>((mark.color>>shift&15)-7)/7*size*.5
    const middle=vec(part(16,mark.s.x),part(8,mark.s.y),0).applyQuaternion(mark.q).add(mark.p).setZ(hit.p.z)
    assert.ok(middle.distanceTo(hit.p)<.07,`${middle.distanceTo(hit.p).toFixed(3)} m off`)
    assert.ok(Math.min(mark.s.x,mark.s.y)>.3&&Math.max(mark.s.x,mark.s.y)<1.6)
  }
})
