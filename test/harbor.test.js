import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,rot,UP,PITCH} from '../src/game/common.js'
import {NORTH,CENTRAL,WATER,landAt,onNorthbank,waterPoint} from '../src/game/world.js'
import {createBridge} from '../src/game/bridge-model.js'
import {roads} from '../src/game/harbor.js'
import {drive} from '../src/game/traffic.js'
import {bridgeClearance,nextJunction,streetAt} from '../src/game/road-course.js'
import {flightEnvelope} from '../src/game/flight.js'
import {approach,streetAccess} from '../src/game/dispatch.js'
import {buildUnit} from '../src/game/fleet.js'
import {Arena} from '../src/game/arena.js'
import {advanceRound} from '../src/game/autocannon.js'
import {SurfaceHistory} from '../src/game/history-map.js'
import {BlockMap,MAP,SURFACE} from '../src/render/block-map.js'
import {Effects} from '../src/game/effects.js'
import {Crowd} from '../src/game/crowd.js'
import {pavement,approachCrossing} from '../src/game/crowd-routing.js'

const down=vec(0,-1,0)
const onCrossing=(bridge,sign,z)=>({
  bridge,p:vec(PITCH-1.82*sign,.845,z),q:rot(0,sign<0?0:Math.PI),s:vec(2,1.62,4.56),
  street:streetAt(0,1),axis:0,sign,kind:'car',serial:83,velocity:10,speed:10,peers:[],
  body:{setNextKinematicRotation(){},setNextKinematicTranslation(){}}
})

test('the north crossing skips phantom junctions and cars reach both banks under their own steering',()=>{
  const b=createBridge(0,56)
  for(const sign of [-1,1]){
    const c=onCrossing(b,sign,sign<0?-217:-511)
    assert.equal(nextJunction(c,c.p.z*sign),sign<0?224:-504)
    let crossed=false
    for(let i=0;i<60*66;i++){
      assert.ok(!drive(c,1/60,i/60))
      if(c.p.z<-236&&c.p.z>-462){
        assert.ok(b.surfaceAt(c.p)!==null)
        assert.ok(c.p.y>.9&&Math.abs(c.q.length()-1)<1e-5)
        assert.equal(nextJunction(c,c.p.z*sign),sign<0?504:-224)
      }
      if(sign<0?onNorthbank(c.p.x,c.p.z,2):landAt(c.p.x,c.p.z,2)===CENTRAL){crossed=true;break}
    }
    assert.ok(crossed)
  }
})
test('a queued car stops before a lost panel and the upstream lane stays navigable',()=>{
  const b=createBridge(0,56)
  const c=onCrossing(b,-1,-320)
  const hole=b.deck[14]
  // Take just the two halves under the northern lane.
  hole.cells[4].alive=hole.cells[5].alive=false
  b.revision++
  assert.ok(bridgeClearance(c)>12&&bridgeClearance(c)<33)
  for(let n=0;n<370;n++)assert.ok(!drive(c,1/60,n/60))
  assert.ok(c.velocity<.1&&c.p.z-c.s.z*.5> -hole.start)
  const opposite=onCrossing(b,1,hole.p.z)
  assert.ok(bridgeClearance(opposite)>20)
  c.p.z=hole.p.z
  assert.ok(drive(c,1/60,6.2))
})
test('Northbank emergencies and offshore reports use approaches on the correct shore',()=>{
  for(const [x,z,place] of [[28,-532,NORTH],[196,-588,NORTH],[-84,-700,NORTH],
    [56,-423,NORTH],[56,-250,CENTRAL],[370,-56,CENTRAL],[-450,56,CENTRAL]]){
    const target=vec(x,3,z)
    const arena={objects:[],time:0}
    assert.ok(streetAccess(arena,target).open>0)
    for(const kind of ['engine','patrol','tank','apc']){
      const u=buildUnit(kind)
      assert.ok(approach(arena,u,target,2))
      for(const q of [u.p,u.route.goal,u.route.start])assert.ok(landAt(q.x,q.z)===place)
    }
  }
})
test('pilots anticipate cable fans on every span and can descend after the supports disappear',()=>{
  for(const k of [0,1,3]){
    const b=createBridge(k,roads[k]),arena={city:{towers:[]},bridges:[b]}
    const p=b.pylons[0].footing.p
    const blocked=flightEnvelope(arena,p.x,p.z,1,0,20,34)
    assert.ok(blocked.floor>=58&&blocked.speed===0&&blocked.stop===0)
    for(const m of b.pylons)for(const leg of m.legs)leg.standing=false
    assert.equal(flightEnvelope(arena,p.x,p.z).floor,16)
  }
})
test('water reflects each bridge without its lost panels and with every pier leg at its own height',()=>{
  const bridges=[0,1,3].map(k=>createBridge(k,roads[k])),map=new BlockMap()
  const arena={city:{towers:[],fixed:[]},bridges,revision:1}
  // The map holds the north crossing and the near end of the other two.
  const inside=p=>p.x>MAP.left+8&&p.x<MAP.left+MAP.width-8&&p.z>MAP.top+8&&p.z<MAP.top+MAP.depth-8
  const cell=p=>2*((Math.floor(p.z)-MAP.top)*MAP.width+Math.floor(p.x)-MAP.left)
  const height=p=>map.levels[0][cell(p)]
  const lies=(u,kind)=>map.facade[cell(u.p)]>>>24===kind&&(kind===SURFACE.WATER?height(u.p)<0:height(u.p)===0)
  const panels=bridges.map(b=>b.deck.filter(u=>inside(u.p)))
  map.update(arena)
  assert.equal(panels[0].length,30)
  assert.ok(panels.every(list=>list.length&&list.every(u=>lies(u,SURFACE.DECK))))
  bridges.forEach((b,k)=>{
    const lost=panels[k].at(k?0:14)
    lost.standing=false
    b.revision++
    assert.equal(map.update(arena).length,1)
    assert.ok(lies(lost,SURFACE.WATER))
    for(const list of panels)for(const u of list)assert.ok(lies(u,u.standing?SURFACE.DECK:SURFACE.WATER))
  })
  const [north]=bridges,[left,right]=north.pylons[0].legs,full=height(left.p)
  assert.ok(full>45&&height(right.p)===full)
  right.top=16
  north.revision++
  map.update(arena)
  assert.ok(height(right.p)===16&&height(left.p)===full)
  right.standing=false
  north.revision++
  map.update(arena)
  assert.ok(height(right.p)<=0&&height(left.p)===full)
})
test('water impacts land on the swept path, with no solid land hit or airborne explosion',()=>{
  const origin=vec(3,5,-325)
  assert.ok(!waterPoint(origin,UP,100)&&!waterPoint(origin,down,8))
  assert.ok(!waterPoint(vec(23,5,-511),down,40))
  assert.ok(waterPoint(origin,vec(.6,-.8,0),25).distanceTo(vec(9.45,WATER,-325))<1e-5)
  const impacts=[]
  const a={physics:{ray:()=>null},city:{expanded:true},emit:(k,p)=>impacts.push([k,p.y]),
    strikes:[],meteors:[],wells:[],bridges:[],time:3,heat:0,shock(){},projectiles:[]}
  for(const kind of ['impulse','meteor','auto']){
    const shot={kind,p:vec(3,-2,-325),v:vec(2,-250,0),life:2}
    if(kind==='auto')assert.ok(!advanceRound(a,shot,1/60))
    else{
      a.projectiles.push(shot)
      Arena.prototype.advanceShots.call(a,1/60)
      assert.equal(a.projectiles.length,0)
    }
  }
  assert.equal(impacts.filter(([k,y])=>k==='splash'&&y===WATER).length,3)
  assert.ok(!impacts.some(([k])=>k==='blast'||k==='fire'))
})
test('water wakes merge and dissipate without a permanent layer of surface dust',()=>{
  const fx=new Effects(),eye=vec(33,6,-319)
  const arena={time:0,physics:{},projectiles:[],wells:[],falling:[],objects:[],detail:1}
  for(let i=0;i<28;i++)fx.emit('splash',vec(45,WATER,-270-i*6),8,eye)
  assert.ok(fx.foam.length<=8&&fx.foam.length>0&&fx.chips.length>0)
  assert.ok(fx.sprites.every(a=>a.p.y<0&&a.spray))
  for(let i=0;i<310;i++){
    arena.time+=1/60
    fx.step(1/60,arena)
    if(i===1)assert.ok(fx.ripples[3]>0)
  }
  assert.ok(!fx.ripples.some(Boolean)&&!fx.foam.length&&!fx.sprites.length&&!fx.chips.length)
  assert.equal(fx.history.dust.length,0)
})
test('scorch and dust retain distinct central and northern addresses',()=>{
  const map=new SurfaceHistory(),place=vec(5,0,-594)
  map.scorch(place,4,1,0)
  map.settle({p:vec(5,1,-594),v:vec(1,1),opacity:.91,size:17,age:1,life:5})
  // A square gets its bank with its first mark, so the island has none yet.
  assert.equal(map.indexAt(5,6),-1)
  map.scorch(vec(-90,0,80),4,1,0)
  const i=map.indexAt(5,6),j=map.indexAt(5,-594)
  assert.ok(map.data[j]>0&&map.data[j+1]>0&&map.data[i]===0&&map.data[i+1]===0)
})
test('all starting walkers are on their own shore, including both clear promenade loops',()=>{
  const arena={city:{expanded:true,towers:[],props:[]},cars:[],ruins:[],response:{units:[]}}
  const c=new Crowd(arena)
  const north=c.people.filter(a=>onNorthbank(a.p.x,a.p.z))
  assert.equal(c.people.length,1040)
  assert.equal(north.length,240)
  assert.equal(c.maxPeople,1200)
  assert.equal(c.evacuationLimit,1168)
  for(const sign of [-1,1]){
    const walking=north.filter(a=>a.from.block.quay&&(a.p.x-PITCH)*sign>0)
    assert.equal(walking.length,12)
    for(const a of walking)assert.equal(pavement(a.p.x,a.p.z),.22)
  }
  for(const n of c.nodes)for(const other of n.links){
    assert.ok(other.links.includes(n))
    assert.ok(n.p.x===other.p.x||n.p.z===other.p.z)
    assert.ok(landAt(n.p.x,n.p.z)===landAt(other.p.x,other.p.z))
  }
})
test('a pedestrian in the second row has a chance to take the signal',()=>{
  const a={from:{p:vec(-10.74,.22,10.74)},dest:{p:vec(10.74,.22,10.74)},p:vec(-8.68,.22,9.05),lane:0}
  approachCrossing(a,2,vec(),1.42)
  assert.ok(!a.crossing)
  approachCrossing(a,10,vec(),1.42)
  assert.ok(a.crossing)
})

