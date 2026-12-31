import {vec} from './common.js'
import {near,outside,surroundings,through} from './soldier-boxes.js'

// The shortest way around everything solid nearby, for the short runs from
// cover to cover. Only what the way really runs into is looked at: search,
// test the result against all boxes, add what it hits, and search again.
// `pad` is what they keep from everything, `out` a little more at a corner.
const PAD=.42,OUT=.14,ROUNDS=6,NODES=50
let pad=PAD,out=OUT,bounds=null
export const STEPS=6
export const newWay=()=>Array.from({length:STEPS},()=>vec())
const X=new Float64Array(NODES),Z=new Float64Array(NODES),cost=new Float64Array(NODES)
const from=new Int8Array(NODES),closed=new Uint8Array(NODES),blockers=[]
let nodes=0
const left=i=>Math.hypot(X[1]-X[i],Z[1]-Z[i])

function blocked(i,j){
  for(const b of blockers)if(through(b,X[i],Z[i],X[j],Z[j],b.pad))return true
  return false
}
function corners(){
  nodes=2
  for(const b of blockers)for(let i=0;i<4&&nodes<NODES;i++){
    const u=(i&1?1:-1)*(b.length+pad+out),v=(i&2?1:-1)*(b.width+pad+out)
    const x=b.x+u*b.ax-v*b.az,z=b.z+u*b.az+v*b.ax
    if(bounds&&(x<bounds.x0||x>bounds.x1||z<bounds.z0||z>bounds.z1))continue
    if(blockers.some(o=>o!==b&&outside(o,x,z)<pad))continue
    X[nodes]=x
    Z[nodes++]=z
  }
}
// A* over the corners of the blockers. Node 0 is the start, 1 the goal.
function search(){
  corners()
  cost.fill(Infinity,0,nodes)
  closed.fill(0,0,nodes)
  cost[0]=0
  for(;;){
    let at=-1,best=Infinity
    for(let i=0;i<nodes;i++)if(!closed[i]&&cost[i]+left(i)<best){best=cost[i]+left(i);at=i}
    if(at<0)return false
    if(at===1)return true
    closed[at]=1
    for(let j=1;j<nodes;j++){
      if(closed[j])continue
      const d=cost[at]+Math.hypot(X[j]-X[at],Z[j]-Z[at])
      if(d>=cost[j]||blocked(at,j))continue
      cost[j]=d
      from[j]=at
    }
  }
}
// Whatever else stands on the way that was found.
function obstacles(){
  let found=false
  for(let j=1;j;j=from[j])for(let i=0;i<surroundings.count;i++){
    const b=near[i]
    if(b.blocks||!through(b,X[from[j]],Z[from[j]],X[j],Z[j],b.pad))continue
    b.blocks=found=true
    blockers.push(b)
  }
  return found
}

// Fills `way` with the points to run to, the goal last. Returns how many there
// are, or 0 when there is no way that is worth it. Inside a building the gaps
// are narrower, and no way leads out of its `limits`.
export function findWay(p,goal,way,keep=PAD,corner=OUT,limits=null){
  pad=keep
  out=corner
  bounds=limits
  X[0]=p.x;Z[0]=p.z
  X[1]=goal.x;Z[1]=goal.z
  from[1]=0
  for(const b of blockers)b.blocks=false
  blockers.length=0
  for(let i=0;i<surroundings.count;i++){
    const b=near[i]
    b.blocks=false
    // Whoever starts or ends right beside something may be in its margin.
    b.pad=Math.min(pad,outside(b,p.x,p.z)-.02,outside(b,goal.x,goal.z)-.02)
  }
  for(let round=0;round<ROUNDS;round++){
    if(!obstacles())return trace(way)
    if(!search())return 0
  }
  return 0
}
function trace(way){
  let n=0
  for(let j=1;j;j=from[j])n++
  if(n>STEPS)return 0
  for(let j=1,k=n-1;j;j=from[j],k--)way[k].set(X[j],0,Z[j])
  return n
}
