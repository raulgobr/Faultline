import test from 'node:test'
import assert from 'node:assert/strict'
import {BOAT_CODE,boatParts,boatsAt,courses,vessels} from '../src/game/boats.js'
import {MAT as M} from '../src/game/common.js'
import {WATER} from '../src/game/world.js'
import {district} from '../src/game/district.js'

const period=c=>2*Math.PI/c.rate

test('boats keep to a closed course at a believable speed',()=>{
  for(const [i,c] of courses.entries()){
    const a=boatsAt(12.5),b=boatsAt(12.5+period(c))
    for(let k=0;k<4;k++)assert.ok(Math.abs(a[i*4+k]-b[i*4+k])<.01)
    for(let t=0;t<period(c);t+=period(c)/97){
      const now=boatsAt(t),next=boatsAt(t+.01)
      const speed=Math.hypot(now[i*4+2],now[i*4+3])
      assert.ok(speed>.4&&speed<13,`${c.kind} ${speed}`)
      // The velocity that turns the bow is the real one.
      assert.ok(Math.abs((next[i*4]-now[i*4])/.01-now[i*4+2])<.08)
      assert.ok(Math.abs((next[i*4+1]-now[i*4+1])/.01-now[i*4+3])<.08)
    }
  }
})

test('no boat runs into a pier, a bridge or a wall',()=>{
  const city=district()
  const spans=city.bridges.flatMap(b=>b.units)
  assert.ok(spans.length>200)
  const solids=[...city.fixed,...spans]
    .filter(a=>a.mat!==M.WATER&&a.p.y+a.s.y*.5>WATER+.3&&a.p.y-a.s.y*.5<WATER+14)
    .map(a=>({x:a.p.x,z:a.p.z,r:Math.hypot(a.s.x,a.s.z)*.5,a}))
  assert.ok(solids.length>1000)
  for(const [i,c] of courses.entries())for(let t=0;t<period(c);t+=period(c)/160){
    const at=boatsAt(t),x=at[i*4],z=at[i*4+1],speed=Math.hypot(at[i*4+2],at[i*4+3])
    const bx=at[i*4+2]/speed,bz=at[i*4+3]/speed
    for(let along=-c.half[0];along<=c.half[0];along+=c.half[0]/2){
      const px=x+bx*along,pz=z+bz*along
      const hit=solids.find(s=>{
        if(Math.abs(s.x-px)>s.r+6||Math.abs(s.z-pz)>s.r+6)return false
        const dx=px-s.x,dz=pz-s.z,q=s.a.q
        const turn=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.x*q.x))
        const lx=dx*Math.cos(turn)-dz*Math.sin(turn),lz=dx*Math.sin(turn)+dz*Math.cos(turn)
        return Math.abs(lx)<s.a.s.x*.5+c.half[1]&&Math.abs(lz)<s.a.s.z*.5+c.half[1]
      })
      assert.ok(!hit,`${c.kind} ${i} at ${px.toFixed()} ${pz.toFixed()} meets material ${hit?.a.mat} at ${hit?.x.toFixed()} ${hit?.z.toFixed()}`)
    }
  }
})

test('every part of a boat names its course',()=>{
  const parts=boatParts()
  // The three ferries are built of some thirty bays and pieces each.
  assert.ok(parts.length>40&&parts.length<280)
  assert.deepEqual(new Set(parts.map(a=>-BOAT_CODE-a.canyon)),new Set(vessels.keys()))
})
