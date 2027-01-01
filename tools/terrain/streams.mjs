import {GRAIN,GRID,STEP,RESERVOIR,TERRACES,groundGrid} from '../../src/game/terrain.js'
import {LANDS,NATURE,WATER} from '../../src/game/world.js'
import {boxAway,lakeAway} from './plan.mjs'

// Where the water of the mountains runs: every point of the grid hands its rain to
// the neighbour that it drains to, and what gathers enough of it is a stream.
const {heights,wide,deep}=groundGrid(),{left,top}=GRID,n=wide*deep
const AROUND=[-1,1,-wide,wide,-wide-1,-wide+1,wide-1,wide+1]
const LEAST=330,SHORTEST=140,MOST=26   // points that feed a spring, metres, streams
const flats=LANDS.filter(a=>a.top<NATURE.bottom)
const place=i=>[left+i%wide*STEP,top+Math.floor(i/wide)*STEP]
const still=(x,z,h)=>h<WATER+.6||lakeAway(x,z)<4||flats.some(a=>boxAway(a,x,z)<5)||
  ((x-RESERVOIR.x)/RESERVOIR.rx)**2+((z-RESERVOIR.z)/RESERVOIR.rz)**2<1.1&&h<RESERVOIR.level+1

// From the edge and the water inwards, always the lowest point next: whoever finds a
// point first is where it drains to, so no hollow keeps its water.
function drains(){
  const to=new Int32Array(n).fill(-1),level=new Float32Array(n),seen=new Uint8Array(n),order=[],heap=[]
  const push=(h,i)=>{let k=heap.push([h,i])-1;while(k){const p=k-1>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p}}
  const pop=()=>{
    const first=heap[0],last=heap.pop()
    if(heap.length){
      heap[0]=last
      for(let k=0;;){let c=2*k+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[k][0]<=heap[c][0])break;[heap[k],heap[c]]=[heap[c],heap[k]];k=c}
    }
    return first[1]
  }
  for(let i=0;i<n;i++){
    const x=i%wide,edge=x===0||x===wide-1||i<wide||i>=n-wide
    if(!edge&&!still(...place(i),heights[i]))continue
    seen[i]=1
    level[i]=heights[i]
    push(level[i],i)
  }
  while(heap.length){
    const i=pop()
    order.push(i)
    for(const a of AROUND){
      const m=i+a
      if(m<0||m>=n||seen[m]||Math.abs(m%wide-i%wide)>1)continue
      seen[m]=1
      to[m]=i
      level[m]=Math.max(heights[m],level[i]+.001)
      push(level[m],m)
    }
  }
  return {to,order}
}
// The points that each of them is fed by, itself included.
function gathered(to,order){
  const fed=new Float32Array(n).fill(1)
  for(let k=n-1;k>=0;k--)if(to[order[k]]>=0)fed[to[order[k]]]+=fed[order[k]]
  return fed
}
// The fold of every square runs from north-west to south-east. A stream that crosses it
// would climb over a sill in each of them, as high as its banks: both banks go down
// there, so that a narrow floor remains. Returns how many, and the most metres.
const SILL=.3
export function clearBeds(lines){
  let count=0,most=0
  for(const line of lines)for(let s=1;s<line.length;s++){
    const i=line[s-1],k=line[s],way=k-i
    if(Math.abs(way)!==wide-1)continue
    const top_=Math.round(((heights[i]+heights[k])/2+SILL)/GRAIN)*GRAIN
    for(const c of way>0?[i-1,i+wide]:[i-wide,i+1]){
      const u=c%wide,[x,z]=place(c)
      if(heights[c]<=top_||u<3||u>wide-4||c<3*wide||c>=n-3*wide||still(x,z,heights[c]))continue
      if(TERRACES.some(t=>Math.hypot(x-t.x,z-t.z)<t.r+10))continue
      most=Math.max(most,heights[c]-top_)
      heights[c]=top_
      count++
    }
  }
  return {count,most}
}
export const placesOf=line=>line.map(place)
// Every stream as the points of the grid that it runs over, the longest first.
export function courses(){
  const {to,order}=drains(),fed=gathered(to,order)
  // The springs: points with enough water whose feeders have too little.
  const strong=new Uint8Array(n)
  for(let i=0;i<n;i++)if(fed[i]>=LEAST&&to[i]>=0)strong[i]=1
  const below=new Uint8Array(n)
  for(let i=0;i<n;i++)if(strong[i]&&to[i]>=0)below[to[i]]=1
  const springs=[];for(let i=0;i<n;i++)if(strong[i]&&!below[i])springs.push(i)
  const lines=[],used=new Uint8Array(n)
  const run=i=>{const line=[i];while(to[i]>=0&&strong[i]){i=to[i];line.push(i)}return line}
  const all=springs.map(run).sort((a,b)=>b.length-a.length)
  for(const line of all){
    const cut=line.findIndex(i=>used[i]),own=cut<0?line:line.slice(0,cut+1)
    if(own.length*STEP*1.15<SHORTEST)continue
    own.forEach(i=>{used[i]=1})
    lines.push(own)
    if(lines.length===MOST)break
  }
  return lines
}
