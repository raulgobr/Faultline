import test from 'node:test'
import assert from 'node:assert/strict'
import {quat,vec} from '../src/game/common.js'
import {Response} from '../src/game/response.js'
import {advanceMissiles} from '../src/game/missiles.js'
import {buildMissile} from '../src/game/fighter-model.js'
import {CUTTER,FREIGHTER,harbour,moveTo} from './helpers/harbour.js'

// The city's forces, but none of their units comes by itself.
function siege(t){
  const game=harbour(t),{arena,player}=game,response=arena.response=new Response(arena,player)
  response.dispatch=Infinity
  player.arrival=0
  return {...game,response}
}
const missile=(response,p,v)=>response.missiles.push(
  Object.assign(buildMissile(),{p,v,q:quat(),unit:{},age:1,burning:false,homing:false,struck:true,goal:p.clone(),via:null,lookAt:Infinity}))

test('a missile is counted once on a steered ship, and one at the far end counts too',t=>{
  const {arena,player,response,board}=siege(t),cutter=arena.boats[CUTTER],ship=arena.boats[FREIGHTER]
  const fire=p=>{
    arena.time+=1
    missile(response,p,vec(0,-20,90))
    advanceMissiles(response,1/60)
    assert.equal(response.missiles.length,0)
  }
  const beside=boat=>boat.p.clone().add(vec(4,3.6,-boat.s.z*.5-1))
  fire(beside(cutter))
  const others=1-cutter.hp/cutter.maxHp
  assert.ok(others>.1,'the same boat in other hands lost '+others)
  cutter.hp=cutter.maxHp
  board(CUTTER)
  const {craft}=player,score=arena.score.total
  fire(beside(cutter))
  const lost=1-craft.hp/craft.maxHp
  assert.ok(lost>.08&&lost<.26,'lost '+lost)
  assert.equal(arena.score.total,score)
  player.action('KeyZ',arena,{notify(){}})
  // 60 metres from the wheelhouse nothing reaches the player, but the bow burns.
  board(FREIGHTER)
  fire(vec(ship.p.x+36,ship.p.y+4,ship.p.z-5))
  assert.ok(ship.hp<ship.maxHp-1,'the bow took '+(ship.maxHp-ship.hp))
  assert.ok(ship.hp>ship.maxHp*.9)
})

test('rounds and shells of the city hit the ship and not only its wheelhouse',t=>{
  const {arena,player,response,board}=siege(t),ship=board(FREIGHTER),{craft}=player
  moveTo(ship,-60,290,0)
  arena.step(1/60,{origin:player.eye,dir:player.dir})
  const shoot=heavy=>{
    arena.time+=1
    const before=craft.hp
    response.shots.push({p:vec(ship.p.x+30,0,ship.p.z-30),v:vec(0,0,300),life:2.6,heavy,unit:{},rifle:false,dark:false})
    for(let i=0;i<12&&response.shots.length;i++)response.advanceShots(1/60)
    assert.equal(response.shots.length,0)
    return before-craft.hp
  }
  const round=shoot(false),shell=shoot(true)
  assert.ok(round>0&&shell>round*5,`round ${round}, shell ${shell}`)
  assert.ok(ship.parts.some(a=>a.mark),'a hole shows where it struck')
  assert.equal(response.hp,100,'the ship stands in for the player')
})

test('a ship that takes a bridge down raises the alarm',t=>{
  const {arena,run,board,player,response}=siege(t),ship=board(FREIGHTER)
  moveTo(ship,350,20,Math.PI/2,8)
  assert.equal(response.level,0)
  run(14,'W ShiftLeft',()=>response.targetLevel<2)
  assert.ok(response.targetLevel>=2,'only level '+response.targetLevel)
  assert.ok(arena.score.total>0)
  assert.ok(player.craft?.obj===ship)
})
