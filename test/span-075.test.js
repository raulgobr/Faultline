import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize,halfExtent} from '../src/game/physics.js'
import {Score} from '../src/game/score.js'
import {createBridge} from '../src/game/bridge-model.js'
import {roads} from '../src/game/harbor.js'
import {TOOLS,UP,vec,seeded} from '../src/game/common.js'
import {WATER} from '../src/game/world.js'

await Physics.ready()
const down=vec(0,-1)
// Exercise the usual shot, contact and water paths without a populated city.
function span(t,k=0){
  const b=createBridge(k,roads[k]),events=[]
  const a=Object.assign(Object.create(Arena.prototype),{
    physics:new Physics(),score:new Score(),city:{expanded:true,towers:[],props:[],fixed:[]},bridges:[b],
    lamps:[],cars:[],trafficGrid:{update(){}},objects:[],active:new Set(),rubble:new Set(),
    changed:new Set(),ruins:[],ruinOwners:new Set(),settling:new Set(),falling:[],revision:0,ruinRevision:0,
    projectiles:[],salvos:0,strikes:[],wells:[],meteors:[],cooldowns:TOOLS.map(()=>0),
    cutDelay:0,heat:0,overheat:0,held:null,random:seeded(0x24ad7),time:0,
    emit(kind,p,size){if(kind==='splash')events.push({p,size})}
  })
  t.after(()=>a.dispose())
  a.setupColliders()
  return {a,b,events}
}
function sweep(a,d,i){
  const cell=d.cells[2*Math.min(3,Math.floor(i/6))]
  a.step(stepSize,{origin:cell.p.clone().setY(3),dir:down,weapon:1,fire:i<=18&&i%6===0})
}
test('SPA-01 four lane cuts leave the surviving road pieces resting on the pier',t=>{
  const {a,b}=span(t)
  const d=b.pylons[0].deck,base=d.pylon.footing
  const p=d.cells[3].p.clone().setY(2),top=base.p.y+base.s.y*.5
  for(let i=0;i<180;i++){
    sweep(a,d,i)
    const hit=a.physics.ray(p,down,4)
    assert.ok(hit?.obj.role==='deck'&&hit.p.y>top)
    if(d.standing){
      assert.ok(hit.obj===d&&Math.abs(hit.p.y-.12)<.001)
      assert.ok(Math.abs(d.p.y+d.hulls[0].p.y-d.hulls[0].s.y*.5-top)<.001)
    }else assert.ok(hit.obj.fragment&&hit.obj.body?.isDynamic())
  }
  assert.ok(!d.standing&&base.standing&&!b.roadOpen)
  assert.equal(a.score.counts.bridge,1)
  assert.equal(b.drops.size,4)
  for(const slab of b.drops){
    const floor=slab.p.y-halfExtent(slab.s,slab.q,UP)
    assert.ok(Math.abs(floor-top)<.025)
    assert.ok(slab.visible&&!slab.splashed)
  }
})

// Independently sample every cable link in each nearby tilted panel's frame.
// Include the thin topping on the pier and ignore the rail socket itself.
function penetration(wire,b){
  const p=vec(),q=vec()
  let deepest=0
  for(const tail of wire.tails)for(let i=1;i<tail.points.length;i++){
    const a=tail.points[i-1],end=tail.points[i]
    if(Math.min(a.y,end.y)>2||Math.max(a.y,end.y)<-5)continue
    for(const d of b.deck){
      if(!d.standing||a.distanceToSquared(d.p)>(d.radius+tail.rest+2)**2)continue
      const inv=d.q.clone().invert()
      p.subVectors(a,d.p).applyQuaternion(inv)
      q.subVectors(end,d.p).applyQuaternion(inv)
      const n=Math.ceil(p.distanceTo(q)*5)||1
      for(const h of d.hulls){
        if(h.s.x<3)continue
        for(let j=0;j<=n;j++){
          const x=p.x+(q.x-p.x)*j/n-h.p.x
          const y=p.y+(q.y-p.y)*j/n-h.p.y
          const z=p.z+(q.z-p.z)*j/n-h.p.z
          deepest=Math.max(deepest,Math.min(h.s.x*.5-Math.abs(x),h.s.y*.5-Math.abs(y),h.s.z*.5-Math.abs(z)))
        }
      }
    }
  }
  return deepest
}
for(const [k,side] of [[0,0],[0,1],[1,1],[3,0]]){
  test('SPA-02 cut cable respects standing roadway on bridge '+k+', side '+side,t=>{
    const {a,b,events}=span(t,k)
    const wire=b.deck[14].stays[side],dir=vec(side?-1:1).applyQuaternion(b.q)
    const origin=wire.p.clone().addScaledVector(dir,-4)
    assert.ok(a.physics.ray(origin,dir,6)?.obj===wire)
    let deepest=0
    for(let i=0;i<425;i++){
      a.step(stepSize,{origin,dir,weapon:1,fire:i===0})
      if(!wire.visible)break
      deepest=Math.max(deepest,penetration(wire,b))
    }
    assert.ok(deepest<=.05,'maximum intrusion '+deepest+' m')
    assert.ok(!wire.visible&&!wire.standing&&b.roadOpen)
    assert.equal(events.length,1)
    assert.ok(events[0].p.y===WATER&&events[0].size<1)
  })
}
test('SPA-02 a released socket can still fall into a cut shoulder',t=>{
  const {a,b}=span(t)
  const d=b.deck[12],wire=d.stays[1],origin=d.cells[6].p.clone().setY(4)
  for(let i=0;i<135;i++)a.step(stepSize,{origin,dir:down,weapon:1,fire:i===0})
  assert.ok(d.standing&&!d.cells[6].alive&&wire.tails[1].points[0].y<WATER)
})
for(const impulse of [false,true]){
  test('SPA-03 first wetted girder makes one splash and the highest rail sinks before retirement, '+(impulse?'Impulse':'cutter'),t=>{
    const {a,b,events}=span(t),d=b.deck[impulse?14:12],seen=new Set()
    const origin=d.p.clone().setY(9)
    for(let i=0;i<180;i++){
      if(impulse)a.step(stepSize,{origin,dir:down,weapon:0,fire:i===0})
      else sweep(a,d,i)
      for(const u of b.drops)if(u.role==='deck')seen.add(u)
      for(const u of seen){
        let low=Infinity,high=-Infinity
        for(const h of u.hulls){
          const y=h.p.clone().applyQuaternion(u.q).y+u.p.y
          const radius=halfExtent(h.s,u.q.clone().multiply(h.q),UP)
          low=Math.min(low,y-radius)
          high=Math.max(high,y+radius)
        }
        if(low<WATER)assert.ok(u.splashed)
        if(!u.visible)assert.ok(high<WATER&&!u.collider)
      }
    }
    assert.equal(seen.size,impulse?2:1)
    assert.ok([...seen].every(u=>!u.visible&&u.splashed))
    const primary=events.filter(e=>e.size>5)
    assert.equal(primary.length,seen.size)
    assert.ok(primary.every(e=>e.p.y===WATER))
  })
}
