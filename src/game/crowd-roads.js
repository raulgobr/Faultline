// The graph of the pavements in flat arrays, for one search over all of it: the way
// out of a zone from every corner. It takes about a millisecond and leaves nothing
// behind, see crowd-exodus.js.
const MARGIN=12            // metres beyond the edge of a zone where a corner is safe
const LAST=70              // without such a corner those this close to the farthest one do
const DREAD=2.5            // so much longer does a way seem right beside the danger

export class Roads{
  constructor(nodes){
    const n=nodes.length,first=this.first=new Int32Array(n+1)
    this.nodes=nodes
    nodes.forEach((a,i)=>{a.at=i;first[i+1]=first[i]+a.links.length})
    this.to=new Int32Array(first[n])
    this.long=new Float32Array(first[n])
    nodes.forEach((a,i)=>a.links.forEach((b,k)=>{
      this.to[first[i]+k]=b.at
      this.long[first[i]+k]=Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z)
    }))
    this.gaps=new Float32Array(n)
    this.heap=new Int32Array(first[n]+n+1)
    this.worth=new Float32Array(first[n]+n+1)
    this.size=0
    this.part=this.parts()
  }
  // Which shore a corner belongs to: pavements that no walk leads across to have numbers
  // of their own.
  parts(){
    const {nodes,first,to}=this,part=new Int32Array(nodes.length).fill(-1),stack=[]
    let count=0
    for(let i=0;i<nodes.length;i++){
      if(part[i]>=0)continue
      stack.push(i)
      part[i]=count
      while(stack.length){
        const a=stack.pop()
        for(let k=first[a];k<first[a+1];k++)if(part[to[k]]<0){part[to[k]]=count;stack.push(to[k])}
      }
      count++
    }
    this.count=count
    return part
  }
  push(i,cost){
    const {heap,worth}=this
    let k=this.size++
    while(k>0){
      const up=k-1>>1
      if(worth[up]<=cost)break
      heap[k]=heap[up]
      worth[k]=worth[up]
      k=up
    }
    heap[k]=i
    worth[k]=cost
  }
  pop(){
    const {heap,worth}=this,top=heap[0],n=--this.size,last=heap[n],cost=worth[n]
    let k=0
    for(;;){
      let down=2*k+1
      if(down>=n)break
      if(down+1<n&&worth[down+1]<worth[down])down++
      if(worth[down]>=cost)break
      heap[k]=heap[down]
      worth[k]=worth[down]
      k=down
    }
    heap[k]=last
    worth[k]=cost
    return top
  }
  // For every corner what the way out costs, in metres that seem longer the nearer
  // they are to the danger. `gap(x,z)` is the distance from it.
  ways(gap,reach,table=null){
    const {nodes,first,to,long,gaps,part}=this,n=nodes.length
    const cost=table?.cost??new Float32Array(n),far=new Float32Array(this.count)
    for(let i=0;i<n;i++){
      const d=gaps[i]=gap(nodes[i].p.x,nodes[i].p.z)
      if(d>far[part[i]])far[part[i]]=d
    }
    this.size=0
    for(let i=0;i<n;i++)cost[i]=gaps[i]>=Math.min(reach+MARGIN,far[part[i]]-LAST)?0:Infinity
    // A search begins at the safe corners next to one that is not. All others know enough.
    for(let i=0;i<n;i++)if(!cost[i])for(let k=first[i];k<first[i+1];k++)if(cost[to[k]]){
      this.push(i,0)
      break
    }
    while(this.size){
      const c=this.worth[0],i=this.pop()
      if(c>cost[i])continue
      for(let k=first[i];k<first[i+1];k++){
        const j=to[k],near=Math.max(0,1-Math.min(gaps[i],gaps[j])/reach),d=c+long[k]*(1+DREAD*near*near)
        if(d<cost[j]){cost[j]=d;this.push(j,d)}
      }
    }
    return {cost}
  }
}
