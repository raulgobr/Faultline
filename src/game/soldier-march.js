import {vec} from './common.js'
import {cell} from './crowd-grid.js'
import {walled} from './soldier-boxes.js'
import {planWay} from './soldier-cover.js'

// How a soldier gets to a place that is further away: along the streets, and
// around whatever stands in the way there.
const HELD=6
export const flat=(a,b)=>Math.sqrt((a.x-b.x)**2+(a.z-b.z)**2)

// Along the streets: straight on, or from corner to corner around the blocks.
export function wayTo(crowd,a,s,target){
  if(!walled(crowd,a.p,target,.6)){
    s.node=s.last=null
    s.goal.copy(target)
    return
  }
  if(!s.node||flat(a.p,s.node.p)<1.6){
    const here=s.node,options=here?here.open||here.links:crowd.blocks.get(cell(a.p.x,a.p.z))?.corners||crowd.nodes
    let best=Infinity,next=null
    for(const n of options){
      if(!n||n===s.last)continue
      const cost=flat(a.p,n.p)*(here?.4:1)+flat(n.p,target)
      if(cost<best&&!walled(crowd,a.p,n.p,.2)){best=cost;next=n}
    }
    s.last=here
    s.node=next||crowd.nearest(a.p)
  }
  s.goal.copy(s.node.p)
}

function wayLeft(a,s){
  if(!s.steps)return flat(a.p,s.goal)
  let d=flat(a.p,s.way[s.step])
  for(let i=s.step+1;i<s.steps;i++)d+=flat(s.way[i-1],s.way[i])
  return d
}
// No progress for a second and a half: something is in the way.
export function stuck(a,s){
  const gap=wayLeft(a,s)
  s.stall=gap>s.gap-.14?s.stall+1:0
  s.gap=gap
  return s.stall>HELD
}
export function afresh(s){
  s.stall=0
  s.gap=1e9
}

// The streets know nothing of the cars and wrecks that stand on them. Whoever
// gets no further looks for a way around what is close by.
const DETOURS=[13,8,17]
const point=vec()
function detour(crowd,a,s){
  const d=Math.max(.1,flat(a.p,s.goal))
  for(const reach of DETOURS){
    const k=Math.min(1,reach/d)
    point.set(a.p.x+(s.goal.x-a.p.x)*k,a.p.y,a.p.z+(s.goal.z-a.p.z)*k)
    if(!crowd.occupied(point,.35)&&planWay(crowd,a,point))return true
  }
  return false
}
// One look at the way, a few times a second. False when there is no way on.
export function march(crowd,a,s,target){
  const held=stuck(a,s)
  if(s.steps){
    if(!held&&(s.step<s.steps-1||flat(a.p,s.goal)>.7))return true
    s.steps=0
    afresh(s)
    if(held)return false
  }else if(held){
    afresh(s)
    return detour(crowd,a,s)
  }
  wayTo(crowd,a,s,target)
  return true
}
