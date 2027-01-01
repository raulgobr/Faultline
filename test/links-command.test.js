import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {FORWARD,vec} from '../src/game/common.js'
import {Physics} from '../src/game/physics.js'
import {Response} from '../src/game/response.js'
import {createStructures} from '../src/game/steelwork.js'
import {DELAY,LATER} from '../src/game/command.js'

await Physics.ready()

// A response without a city. `posts` are the two places that guide the aircraft.
function scene({level=6,posts=true}={}){
  const part=id=>({ids:new Map([[id,{standing:true}]])}),dome={name:'Radome',...part('ball')},def={},tower={name:'Tower',def,...part('cab')}
  const news=[],arena={time:0,objects:[],city:{towers:[],flightTower:def},ruins:[],lamps:[],score:{multiplier:1},
    structures:{list:posts?[{name:'Tower',def:{},...part('cab')},dome,tower]:[]},
    physics:{ray:()=>null,attach(a){a.body={}}},crowd:{armed:[]},
    emit(kind,p,size,dir,obj){if(kind==='notice')news.push(obj.text)}}
  const player={eye:vec(0,2,0),dir:FORWARD.clone(),velocity:vec(),yaw:0,weapon:1}
  const r=arena.response=new Response(arena,player)
  Object.assign(r,{level,points:3000,coolAt:1e9,advance:1e9})
  const calls=[]
  r.deploy=kind=>{
    calls.push({kind,at:arena.time})
    const u={kind,hp:100,p:vec(0,60,0)}
    r.units.push(u)
    return u
  }
  // The first of a kind after a moment, in seconds from there.
  const wait=(kind,most=90)=>{
    const from=arena.time,n=calls.length
    while(arena.time<from+most){
      arena.time+=.1
      r.command.step()
      r.reinforcements()
      const call=calls.slice(n).find(a=>a.kind===kind)
      if(call)return call.at-from
    }
    return Infinity
  }
  const fell=s=>{[...s.ids.values()][0].standing=false;arena.time+=1;r.command.step()}
  return {arena,player,r,news,wait,fell,dome,tower,calls}
}

test('helicopters and jets come at once while radar and tower stand, and where there are none',()=>{
  for(const posts of [true,false]){
    const {r,wait,news}=scene({posts})
    const jet=wait('fighter'),helicopter=wait('helicopter')
    assert.ok(jet<3&&helicopter<18,`${jet} s and ${helicopter} s`)
    assert.equal(r.command.keen,1)
    assert.equal(news.length,0)
  }
})
test('without radar and tower aircraft take 40 seconds longer, and the cars of the police do not',()=>{
  const {wait,fell,dome,tower,news,calls}=scene()
  fell(dome)
  fell(tower)
  assert.deepEqual(news,['The control tower is silent'])
  const jet=wait('fighter')
  assert.ok(Math.abs(jet-DELAY)<3,`${jet} s`)
  assert.ok(calls.find(a=>a.kind==='patrol').at<8)
  // The rest of the wave follows closely.
  assert.ok(wait('helicopter')<6)
})
test('one of the two costs half, one lost aircraft waits again, and no place tells its end twice',()=>{
  const {arena,r,wait,fell,tower,news}=scene({level:3})
  fell(tower)
  fell(tower)
  assert.equal(news.length,1)
  const first=wait('helicopter')
  assert.ok(Math.abs(first-DELAY/2)<3,`${first} s`)
  r.units=r.units.filter(u=>u.kind!=='helicopter')
  r.reserve.helicopter=arena.time+18
  const next=wait('helicopter')
  assert.ok(Math.abs(next-18-DELAY/2)<3,`${next} s`)
})
test('a helicopter finds a hidden player from half the distance only, one in plain sight as ever',()=>{
  const {player,r,fell,dome,tower}=scene(),sees=d=>{
    r.units=[{kind:'helicopter',hp:100,p:player.eye.clone().add(vec(0,0,d))}]
    return r.sighted()
  }
  r.searching=true
  assert.ok(sees(190)&&!sees(220))
  fell(dome)
  fell(tower)
  assert.ok(!sees(190)&&!sees(110)&&sees(95))
  r.searching=false
  assert.ok(sees(190))
  r.searching=true
  r.units=[{kind:'patrol',hp:100,p:player.eye.clone().add(vec(0,0,70))}]
  assert.ok(r.sighted(),'the police still see as far')
})
test('the dome of the fort, the tower of the airport and the mast of Fernhill are the real ones, and stay down',t=>{
  const news=[],arena=new Arena('free',(kind,p,size,dir,obj)=>{if(kind==='notice')news.push(obj.text)},false,{areas:['fort','cargo','hills']})
  t.after(()=>arena.dispose())
  const player={eye:vec(0,2,0),dir:FORWARD.clone(),velocity:vec(),yaw:0,weapon:1}
  const r=arena.response=new Response(arena,player)
  arena.structures=createStructures(arena)
  const look=()=>{arena.time+=1;r.command.step()}
  look()
  assert.equal(r.command.posts.length,3)
  for(const post of r.command.posts){
    assert.ok(post.part.standing)
    arena.structures.strike(post.part,1e6,post.part.p.clone(),vec(1,0,0))
  }
  look()
  look()
  assert.deepEqual(news.filter(a=>/tower|Television/.test(a)),['The control tower is silent','Television is off the air'])
  assert.ok(r.command.lost===1&&r.command.down('mast')&&r.command.radio)
})

const NEEDLE='The Needle',TELEVISION='Television mast'
// Somebody at three stars. Both masts stand, or one of them has just fallen.
function onAir({fallen='',level=3}={}){
  const all=scene({level}),{arena,r,news}=all,masts=new Map([[NEEDLE,'mast6'],[TELEVISION,'mast8']].map(([name,id])=>[name,{name,ids:new Map([[id,{standing:true}]])}]))
  arena.structures.list.push(...masts.values())
  const pass=seconds=>{for(let i=0;i<seconds*4;i++){arena.time+=.25;r.command.step();r.updateLevel();r.search(arena.time)}}
  pass(1)
  if(fallen)for(const part of masts.get(fallen).ids.values())part.standing=false
  pass(1)
  assert.equal(news.length,fallen?1:0)
  r.coolAt=1e9
  // A chase that has just lost him.
  const lose=()=>{
    r.hadObservers=true
    r.observe=0
    pass(3)
    assert.ok(r.searching&&!r.areaReported)
  }
  return {...all,pass,lose}
}
test('without the radio of the Needle nobody hears any more where somebody who got away was seen',()=>{
  const told=onAir()
  told.lose()
  told.pass(7)
  assert.ok(told.r.command.radio&&told.r.areaReported,'as ever with the Needle')
  const {r,pass,lose}=onAir({fallen:NEEDLE})
  lose()
  pass(90)
  assert.ok(!r.command.radio&&r.searching&&!r.areaReported&&r.command.lost===0)
})
test('without the television mast each next star takes ten seconds longer, however often they report',()=>{
  const due=fallen=>{
    const {r,arena,pass}=onAir({fallen,level:2})
    Object.assign(r,{points:210,since:arena.time,starAt:arena.time})
    for(let i=0;i<4;i++){r.report(1);pass(.5)}
    return r.advance-r.since
  }
  assert.ok(Math.abs(due(TELEVISION)-due('')-LATER)<.01)
})
test('the fallen Needle never holds back the hunt for somebody who reappears, fires or is seen',()=>{
  const spot=vec(300,2,-180)
  // Reappeared, with V or from the map: word of the quarter takes six seconds as ever.
  for(const fallen of ['',NEEDLE]){
    const {r,player,pass}=onAir({fallen})
    player.vanished=true
    r.event('vanish',player.eye.clone(),3)
    pass(2)
    player.vanished=false
    player.eye.copy(spot)
    r.event('arrival',spot.clone(),3)
    r.coolAt=1e9
    pass(5)
    assert.ok(r.searching&&!r.areaReported)
    pass(2)
    assert.ok(r.areaReported&&r.lastKnown.distanceTo(spot)<60,'the mast held the search back')
  }
  const shot=onAir({fallen:NEEDLE})
  shot.lose()
  shot.player.eye.copy(spot)
  shot.r.event('auto',spot,1)
  assert.ok(!shot.r.searching&&shot.r.lastKnown.equals(spot))
  const seen=onAir({fallen:NEEDLE})
  seen.lose()
  seen.r.units.push({kind:'tank',hp:100,s:vec(3,3,7),p:seen.player.eye.clone().add(vec(40,0,0))})
  seen.pass(1)
  assert.ok(!seen.r.searching,'a tank in plain sight of him goes on searching')
})
test('the first police car comes as soon without the television mast as with it',()=>{
  const first=fallen=>{
    const {r,arena,pass,calls}=onAir({fallen,level:0})
    Object.assign(r,{points:0})
    const from=arena.time
    r.event('auto',r.player.eye.clone(),1)
    for(let i=0;i<160&&!calls.length;i++){pass(.25);r.reinforcements()}
    assert.equal(calls[0]?.kind,'patrol')
    return calls[0].at-from
  }
  assert.equal(first(TELEVISION),first(''))
})
