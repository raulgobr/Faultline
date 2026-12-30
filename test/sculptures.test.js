import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,MAT as M} from '../src/game/common.js'
import {district} from '../src/game/district.js'
import {geometry} from '../src/game/geometry.js'
import {sail} from '../src/game/sculptures.js'
import {SceneBatches} from '../src/game/render-scene.js'

const triangles=mesh=>Array.from({length:mesh.length/24},(_,t)=>[0,1,2].map(k=>{
  const i=t*24+k*8
  return {p:vec(...mesh.slice(i,i+3)),n:vec(...mesh.slice(i+3,i+6))}
}))

test('A sail is one closed skin that narrows to its tip and faces outwards',()=>{
  const mesh=geometry().sail
  assert.ok(mesh?.length&&mesh.every(Number.isFinite))
  const edges=new Map(),key=p=>p.toArray().map(v=>Math.round(v*1e4)).join()
  let volume=0
  for(const [a,b,c] of triangles(mesh)){
    volume+=a.p.dot(b.p.clone().cross(c.p))/6
    for(const v of [a,b,c])assert.ok(Math.abs(v.n.length()-1)<.01)
    for(const [u,w] of [[a,b],[b,c],[c,a]]){
      const from=key(u.p),to=key(w.p)
      if(from===to)continue
      const k=from<to?from+'|'+to:to+'|'+from
      edges.set(k,(edges.get(k)||0)+(from<to?1:-1))
    }
  }
  assert.ok(volume>.05,'outside is outside')
  assert.ok([...edges.values()].every(n=>n===0),'no hole')
  const width=(from,to)=>{
    const xs=[]
    for(let i=0;i<mesh.length;i+=8)if(mesh[i+1]>=from&&mesh[i+1]<=to)xs.push(mesh[i],mesh[i+2])
    return Math.max(...xs)-Math.min(...xs)
  }
  assert.ok(width(.46,.51)<width(-.2,.2)*.7)
})

test('Both groups of sculptures are sails that stand on their collision body',()=>{
  const works=district().props.filter(o=>o.kind==='sculpture')
  assert.equal(works.length,9)
  for(const o of works){
    const blade=o.parts.find(a=>a.shape==='sail')
    assert.ok(blade&&blade.mat===M.METAL)
    assert.ok(Math.abs(blade.p.y-blade.s.y*.5-Math.min(...o.parts.map(a=>a.p.y-a.s.y*.5)))<.4,'starts at the foot')
    assert.ok(blade.s.y<=o.s.y*1.02&&blade.s.y>o.s.y*.9)
    // However far it leans, the foot stays under water, on the floor of the pool.
    const foot=vec(0,-o.s.y*.5,0).applyQuaternion(o.q).add(o.p)
    assert.ok(foot.y>.25&&foot.y<.56,`foot at ${foot.y.toFixed(2)}`)
  }
})

test('A sail keeps its proportions at any height',()=>{
  const small=sail(2,0x446655),large=sail(4,0x446655)
  assert.ok(Math.abs(large.s.x/small.s.x-2)<1e-9&&Math.abs(large.s.z/small.s.z-2)<1e-9)
  assert.ok(small.s.x<2&&small.s.z<2)
})

test('A sculpture that has been knocked loose keeps the shadow of its own shape',()=>{
  const scene=new SceneBatches(),work=district().props.find(o=>o.kind==='sculpture')
  scene.shadowObjects.reset()
  scene.castOther(work)
  const cast=[...scene.shadowObjects.shapes].filter(([,batch])=>batch.count).map(([shape])=>shape)
  assert.ok(cast.includes('sail'),cast.join())
  assert.equal(scene.shadowObjects.shapes.get('sail').count,work.parts.filter(a=>a.shape==='sail').length)
})
