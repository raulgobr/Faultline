import assert from 'node:assert/strict'
import {test} from 'node:test'
import {district} from '../src/game/district.js'
import {vec} from '../src/game/common.js'
import {FENCE,RUNWAYS,TRACK} from '../src/game/airfield-plan.js'
import {pavementAt} from '../src/game/areas/airfield-ground.js'
import {HOLDS} from '../src/game/areas/airfield-lights.js'
import {FIELD_SIGN,SIGN,signCode} from '../src/render/materials/airfield-letters.js'

// What the signs of the large airport say, and that its fence is closed.
const city=district({areas:['airfield']})
const faces=city.props.filter(o=>o.kind==='sign').flatMap(o=>o.parts.filter(a=>a.param===FIELD_SIGN).map(a=>({
  o,code:a.color,p:a.p.clone().applyQuaternion(o.q).add(o.p),n:vec(0,0,1).applyQuaternion(a.q).applyQuaternion(o.q)})))

test('at every hold a red sign on both sides names the runway ahead to those who come',()=>{
  const reds=new Map(RUNWAYS.flatMap(r=>r.names.map(name=>[signCode(SIGN.RUNWAY,name),name])).concat(RUNWAYS.flatMap(r=>r.names.map(name=>[signCode(SIGN.RUNWAY,name+'-'),name]))))
  assert.ok(HOLDS.length>=16)
  for(const {x,z,side,runway} of HOLDS){
    const near=faces.filter(f=>reds.has(f.code)&&Math.abs(f.p.z-z)<4&&Math.abs(f.p.x-x)<32)
    for(const s of [-1,1]){
      const row=near.filter(f=>Math.sign(f.p.x-x)===s)
      assert.equal(row.length,2,`${row.length} red faces at ${x}, ${z}`)
      assert.deepEqual(row.map(f=>reds.get(f.code)).sort(),[...runway.names].sort())
      // `side` is 1 south of the runway. Who waits there looks north and sees the front.
      assert.ok(row.every(f=>f.n.z*side>.9),'a red sign turns its back to the lane')
      assert.ok(row.every(f=>pavementAt(f.p.x,f.p.z).hard>0),'a sign stands on the paving')
      // The left number is that of the end on the left. 09 begins in the west.
      const [left]=[...row].sort((a,b)=>(a.p.x-b.p.x)*side)
      assert.equal(reds.get(left.code).slice(0,2),side>0?'09':'27',`the numbers at ${x}, ${z} are the wrong way round`)
    }
  }
})

test('the fence runs around the field with one way in on each side, outside of the track',()=>{
  const line=(pick,off,along)=>city.props.filter(o=>o.kind==='fence'&&Math.abs(off(o.p)-pick)<.6).map(o=>({at:along(o.p),half:Math.max(...o.parts.map(a=>Math.abs(a.p.x)+Math.abs(vec(a.s.x,0,0).applyQuaternion(a.q).x)/2))})).sort((a,b)=>a.at-b.at)
  const sides=[[line(FENCE.x0,p=>p.x,p=>p.z),700,FENCE.z1],[line(FENCE.x1,p=>p.x,p=>p.z),700,FENCE.z1],[line(FENCE.z1,p=>p.z,p=>p.x),FENCE.x0,FENCE.x1]]
  // Police and fire brigade drive in at both ends of taxiway A, and only there.
  const isOpen=(a,b)=>a>=942&&b<=962
  for(const [list,from,to] of sides){
    let end=from,open=0
    for(const {at,half} of list){
      if(from===700&&isOpen(end,at-half)&&at-half-end>14)open++
      else assert.ok(at-half-end<.7,`a gap of ${(at-half-end).toFixed(1)} m at ${end.toFixed(0)}`)
      end=Math.max(end,at+half)
    }
    assert.equal(open,from===700?1:0)
    assert.ok(to-end<.7,'the fence ends at '+end.toFixed(0))
  }
  for(const o of city.props)if(o.kind==='fence'&&o.p.z>760&&Math.abs(o.p.x)<1000)
    assert.ok(Math.abs(o.p.x)>TRACK.x1+TRACK.wide/2||o.p.z>TRACK.z1+TRACK.wide/2,`a fence on the track at ${o.p.x.toFixed(0)}, ${o.p.z.toFixed(0)}`)
})
