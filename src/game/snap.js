import {clamp,vec} from './common.js'
import {carve,splitCrown} from './block.js'
import {grain} from './crush-front.js'

// Break a block into a few irregular pieces. Pieces grow bay by bay from
// scattered seeds. A bay is slow to join across a damaged storey, a missing
// neighbour or a weak column line, so the ragged borders settle there and
// never run straight through sound structure.
const smallest=6

function graph(s){
  const {nx,nz}=s.tower,N=nx*nz,nodes=[],index=new Map()
  s.layers.forEach((row,k)=>row.tiles.forEach((tile,n)=>{
    if(!tile.alive)return
    index.set(k*N+n,nodes.length)
    nodes.push({tile,row,k,key:k*N+n,i:tile.i,j:tile.j,links:[]})
  }))
  const join=(a,key)=>{
    const m=index.get(key)
    if(m===undefined)return
    const b=nodes[m],r=grain(s.tower,a.row.f*3+(b.k-a.k),a.i+b.i,a.j+b.j,s.breaks??0)
    // Damage nearby makes a joint a likely place to part.
    const hurt=Math.min(6,a.row.scar+b.row.scar)*.16+(a.tile.folding||b.tile.folding?.8:0)
    const weak=a.k===b.k?1-.16*Math.min(a.tile.strength,b.tile.strength):.85
    const cost=weak*(.45+1.5*r*r)+hurt
    a.links.push([m,cost])
    b.links.push([index.get(a.key),cost])
  }
  for(const a of nodes){
    if(a.i<nx-1)join(a,a.key+nz)
    if(a.j<nz-1)join(a,a.key+1)
    join(a,a.key+N)
  }
  return nodes
}

// Far apart, but not evenly: the draw keeps the pieces from matching in size.
function seeds(s,nodes,count){
  const near=new Float64Array(nodes.length).fill(Infinity),chosen=[]
  const salt=71+(s.breaks??0)
  let next=Math.floor(grain(s.tower,nodes.length,3,5,salt)*nodes.length)
  while(chosen.length<count){
    chosen.push(next)
    const a=nodes[next]
    let best=-1
    for(let n=0;n<nodes.length;n++){
      const b=nodes[n]
      near[n]=Math.min(near[n],Math.hypot(1.3*(a.i-b.i),1.3*(a.j-b.j),a.k-b.k))
      const value=near[n]*(.55+.45*grain(s.tower,b.row.f,b.i,b.j,salt))
      if(value>best){best=value;next=n}
    }
    if(best<1.4)break
  }
  return chosen
}

export function partition(s,count){
  const nodes=graph(s)
  if(nodes.length<smallest*2)return [nodes.map(a=>a.tile)]
  const start=seeds(s,nodes,Math.min(count,Math.floor(nodes.length/smallest)))
  const cost=new Float64Array(nodes.length).fill(Infinity)
  const owner=new Int32Array(nodes.length).fill(-1),front=[]
  start.forEach((n,k)=>{cost[n]=0;owner[n]=k;front.push(n)})
  while(front.length){
    let at=0
    for(let m=1;m<front.length;m++)if(cost[front[m]]<cost[front[at]])at=m
    const n=front[at]
    front[at]=front.at(-1)
    front.pop()
    for(const [m,step] of nodes[n].links){
      const c=cost[n]+step
      if(c>=cost[m])continue
      if(cost[m]===Infinity)front.push(m)
      cost[m]=c
      owner[m]=owner[n]
    }
  }
  return tidy(nodes,owner,start.length)
}

// Growth keeps each piece connected. Slivers join a neighbour, and bays the
// cut had already isolated go to the nearest piece in the list.
function tidy(nodes,owner,count){
  const size=new Array(count).fill(0)
  for(const k of owner)if(k>=0)size[k]++
  for(let k=0;k<count;k++){
    if(!size[k]||size[k]>=smallest)continue
    const touch=new Map()
    nodes.forEach((a,n)=>{
      if(owner[n]===k)for(const [m] of a.links)if(owner[m]!==k)touch.set(owner[m],(touch.get(owner[m])??0)+1)
    })
    const into=[...touch].sort((a,b)=>b[1]-a[1])[0]?.[0]
    if(into===undefined)continue
    for(let n=0;n<nodes.length;n++)if(owner[n]===k)owner[n]=into
    size[into]+=size[k]
    size[k]=0
  }
  const groups=Array.from({length:count},()=>[]),strays=[]
  nodes.forEach((a,n)=>(owner[n]<0?strays:groups[owner[n]]).push(a.tile))
  const result=groups.filter(g=>g.length)
  if(strays.length)result.push(strays)
  return result
}

// The pieces take over the bays, the motion and the momentum of the parent.
// The little speed they part with adds up to nothing over the whole.
export function snap(s,count,kick){
  const groups=partition(s,count)
  if(groups.length<2)return null
  const crowns=splitCrown(s,groups)
  const pieces=groups.map((tiles,n)=>carve(s.tower,tiles,s,crowns[n]))
  const push=pieces.map((o,n)=>{
    const v=o.p.clone().sub(s.p)
    v.y*=.35
    return v.lengthSq()>.01?v.normalize().multiplyScalar(kick*(.6+.8*grain(s.tower,n,3,7,s.breaks??0))):vec()
  })
  const mean=vec()
  let mass=0
  pieces.forEach((o,n)=>{
    mean.addScaledVector(push[n],o.materialMass)
    mass+=o.materialMass
  })
  mean.divideScalar(Math.max(1,mass))
  pieces.forEach((o,n)=>{
    o.velocity.add(push[n]).sub(mean)
    o.load=s.load*o.materialMass/Math.max(1,mass)
    o.breaks=(s.breaks??0)*7+n+1
    // An uneven break lets go of one side first and sets the piece turning.
    const turn=vec().copy(s.axis).multiplyScalar(s.spin)
      .addScaledVector(vec(push[n].z,0,-push[n].x),clamp(.1/Math.max(.5,kick),0,.12)*(n&1?1:-1)*kick)
    o.spin=turn.length()
    if(o.spin>1e-5)o.axis.copy(turn).divideScalar(o.spin)
  })
  return pieces
}
