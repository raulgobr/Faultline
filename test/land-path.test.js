import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {stride} from '../src/game/footing-walk.js'
import {heightAt} from '../src/game/terrain.js'
import {inCountry} from '../src/game/terrain-contact.js'
import {TRAILS} from '../src/game/terrain-trails.js'
import {EYE,steepness,walkerIn} from './helpers/hills.js'

await Physics.ready()
// Places every two metres along a path, each with the way on.
function places(line){
  const out=[]
  for(let n=1;n<line.length;n++){
    const [x,z]=line[n-1],dx=line[n][0]-x,dz=line[n][1]-z,long=Math.hypot(dx,dz)
    for(let s=0;s<long;s+=2)out.push({x:x+dx*s/long,z:z+dz*s/long,ux:dx/long,uz:dz/long})
  }
  return out.filter(a=>inCountry(a.x,a.z))
}

test('steps and chains hold whoever keeps to a footpath, however steep it is, up and down',()=>{
  let steepest=0
  for(const [n,line] of TRAILS.entries())for(const {x,z,ux,uz} of places(line))for(const way of [1,-1]){
    const walker={eye:vec(x,heightAt(x,z)+EYE,z),grounded:true},wish=vec(ux*6*way,0,uz*6*way),v=vec()
    steepest=Math.max(steepest,steepness(x,z))
    assert.equal(stride(walker,wish,v,1/60),1,`path ${n} at ${x},${z}`)
    assert.ok((wish.x*ux+wish.z*uz)*way>.9,`path ${n}: no way on at ${x},${z}`)
  }
  assert.ok(steepest>48,'no part of them is steep, '+steepest)
})

test('on foot up the steepest part of the way to the summit',t=>{
  const arena=new Arena('free',()=>{},false,{areas:[]}),player=new Player(),walk=walkerIn(arena,player)
  t.after(()=>arena.dispose())
  const way=places(TRAILS[0]),long=40
  let first=0,most=0
  for(let i=0;i+long<way.length;i++){
    let sum=0
    for(let k=i;k<i+long;k++)sum+=steepness(way[k].x,way[k].z)
    if(sum>most){most=sum;first=i}
  }
  let next=first+1,slid=0
  walk.put(way[first].x,way[first].z,0)
  walk.keys.add('KeyW')
  for(let i=0;i<7200&&next<first+long;i++){
    const dx=way[next].x-player.eye.x,dz=way[next].z-player.eye.z
    if(Math.hypot(dx,dz)<1.1){next++;continue}
    player.yaw=Math.atan2(-dx,-dz)
    player.orient()
    walk.run(1)
    slid=Math.max(slid,player.sliding)
  }
  assert.ok(next===first+long,`came ${next-first} of ${long} places far, ${(most/long).toFixed(0)} degrees on average`)
  assert.equal(slid,0)
})
