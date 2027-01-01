import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {openings} from '../src/game/areas/ways.js'
import {gates} from '../src/game/street-graph.js'
import {heightAt} from '../src/game/terrain.js'
import {tunnelCover} from '../src/game/tunnel-cover.js'
import {FARM_ROAD,FORT_ROAD,NATURE,NORTH_CAUSEWAY,NORTH_DAM,SOUTH_CAUSEWAY,STATION_ROAD,WATER,WOOD_ROAD,groundAt} from '../src/game/world.js'

await Physics.ready()
const down=vec(0,-1,0)
const country=(t,area)=>{
  const arena=new Arena('free',()=>{},false,{areas:[area]})
  t.after(()=>arena.dispose())
  return arena
}
// Who walks beside a road goes by the height of the land, a car that comes off it goes
// by what is solid. Returns the worst hole between the two.
function deepest(arena,{left,right,top,bottom}){
  const long=right-left>bottom-top,worst={gap:0}
  const [a,b]=long?[left,right]:[top,bottom],[c,d]=long?[top,bottom]:[left,right]
  // Never exactly on a line of the grid, where a ray slips through between two squares.
  for(let u=a+2.13;u<b;u+=3)for(const s of [-5.57,-4.07,-2.57,-1.07,1.07,2.57,4.07,5.57]){
    const v=s<0?c+s:d+s,[x,z]=long?[u,v]:[v,u],ground=groundAt(x,z)
    if(z>=NATURE.bottom||ground<WATER)continue
    const gap=ground-(arena.physics.ray(vec(x,40,z),down,80)?.p.y??-40)
    if(gap>worst.gap)Object.assign(worst,{gap,x,z,ground})
  }
  return worst
}

test('no car falls into a hole beside a road through the country, not at its bridges either',t=>{
  const near=country(t,'pinewood')
  for(const road of [WOOD_ROAD,FORT_ROAD]){
    const {gap,x,z}=deepest(near,road)
    assert.ok(gap<.7,`${road.id}: ${gap} m deep at ${x},${z}`)
  }
})
test('the same on the roads to the farms',t=>{
  const near=country(t,'goldfield')
  for(const road of [FARM_ROAD,STATION_ROAD]){
    const {gap,x,z}=deepest(near,road)
    assert.ok(gap<.7,`${road.id}: ${gap} m deep at ${x},${z}`)
  }
})

test('there is water under the arches, and none of the old dams has any',()=>{
  for(const way of [NORTH_CAUSEWAY,SOUTH_CAUSEWAY])assert.ok(openings(way).length===1&&openings(way)[0][2]===7)
  for(const way of [FORT_ROAD,STATION_ROAD]){
    const [[from,to,count]]=openings(way),middle=(from+to)*.5
    assert.ok(count>1&&groundAt(way.left-10,middle)<WATER)
  }
  assert.equal(openings(NORTH_DAM).length,0)
})

test('the turf over the tunnel behind Fernhill meets the hillside on both sides of it',()=>{
  const gate=gates.find(g=>g.k===0),shell={half:10.8,high:7.3,from:-9.4,to:58}
  const turf=tunnelCover(gate,shell).filter(a=>a.s.x>16&&a.s.y===1)
  assert.ok(turf.length>12)
  // Along the side that looks away from the middle of the tunnel: both ends and the middle.
  for(const {p,s,q} of turf)for(const end of [-.5,0,.5]){
    const rim=vec(Math.sign(p.x)*s.x*.5,s.y*.5,end*(s.z-.5)).applyQuaternion(q).add(p),there=heightAt(gate.x-rim.x-Math.sign(p.x)*.5,gate.z-rim.z)
    assert.ok(Math.abs(rim.y-Math.max(there,shell.high-.3))<.5,`${rim.x} at ${rim.z}: turf ${rim.y}, hill ${there}`)
  }
})
