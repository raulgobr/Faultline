import test from 'node:test'
import assert from 'node:assert/strict'
import {guest,caller,FEET} from './helpers/visitor.js'
import {isPane,windowRow} from '../src/game/window-holes.js'
import {breakTile} from '../src/game/structure.js'
import {H,SHOT_OUT,vec} from '../src/game/common.js'

const sides=[vec(0,0,1),vec(1,0,0),vec(0,0,-1),vec(-1,0,0)]
// The pane of a bay on one side of the house, and the middle of one of its windows.
function paneOf(b,row,p,out){
  const reach=a=>Math.abs((a.p.x-p.x)*out.z)+Math.abs((a.p.z-p.z)*out.x)
  const faces=a=>out.x?a.p.x*out.x>(b.x+out.x*(b.w/2-.6))*out.x:a.p.z*out.z>(b.z+out.z*(b.d/2-.6))*out.z
  let best=null
  for(const tile of row.tiles)for(const a of tile.parts)if(isPane(a)&&faces(a)&&(!best||reach(a)<reach(best.a)))best={a,tile}
  return best
}
function shootOut(arena,b,a){
  a.glassEdge=SHOT_OUT
  b.boreRevision=(b.boreRevision||0)+1
  arena.changed.add(b)
}
// Runs at the wall from inside and jumps. Returns how far he got outside.
function leap(him,b,at,out){
  him.look(at.x+out.x*20,at.z+out.z*20)
  him.keys.add('KeyW')
  let far=-Infinity,jumped=false
  for(let i=0;i<110;i++){
    const left=out.x?(at.x-him.eye.x)*out.x:(at.z-him.eye.z)*out.z
    if(!jumped&&left<1.5){him.player.velocity.y=9;jumped=true}
    him.tick()
    far=Math.max(far,out.x?(him.eye.x-at.x)*out.x:(him.eye.z-at.z)*out.z)
  }
  return far
}

// One building for every kind of front: glass, grid, stone, piers, deco, steel
// and brick.
for(const index of [13,27,14,34,33,15,26])test(`house ${index}: a window without its glass is a way out, a whole one is not`,t=>{
  const {arena,b,him,room}=guest(index,1)
  t.after(()=>arena.dispose())
  const side=room.windows[0],out=sides[side],{a}=paneOf(b,b.rows[1],him.eye,out)
  // Ribs of the front stand before some windows, so try them one by one.
  const {count}=windowRow(b,1),along=vec(out.z,0,out.x)
  const windows=Array.from({length:count},(_,i)=>a.p.clone().addScaledVector(along,a.s.x*((i+.5)/count-.5)))
  const best=()=>Math.max(...windows.map(at=>{
    him.eye.set(at.x-out.x*2,b.base+H+FEET+.05,at.z-out.z*2)
    him.player.velocity.set(0,0,0)
    him.stand(12)
    return leap(him,b,at,out)
  }))
  assert.ok(best()<0,'the glass holds him back')
  shootOut(arena,b,a)
  assert.ok(best()>2,'out through the window')
})

test('a hole in the front leads into the rooms behind it',t=>{
  const {arena,b,plan,him}=caller(26)
  t.after(()=>arena.dispose())
  const {door}=plan,row=b.rows[0]
  // Two bays away from the entrance, on the same side.
  const aside=vec(door.dir.z,0,door.dir.x),way=[-1,1].map(s=>door.p.clone().addScaledVector(aside,s*10.4))
    .find(p=>Math.abs(p.x-b.x)<b.w/2-1&&Math.abs(p.z-b.z)<b.d/2-1||Math.abs((p.x-b.x)*aside.x)<b.w/2-2&&Math.abs((p.z-b.z)*aside.z)<b.d/2-2)
  const {tile}=paneOf(b,row,way,door.dir)
  breakTile(row,tile)
  arena.wound(b,[tile],way,'cut')
  // On the pavement, inside the row of lamps and trees.
  const from=tile.p.clone().addScaledVector(door.dir,4.9)
  him.eye.set(from.x,b.base+FEET+.05,from.z)
  him.awake=true
  him.stand(150)
  assert.ok(!arena.inside)
  assert.ok(him.to(tile.p.x-door.dir.x*.6,tile.p.z-door.dir.z*.6,.6),'over the rubble and in')
  him.stand(40)
  assert.ok(arena.inside?.tower===b&&arena.inside.floor===0,'inside')
  assert.ok([...arena.indoors.storeys].some(s=>s.b===b&&s.f===0&&s.goods),'the rooms are there')
})

test('flies through the rooms and out of a hole on an upper floor',t=>{
  const {arena,b,him,room}=guest(26,4)
  t.after(()=>arena.dispose())
  const out=sides[room.windows[0]],{tile}=paneOf(b,b.rows[4],him.eye,out)
  breakTile(b.rows[4],tile)
  arena.wound(b,[tile],tile.p.clone().addScaledVector(out,2),'cut')
  him.player.flying=him.awake=true
  him.stand(150)
  const height=him.eye.y
  assert.ok(Math.abs(height-(b.base+4*H+FEET))<.6,'hovers in the room')
  assert.equal(arena.inside?.floor,4)
  assert.ok(him.to(tile.p.x+out.x*12,tile.p.z+out.z*12,1.5),'out')
  assert.ok(Math.abs(him.eye.y-height)<1.5&&!arena.inside)
  assert.ok(him.to(room.x0+(room.x1-room.x0)/2,room.z0+(room.z1-room.z0)/2,1.2),'and in again')
  him.stand(3)
  assert.equal(arena.inside?.floor,4)
})
