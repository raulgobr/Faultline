import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,rot} from '../src/game/common.js'
import {Physics} from '../src/game/physics.js'
import {Craters} from '../src/game/craters.js'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {deposit,settleRuins} from '../src/game/ruins.js'
import {ruinParts} from '../src/game/ruin-model.js'
import {destination} from '../src/game/navigation.js'
import {fallImpact} from '../src/game/structure.js'

await Physics.ready()
const down=vec(0,-1)
function scene(t){
  const a={physics:new Physics(),city:{towers:[]},time:0,ruinOwners:new Set(),ruins:[],ruinRevision:0,settling:new Set()}
  t.after(()=>a.physics.dispose())
  a.craters=new Craters(a)
  return a
}
function settle(a){
  for(let n=0;n<40;n++){
    a.time+=.125
    settleRuins(a)
    if(!a.settling.size)return
  }
  assert.fail('Rubble did not finish settling')
}
const ray=(a,x,z=0)=>a.physics.ray(vec(x,12,z),down,40)
function grip(a,x,z=0){
  const p=new Player()
  p.eye=vec(x,12,z)
  p.dir=down
  p.action('KeyQ',a,{notify(){}},{play(){}})
  return p
}

test('GRO-01 broad slabs stay within one climbing step of solid cover and grapple rays',t=>{
  const a=scene(t)
  for(const [i,volume] of [4,35,120,795].entries()){
    const pile=deposit(a,vec(0,0,i*35),volume)
    settle(a)
    const plates=ruinParts(pile).filter(b=>b.plate)
    let visible=0
    assert.ok(plates.length>0)
    for(const b of plates){
      // Probe the corners as well as intermediate points where the
      // tilted concrete intersects the vertical face of a lower tread.
      for(let j=-5;j<=5;j++)for(let k=-4;k<=4;k++){
        const point=vec(b.s.x*j*.1,b.s.y*.5,b.s.z*k*.125).applyQuaternion(b.q).add(b.p)
        const {x,y,z}=point
        const hit=ray(a,x,z)
        assert.ok(hit.obj===pile)
        assert.ok(y-hit.p.y<.38)
        if(y>hit.p.y)visible++
        if(j===0&&k===0){
          const cover=a.physics.responseRay(vec(x,12,z),down,40)
          assert.ok(cover.obj===pile&&Math.abs(cover.p.y-hit.p.y)<.001)
          assert.ok(Math.abs(grip(a,x,z).tether.y-hit.p.y)<.001)
        }
      }
    }
    // Keep broad surfaces exposed instead of satisfying the bound by
    // hiding every plate beneath a terrace.
    assert.ok(visible>plates.length*15)
    assert.ok(pile.colliders.length===pile.steps.length)
  }
})

test('GRO-02 a grapple follows the crest through undercuts and releases if buried',t=>{
  const a=scene(t)
  const pile=deposit(a,vec(8.5),120)
  settle(a)
  const hook=grip(a,8.5),road=grip(a,0),far=grip(a,-55)
  for(let i=0;i<3;i++){
    assert.ok(a.craters.hit(ray(a,0).p,17))
    settle(a)
    for(const player of [hook,road,far])player.followAnchor(a.craters)
    assert.ok(!road.tether&&far.tether)
    assert.ok(hook.anchor?.obj===pile&&pile.fill>2)
    assert.ok(Math.abs(ray(a,8.5).p.y-hook.tether.y)<.001)
  }
  const growing=deposit(a,vec(-72),75)
  const center=grip(a,-72),shoulder=grip(a,-72+growing.s.x*.5-.17)
  settle(a)
  center.followAnchor(a.craters)
  shoulder.followAnchor(a.craters)
  assert.ok(!center.tether&&shoulder.anchor?.obj===growing)
})

test('GRO-03 the plaza plinth keeps its curved footprint before and after a side cut',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const near=(x,z,h)=>assert.ok(Math.abs(ray(a,x,z).p.y-h)<.001)
  for(const x of [22.5,33.5])for(const z of [78.5,89.5]){
    near(x,z,.22)
    const landing=destination(a,x,z,'street')
    assert.ok(!landing.adjusted&&Math.abs(landing.p.y-1.955)<.001)
  }
  near(28,89.5,.61)
  assert.ok(a.craters.hit(vec(35.5,.22,84),13,false))
  near(22.5,89.5,.22)
  near(28,89.5,.61)
  near(33,84,a.craters.heightAt(33,84))
  assert.ok(ray(a,33,84).p.y<.22)
  // Two nodes on the same impacted patch, one in the drum and one
  // outside its twelve-sided perimeter but inside its bounding box.
  const patch=[...a.craters.patches.values()].find(p=>p.x===32&&p.z===80)
  assert.ok(Math.abs(patch.base[4*17+1]-.61)<.001)
  assert.ok(Math.abs(patch.base[8*17+1]-.22)<.001)
  assert.ok(a.physics.targets.size+1===a.physics.scene.colliders.len())
})

test('GRO-04 adjacent impacts on the wall of a capped crater each cut fresh ground',t=>{
  const depths=[]
  for(const x of [14.24,14.28]){
    const a=scene(t),f=a.craters
    for(let i=0;i<12;i++)f.hit(ray(a,0).p,17)
    const size=f.patches.size,sites=f.list.length,version=f.revision
    assert.ok(!f.hit(ray(a,0).p,17)&&size===f.patches.size&&sites===f.list.length&&version===f.revision)
    const before=ray(a,x).p
    assert.ok(f.hit(before,17))
    const after=ray(a,x).p.y
    assert.ok(before.y-after>1&&Math.abs(f.heightAt(x,0)-after)<.001)
    assert.ok(f.cellCount<=f.cellLimit&&Math.abs(ray(a,0).p.y+12)<.001)
    depths.push(after)
  }
  assert.ok(Math.abs(depths[0]-depths[1])<.05)
})

test('a narrow crater peak catches the underside of a broad span between its corners',t=>{
  const a=scene(t)
  a.craters.hit(vec(),17,true)
  function impact(bottom,x=2,z=0,w=5.2,d=4,yaw=0){
    const q=rot(0,yaw),basis=[vec(1),vec(0,1),vec(0,0,1)].map(n=>n.applyQuaternion(q))
    const h={half:vec(w,2,d),offset:vec(),y:2,
      x:w*Math.abs(basis[0].x)+d*Math.abs(basis[2].x),
      z:w*Math.abs(basis[0].z)+d*Math.abs(basis[2].z)}
    const s={p:vec(x,2+bottom,z),q,hulls:[h],frame:{low:vec(0,-2),bottom:h,basis,x:h.x,z:h.z}}
    return fallImpact(s,[],[],null,[],[],a.craters)
  }
  const peak=ray(a,7,-3).p.y
  for(const bottom of [.1,.17,peak-.002]){
    const contact=impact(bottom)
    assert.ok(contact?.at.x===7&&contact.at.z===-3)
    assert.ok(Math.abs(contact.at.y-peak)<.00001)
    assert.ok(Math.abs(bottom+contact.correction-peak)<.00001)
  }
  assert.ok(!impact(peak+.002))
  // The same vertex falls inside this beam's axis-aligned footprint,
  // but outside its rotated box. A broad-phase check alone would hit.
  assert.ok(!impact(peak-.002,6,-2,1.5,.06,-Math.PI/4))
})
