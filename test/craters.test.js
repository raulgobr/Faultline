import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,part,ID,MAT} from '../src/game/common.js'
import {Craters} from '../src/game/craters.js'
import {Physics} from '../src/game/physics.js'

await Physics.ready()
const down=vec(0,-1,0)
function ground(t,towers=[],limit){
  const ph=new Physics()
  t.after(()=>ph.dispose())
  const c=new Craters({physics:ph,city:{towers}},limit)
  ph.expandHarbor()
  const add=a=>c.register(a,ph.solid(a.p,a.s,{kind:'ground'},a.q))
  const ray=(x,z)=>ph.ray(vec(x,5,z),down,25)
  const verify=(x,z,expected=c.heightAt(x,z))=>{
    const r=ray(x,z)
    assert.ok(r?.obj.kind==='ground'&&expected!==null&&Math.abs(r.p.y-expected)<.00015,
      'Surface at '+x+', '+z+' measured '+r?.p.y+' instead of '+expected)
  }
  return {ph,c,add,ray,verify}
}

test('A meteor excavates both physical districts and leaves channels and bridge approaches intact',t=>{
  const {c,ph,ray,verify}=ground(t)
  verify(0,0,0)
  verify(56,-504,0)
  for(const p of [vec(56,0,-339),vec(-455,0,56),vec(455,0,-56),vec(56,0,455),vec(0,0,-235.9),vec(0,17,0),
    vec(-240,0,-139),vec(8192,0,0),vec(50,0,-9999),vec(NaN,0,-504)]){
    assert.ok(!c.hit(p,17,true))
  }
  assert.ok(c.revision===0&&c.patches.size===0)
  assert.ok(!ray(56,-347))
  const first=c.hit(vec(0,0,0),17,true)
  assert.ok(first.depth>2.5&&first.radius>8&&c.maskAt(0,0)===1)
  verify(0,0,-first.depth)
  verify(56,-504,0)
  const north=c.hit(vec(56,0,-504),17,true)
  verify(56,-504,-north.depth)
  verify(0,0,-first.depth)
  assert.ok(c.list.length===2&&c.revision===2)
  assert.ok(c.hit(vec(56,0,-467),13,false))
  verify(56,-462.02,0)
  assert.ok(!ray(56,-461.96))
  assert.ok(ph.scene.colliders.len()===ph.targets.size+1)
})

test('Render lattice, vertical queries and Rapier agree across seams and irregular raised lips',t=>{
  const {c,verify}=ground(t)
  const b=c.hit(vec(-16.42,0,15.78),17,true)
  assert.ok(c.patches.size===4)
  let rim=0
  for(const p of c.patches.values()){
    assert.ok(p.x%16===0&&p.z%16===0&&p.mask.length===289&&p.vertices.length===3*289)
    assert.ok(p.indices.length%6===0&&p.indices.length<=1536)
    for(let i=0;i<p.indices.length;i+=6){
      const k=p.indices[i]
      assert.ok(p.indices[i+1]===k+17&&p.indices[i+2]===k+1&&p.indices[i+5]===k+18)
      assert.ok(p.vertices[3*k]===p.x+k%17&&p.vertices[3*k+2]===p.z+Math.floor(k/17))
    }
    for(let i=0;i<p.mask.length;i++)if(p.vertices[i*3+1]>.08)rim++
  }
  assert.ok(rim>16)
  for(let i=-14;i<=14;i++)for(let j=-14;j<=14;j++){
    const x=-16+i*.738,z=16+j*.728
    const masking=c.maskAt(x,z),y=c.heightAt(x,z)
    assert.ok(masking>=0&&masking<=1.00001&&(masking===0)===(y===null))
    verify(x,z,y??0)
  }
  assert.ok(c.heightAt(b.x+12,b.z)===null&&c.maskAt(b.x+12,b.z)===0)
})

test('Pavement is cut into the same crater without opening a hole beneath a tower foundation',t=>{
  const {c,ph,verify,add}=ground(t,[{x:28,z:28,w:26,d:26}])
  add(part(28,.095,28,41.8,.25,41.8,0,MAT.PAVING))
  add(part(11,.41,12,2,.48,5,0,MAT.CONCRETE))
  verify(11,12,.65)
  const b=c.hit(vec(11,.65,12),17,true)
  verify(11,12,.65-b.depth)
  assert.ok(c.heightAt(10.49,11.31)<-1)
  verify(10.49,11.31)
  verify(11.77,14.01)
  verify(15.01,15.94,.22)
  assert.ok(c.heightAt(16,16)===null)
  assert.ok(!c.hit(vec(22,.22,23),17,true))
  verify(7.04,30.03,0)
  verify(7.12,30.03,.22)
  verify(48.88,38.74,.22)
  verify(48.96,38.74,0)
  const deeper=c.hit(vec(10,-1,12),17,true)
  assert.ok(deeper.depth>b.depth&&deeper.radius>b.radius)
  verify(11,12,.65-deeper.depth)
  verify(15.42,15.91,.22)
  assert.ok(ph.scene.colliders.len()===ph.targets.size+1)
})

test('A fresh crater lets a player and physical debris descend below the former floor',t=>{
  const {c,ph}=ground(t)
  const b=c.hit(vec(0,0,0),17,true)
  const eye=vec(0,1.67,0)
  assert.ok(!ph.move(eye,vec(0,-.08,0))&&eye.y<1.6)
  for(let i=0;i<36;i++)ph.move(eye,vec(0,-.17,0))
  assert.ok(Math.abs(eye.y+b.depth-1.67)<.09)
  const body={kind:'rubble',rubble:true,p:vec(0,1,0),s:vec(.53,.53,.53),q:ID}
  ph.attach(body)
  for(let i=0;i<135;i++)ph.step()
  ph.read(body)
  assert.ok(body.p.y< -2.63&&body.p.y> -3.1)
})

test('Repeated nearby impacts widen and deepen the bowl until stable limits without leaking colliders',t=>{
  const {ph,c,verify}=ground(t)
  const first=c.hit(vec(0,0,0),17,true)
  const next=c.hit(vec(2,0,-1),17,true)
  assert.ok(next.radius>first.radius&&next.depth>first.depth&&c.list.length===1)
  assert.ok(c.heightAt(9.42,0)!==null)
  for(let i=0;i<12;i++)c.hit(vec(0,0,0),17,true)
  const limit=c.list[0],revision=c.revision,count=ph.scene.colliders.len()
  assert.ok(limit.depth===12&&limit.radius===23&&c.patches.size<=16)
  verify(0,0,-12)
  for(let i=0;i<4;i++)assert.ok(!c.hit(vec(0,-12,0),17,true))
  assert.ok(c.revision===revision&&count===ph.scene.colliders.len()&&count===ph.targets.size+1)
  assert.ok(c.hit(vec(15,0,0),13,false))
  verify(0,0,-12)
  verify(15,0)
  assert.ok(c.list.length===2&&ph.scene.colliders.len()===ph.targets.size+1)
})

test('A kerb crossing a patch boundary keeps the same surface on each side',t=>{
  const {c,verify,add}=ground(t)
  add(part(22,.095,14,12,.25,28,0,MAT.PAVING))
  c.hit(vec(16,.22,14.4),17,true)
  for(const z of [11.77,12,13,13.43,14.8,15.2,16,16.54,17.92]){
    assert.ok(Math.abs(c.heightAt(15.99999,z)-c.heightAt(16.00001,z))<.0001)
    for(const x of [15.39,15.91,15.98,16,16.05,16.42,17.1])verify(x,z)
  }
  for(let i=0;i<38;i++)for(let j=0;j<20;j++){
    const x=5.28+i*.576,z=4.137+j*1.022
    verify(x,z,c.heightAt(x,z)??(x<16?0:.22))
  }
})

test('The character controller can ascend from the bowl and step across the rim onto an undamaged street',t=>{
  const {c,ph}=ground(t)
  const impact=c.hit(vec(0,0,0),17,true)
  const eye=vec(0,1.675-impact.depth,0)
  for(let i=0;i<220;i++)ph.move(eye,vec(.09,-.019,0))
  assert.ok(eye.x>impact.radius+2&&Math.abs(eye.y-1.67)<.08)
})

test('A later barrage still excavates fresh ground after 64 sites without touching unrelated patch versions',t=>{
  const {c,ph,verify}=ground(t)
  // The larger world brings a thousand fields of open country that lie elsewhere.
  const others=ph.scene.colliders.len()
  const first=c.hit(vec(0,0,0),13,false)
  for(let i=1;i<64;i++)assert.ok(c.hit(vec((i%8)*16,0,Math.floor(i/8)*16),13,false))
  assert.ok(c.list.length===64&&c.patches.size<=81)
  const count=ph.scene.colliders.len()
  assert.ok(count-others<100&&count===ph.targets.size+1)
  const patch=c.patches.values().next().value,version=patch.version
  const fresh=c.hit(vec(-89,0,32),17,true)
  assert.ok(fresh&&c.list.length===65&&patch.version===version)
  verify(-89,32,-fresh.depth)
  const next=c.hit(vec(0,0,0),17,true)
  assert.ok(next.depth>first.depth&&c.list.length===65&&patch.version===c.revision)
  verify(0,0,-next.depth)
})

test('A small terrain budget scales down satellites and retains all old sites and colliders',t=>{
  const {c,ph,verify}=ground(t,[],720)
  const first=c.hit(vec(0,0,0),13,false)
  let last
  for(let i=1;i<30;i++){
    const b=c.hit(vec((i%6)*23,0,Math.floor(i/6)*23),13,false)
    if(!b)break
    last=b
  }
  assert.ok(last&&last.radius<first.radius&&c.cellCount<=c.cellLimit)
  assert.ok(!c.hit(vec(-90,0,-90),17,true))
  verify(0,0,-first.depth)
  verify(last.x,last.z,-last.depth)
  const deeper=c.hit(vec(0,0,0),17,true)
  verify(0,0,-deeper.depth)
  const cells=Array.from(c.patches.values()).reduce((n,p)=>n+p.indices.length/6,0)
  assert.ok(cells===c.cellCount&&cells<=720&&ph.scene.colliders.len()===ph.targets.size+1)
})
