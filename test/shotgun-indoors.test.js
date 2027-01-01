import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {fireShell} from '../src/game/shotgun.js'
import {H,MAT,SHOT_OUT,vec} from '../src/game/common.js'
import {paidShots} from './helpers/shotgun.js'

await Physics.ready()
const FLOOR=5,still={stickX:0,stickY:0,held:()=>false}
const isFront=a=>a?.mat>=MAT.FACADE&&a.mat<MAT.ROOF

// A player in the middle of a furnished room with windows, five storeys up.
function room(t){
  const events=[],arena=new Arena('free',(kind,p,size,dir)=>events.push({kind,p,size,dir}))
  t.after(()=>arena.dispose())
  const b=arena.city.towers[26],player=new Player()
  const place=floorPlan(b).rooms(FLOOR).find(r=>r.use!=='corridor'&&r.windows.length)
  player.flying=false
  player.eye=vec((place.x0+place.x1)/2,b.base+FLOOR*H+1.7,(place.z0+place.z1)/2)
  arena.trafficGrid.player=player
  const run=steps=>{
    for(let i=0;i<steps;i++){
      player.move(stepSize,still,arena)
      arena.step(stepSize,{origin:player.eye,dir:player.dir,weapon:0,fire:false})
    }
  }
  run(100)
  assert.ok(arena.inside?.tower===b&&arena.inside.floor===FLOOR)
  // The first thing of a kind that a level look around the room meets.
  const find=wanted=>{
    for(let k=0;k<64;k++){
      const dir=vec(Math.cos(k*Math.PI/32),0,Math.sin(k*Math.PI/32)),hit=arena.physics.ray(player.eye,dir,20,null,true)
      if(hit?.obj===b&&wanted(hit))return {dir,hit}
    }
    assert.fail('nothing like that around the room')
  }
  const out=tile=>tile.parts.filter(a=>a.glassEdge===SHOT_OUT).length
  return {arena,b,player,events,run,find,out,shoot:paidShots(arena),eye:player.eye,row:b.rows[FLOOR]}
}

test('blasts at a partition open it and leave the bay, its floor and its windows alone',t=>{
  const {b,row,run,find,out,shoot,eye}=room(t),{dir,hit}=find(hit=>hit.fitting?.wall),{storey}=hit
  for(let n=0;n<4;n++){
    shoot(eye,dir)
    run(3)
  }
  assert.ok(storey.wreckage?.walls.size>0,'the partition is torn')
  assert.ok(hit.tile.alive&&!hit.tile.boreHits)
  assert.ok(row.tiles.every(tile=>tile.alive&&!out(tile)),'every window of the storey is whole')
  assert.ok(b.rows.length>FLOOR)
})

test('a few far pellets mark a partition without opening it',t=>{
  const {arena,find,shoot,eye}=room(t),{dir,hit}=find(hit=>hit.fitting?.wall),{storey}=hit,{ray}=arena.physics
  const marks=()=>storey.parts.filter(a=>a.mat===MAT.WOUND).length,torn=storey.wreckage?.walls.size??0
  let pellets=0
  arena.physics.ray=function(...a){const hit=ray.apply(this,a);return hit&&pellets++%3===0?{...hit,dist:hit.dist+62}:null}
  shoot(eye,dir)
  arena.physics.ray=ray
  arena.step(stepSize,{origin:eye,dir,weapon:0,fire:false})
  assert.ok(marks()>=3,marks()+' marks')
  assert.equal(storey.wreckage?.walls.size??0,torn)
})

test('blasts at furniture stay a matter of the furniture',t=>{
  const {arena,row,run,out,shoot,eye}=room(t)
  let dir=null
  // Tables and cupboards are lower than the eye.
  for(let k=0;k<64&&!dir;k++){
    const way=vec(Math.cos(k*Math.PI/32),-.4,Math.sin(k*Math.PI/32)).normalize()
    if(arena.physics.ray(eye,way,9,null,true)?.fitting?.goods)dir=way
  }
  assert.ok(dir,'nothing stands in the room')
  for(let n=0;n<3;n++){
    shoot(eye,dir)
    run(3)
  }
  assert.ok(row.tiles.every(tile=>tile.alive&&!out(tile)))
})

test('out of a room a blast takes the window and carves the plaster, and the floor stays',t=>{
  const {arena,row,find,out,shoot,eye,events}=room(t)
  const {dir,hit}=find(hit=>!hit.fitting&&isFront(hit.part)),{tile}=hit
  shoot(eye,dir)
  assert.ok(out(tile)>0&&row.tiles.filter(a=>out(a)).length<=2)
  const glass=events.find(e=>e.kind==='shatter')
  assert.ok(glass.dir.dot(dir)>.9,'the panes fall out into the street')
  // Low enough for the wall below the window.
  const low=dir.clone().setY(-.42).normalize()
  shoot(eye,low)
  const marks=tile.parts.filter(a=>a.mat===MAT.WOUND)
  for(const a of marks)assert.ok(a.p.clone().sub(hit.part.p).dot(hit.normal)>0,'marks lie on the side of the room')
  for(let n=0;n<2;n++)shoot(eye,dir)
  assert.ok(tile.alive,'nobody shoots the floor away from under his feet so soon')
})

test('one stray pellet does not empty the windows around the corner',t=>{
  const events=[],arena=new Arena('free',(kind,p)=>events.push({kind,p}))
  t.after(()=>arena.dispose())
  const b=arena.city.towers.find(a=>a.rows[3]?.tiles[0].parts.filter(isFront).length>1)
  const row=b.rows[3],tile=row.tiles[0],[near,...others]=tile.parts.filter(isFront)
  const outward=vec(0,0,1).applyQuaternion(near.q),origin=near.p.clone().addScaledVector(outward,3)
  fireShell(arena,origin,outward.clone().negate())
  assert.equal(near.glassEdge,SHOT_OUT)
  for(const a of others)assert.ok(a.glassEdge!==SHOT_OUT,'the front around the corner keeps its glass')
})
