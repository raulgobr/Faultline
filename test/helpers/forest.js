import {Arena} from '../../src/game/arena.js'
import {Physics} from '../../src/game/physics.js'
import {createForest} from '../../src/game/forest.js'
import {vec} from '../../src/game/common.js'
import {heightAt} from '../../src/game/terrain.js'

export const STEP=1/60
// The open country with its woods and nothing else that moves.
export async function woodland(player=null){
  await Physics.ready()
  const heard=[]
  let forest=null
  const arena=new Arena('free',(kind,p,size,dir,obj)=>{
    heard.push([kind,p,size])
    forest?.event(kind,p,size,dir,obj)
  },false,{areas:['pinewood']})
  forest=arena.forest=createForest(arena,player)
  arena.systems=[forest]
  const {trees}=forest
  const run=(seconds,origin=vec(0,2,0),dir=vec(0,0,-1))=>{
    for(let i=0;i<Math.round(seconds*60);i++)arena.step(STEP,{origin,dir})
  }
  // A tree of this kind and size with room around it, on ground that is nearly level.
  const find=(test=()=>true)=>{
    for(let i=0;i<trees.count;i++)if(trees.state[i]===0&&test(i))return i
    return -1
  }
  const foot=i=>vec(trees.x[i],trees.y[i],trees.z[i])
  // What has fallen of tree i: the tree itself when it came out with its roots, or the
  // log that broke off it, which has a number of its own behind all trees.
  const fallen=i=>{
    if(forest.poses.has(i))return i
    for(const j of forest.poses.keys())if(j>=trees.count&&trees.yaw[j]===trees.yaw[i]&&trees.size[j]===trees.size[i])return j
    return -1
  }
  // The way from the foot of a tree that lies to its top.
  const lies=i=>{
    const [,,,x,y,z,w]=forest.poses.get(fallen(i))
    return vec(2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x))
  }
  // Metres from the ground to the trunk of what has fallen, at a share of the height of
  // the tree. Its foot alone says little: it lies on a slope, or across other trees.
  const above=(i,share)=>{
    const [x,y,z]=forest.poses.get(fallen(i)),p=vec(x,y,z).addScaledVector(lies(i),trees.size[i]*share)
    return p.y-heightAt(p.x,p.z)
  }
  return {arena,forest,trees,heard,run,find,foot,fallen,lies,above}
}
