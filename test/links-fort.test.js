import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {stockGarage} from '../src/game/garage.js'
import {vec} from '../src/game/common.js'

await Physics.ready()

// The fort with its parked vehicles, and a player far away from it. Calls are only
// counted, and nobody who was called ever comes.
function fort(t){
  const news=[],arena=new Arena('free',(kind,p,size,dir,obj)=>{if(kind==='notice')news.push(obj)},false,{areas:['fort']}),player=new Player()
  t.after(()=>arena.dispose())
  player.eye.set(0,2,0)
  const r=arena.response=new Response(arena,player)
  stockGarage(arena)
  const parked=kind=>arena.garage.filter(e=>e.kind===kind&&e.obj.hp>0).map(e=>e.obj)
  const pass=seconds=>{for(let i=0;i<seconds*2;i++){arena.time+=.5;r.fort.step()}}
  // How many of each kind the wave of six stars asks for.
  const wave=()=>{
    Object.assign(r,{level:6,points:3000,coolAt:1e9,advance:1e9,dispatch:0,reserve:{},units:[]})
    const asked={}
    r.deploy=kind=>{
      asked[kind]=(asked[kind]??0)+1
      const u={kind,hp:100,p:vec()}
      r.units.push(u)
      return u
    }
    const {time}=arena
    for(let i=0;i<40;i++){arena.time+=.01;r.dispatch=0;r.reinforcements()}
    arena.time=time
    return asked
  }
  return {arena,r,news,parked,pass,wave}
}

test('tanks blown up in the fort are missing in the waves for five minutes, and nothing else is',t=>{
  const {r,news,parked,pass,wave}=fort(t),whole=wave()
  assert.ok(whole.tank===3&&whole.truck===2&&whole.helicopter===3&&whole.fighter===2,JSON.stringify(whole))
  const tanks=parked('tank')
  assert.equal(tanks.length,7)
  r.damage(tanks[0],tanks[0].p.clone(),1e5)
  assert.deepEqual(wave(),{...whole,tank:2})
  for(const u of tanks.slice(1,4))r.damage(u,u.p.clone(),1e5)
  assert.equal(wave().tank,1)
  pass(4)
  assert.deepEqual(news.filter(a=>a.text==='Fort Calder weakened').map(a=>a.sub),['Fewer tanks for 5 minutes'])
  pass(200)
  assert.equal(wave().tank,1)
  pass(110)
  assert.deepEqual(wave(),whole)
})
test('one attack makes one piece of news, and with everything gone no helicopter and no jet comes',t=>{
  const {arena,r,news,parked,pass,wave}=fort(t)
  for(const u of parked('truck').slice(0,3))r.damage(u,u.p.clone(),1e5)
  // Aircraft stand in the hangar, which this city does not have. Their end is the same.
  for(let i=0;i<6;i++)r.fort.lose({kind:'helicopter',p:vec(-657,1,-416)})
  for(let i=0;i<2;i++)r.fort.lose({kind:'fighter',p:vec(-755,1,-525)})
  pass(8)
  assert.deepEqual(news.map(a=>a.sub),['Fewer trucks, helicopters and jets for 5 minutes'])
  const now=wave()
  assert.ok(!now.helicopter&&!now.fighter&&!now.truck&&now.tank===3&&now.patrol===2,JSON.stringify(now))
  assert.ok(arena.garage.length>0)
})
test('a tank that the player lost in the city, or a patrol car, costs the army nothing',t=>{
  const {r,pass,news}=fort(t)
  r.fort.lose({kind:'tank',p:vec(30,1,30)})
  r.fort.lose({kind:'patrol',p:vec(-680,1,-252)})
  pass(5)
  assert.equal(r.fort.short('tank'),0)
  assert.equal(news.length,0)
})
