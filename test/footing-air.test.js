import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {UP,vec} from '../src/game/common.js'
import {flightEnvelope} from '../src/game/flight.js'
import {PEAKS,ceilingOver} from '../src/game/pilot-air-tools.js'
import {groundGrid,heightAt} from '../src/game/terrain.js'
import {above,inCountry} from '../src/game/terrain-contact.js'
import {flightRun} from './helpers/flight.js'
import {slope} from './helpers/hills.js'

const upright=u=>UP.clone().applyQuaternion(u.q).y
// The steepest face that rises in front of a place, and the way towards it.
function wall(){
  const s=slope(40,54,{low:60,high:170,up:40,down:12})
  return {s,yaw:Math.atan2(-s.way.x,-s.way.z)}
}

test('a helicopter settles on a slope, stands there without its pilot and takes off again',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,93.4]),s=slope(6,11,{up:14,down:14,low:20})
  const craft=run.launch(u,vec(s.x,s.y+24,s.z),0)
  run.hold('KeyC')
  run.step(10)
  assert.ok(craft.flight.down&&craft.hp>craft.maxHp*.9,'did not touch down softly, '+craft.hp.toFixed(0)+' left')
  assert.ok(above(u.p)<3&&upright(u)>.93,above(u.p).toFixed(1)+' m over the meadow, upright '+upright(u).toFixed(2))
  const at=u.p.clone()
  run.hold()
  run.step(4)
  assert.ok(u.p.distanceTo(at)<.8,'slid '+u.p.distanceTo(at).toFixed(1)+' m')
  run.hold('Space')
  run.step(5)
  assert.ok(above(u.p)>10,'rose '+above(u.p).toFixed(1)+' m')
})

test('no aircraft flies into a mountain and out of the other side',t=>{
  const run=flightRun(t),{player}=run,{s,yaw}=wall(),u=run.find('helicopter',[28,93.4])
  const craft=run.launch(u,vec(s.x-s.way.x*60,s.y+6,s.z-s.way.z*60),yaw,38)
  run.hold('KeyW','ShiftLeft')
  let deep=0
  run.step(6,()=>{
    deep=Math.max(deep,-above(u.p))
    return player.craft===craft
  })
  assert.ok(deep<1,'it was '+deep.toFixed(1)+' m inside the mountain')
  assert.ok(player.craft!==craft||craft.hp<craft.maxHp||above(u.p)>1,'nothing happened at the wall')
})

test('helicopters and jets that hunt the player keep above the mountains',t=>{
  const arena=new Arena('free',(...a)=>arena.crowd?.event(...a),false,{areas:['pinewood']}),player=new Player()
  t.after(()=>arena.dispose())
  const response=arena.response=new Response(arena,player)
  arena.crowd=new Crowd(arena)
  const x=-60,z=-1800,low={}
  player.eye.set(x,heightAt(x,z)+1.67,z)
  player.flying=false
  player.grounded=true
  arena.rules={stars:6}
  for(let i=0;i<1500;i++){
    response.hp=100
    arena.step(1/60,{origin:player.eye,dir:player.dir,weapon:0,fire:false,rate:1})
    arena.crowd.step(1/60,player.eye,player)
    for(const u of response.units)if((u.kind==='helicopter'||u.kind==='fighter')&&!u.failing&&inCountry(u.p.x,u.p.z))
      low[u.kind]=Math.min(low[u.kind]??1e9,above(u.p))
  }
  assert.ok('helicopter' in low&&'fighter' in low,'only '+Object.keys(low).join(', ')+' came')
  assert.ok(low.helicopter>12&&low.fighter>20,'as low as '+low.helicopter.toFixed(0)+' and '+low.fighter.toFixed(0)+' m')
  // Towards a wall they have to climb before they may go on.
  const {s}=wall(),ahead=flightEnvelope(arena,s.x-s.way.x*50,s.z-s.way.z*50,s.way.x,s.way.z,90,s.y)
  assert.ok(ahead.floor>s.y+30,'floor '+ahead.floor.toFixed(0)+' at a wall of '+s.y.toFixed(0))
})

test('there is room to fly over the highest mountain',t=>{
  const grid=groundGrid(),{heights,wide,cell,left,top}=grid
  let best=0
  for(let i=1;i<heights.length;i++)if(heights[i]>heights[best])best=i
  const x=left+best%wide*cell,z=top+Math.floor(best/wide)*cell,y=heightAt(x,z)
  assert.ok(y<PEAKS&&ceilingOver(z)>y+120,'a summit of '+y.toFixed(0)+' m')
  const arena=new Arena('free',()=>{},false,{areas:[]}),player=new Player(),keys=new Set(['Space'])
  t.after(()=>arena.dispose())
  player.eye.set(x,y+1.67,z)
  player.flying=true
  for(let i=0;i<240;i++)player.move(1/60,{held:k=>keys.has(k),stickX:0,stickY:0,consumeFire:()=>false},arena)
  assert.ok(player.eye.y>y+40,'only '+(player.eye.y-y).toFixed(0)+' m over the summit')
})
