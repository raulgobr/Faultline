// Reduces a mesh by collapsing edges in the order of the smallest error.
// Reads one binary block from stdin and writes one to stdout, see reduce.py.
//
// Every vertex is a point with several positions at once: at rest, with bent
// limbs and with raised arms, plus its normal. The error of a collapse is the
// distance to the surface in all of them (Garland and Heckbert, 1998), so
// joints keep the edges they need to bend. A collapse moves one vertex onto a
// neighbour, so what remains are original vertices with their exact weights
// and places on the texture.
import {readFileSync,writeSync} from 'node:fs'

const raw=readFileSync(0),data=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)
let at=0
const read=(Type,count)=>{
  const list=new Type(data,at,count)
  at+=Math.ceil(count*Type.BYTES_PER_ELEMENT/8)*8
  return list
}
const [n,width,m,levels,labels]=read(Int32Array,6)
const x=read(Float64Array,n*width),tris=read(Int32Array,m*3).slice(),label=read(Int32Array,m)
// Points with an importance below zero stay where they are.
const importance=read(Float64Array,n).slice(),fixed=Uint8Array.from(importance,v=>v<0),targets=read(Int32Array,levels),shows=read(Uint8Array,levels*labels)
for(let v=0;v<n;v++)importance[v]=Math.abs(importance[v])
const BORDER=6,SLIVER=.012

// Upper triangle of the matrix, then the vector, then the constant.
const size=(width+1)*(width+2)/2
const quadric=new Float64Array(n*size),normal=new Float64Array(n*3)
const row=new Float64Array(size),e1=new Float64Array(width),e2=new Float64Array(width)
const P=(v,k)=>x[v*width+k]
const cross=(out,a,b,c)=>{
  const ux=P(b,0)-P(a,0),uy=P(b,1)-P(a,1),uz=P(b,2)-P(a,2),vx=P(c,0)-P(a,0),vy=P(c,1)-P(a,1),vz=P(c,2)-P(a,2)
  out[0]=uy*vz-uz*vy;out[1]=uz*vx-ux*vz;out[2]=ux*vy-uy*vx
  return out
}
const length=v=>Math.hypot(v[0],v[1],v[2])
function add(v){const o=v*size;for(let k=0;k<size;k++)quadric[o+k]+=row[k]}
function plane(a,b,c,weight){
  let l1=0,dot=0,l2=0
  for(let k=0;k<width;k++){e1[k]=P(b,k)-P(a,k);l1+=e1[k]**2}
  l1=Math.sqrt(l1)||1e-12
  for(let k=0;k<width;k++){e1[k]/=l1;e2[k]=P(c,k)-P(a,k);dot+=e2[k]*e1[k]}
  for(let k=0;k<width;k++){e2[k]-=dot*e1[k];l2+=e2[k]**2}
  l2=Math.sqrt(l2)||1e-12
  let k1=0,k2=0,pp=0
  for(let k=0;k<width;k++){e2[k]/=l2;const p=P(a,k);k1+=p*e1[k];k2+=p*e2[k];pp+=p*p}
  let o=0
  for(let i=0;i<width;i++)for(let j=i;j<width;j++)row[o++]=((i===j?1:0)-e1[i]*e1[j]-e2[i]*e2[j])*weight
  for(let i=0;i<width;i++)row[o++]=(k1*e1[i]+k2*e2[i]-P(a,i))*weight
  row[o]=(pp-k1*k1-k2*k2)*weight
}
// Error of quadrics u and v together at the place of vertex v.
function error(u,v){
  const a=u*size,b=v*size,p=v*width
  let o=0,sum=0
  for(let i=0;i<width;i++){
    const xi=x[p+i]
    let line=.5*(quadric[a+o]+quadric[b+o])*xi
    o++
    for(let j=i+1;j<width;j++,o++)line+=(quadric[a+o]+quadric[b+o])*x[p+j]
    sum+=2*xi*line
  }
  for(let i=0;i<width;i++,o++)sum+=2*x[p+i]*(quadric[a+o]+quadric[b+o])
  sum+=quadric[a+o]+quadric[b+o]
  const dx=P(u,0)-P(v,0),dy=P(u,1)-P(v,1),dz=P(u,2)-P(v,2)
  return Math.max(0,sum)+1e-9*(dx*dx+dy*dy+dz*dz)
}

// Faces around each vertex as linked lists of corners.
const head=new Int32Array(n).fill(-1),next=new Int32Array(m*3),alive=new Uint8Array(m)
let count=0
function enter(f){
  alive[f]=1;count++
  for(let k=0;k<3;k++){const c=f*3+k,v=tris[c];next[c]=head[v];head[v]=c}
}
function prune(v){
  let link=-1
  for(let c=head[v];c>=0;c=next[c]){
    if(alive[c/3|0]){link=c;continue}
    if(link<0)head[v]=next[c];else next[link]=next[c]
  }
}

const t0=[0,0,0],t1=[0,0,0]
// Quadrics of all faces, then walls along open borders and lines of pieces.
const edge=new Map()
for(let f=0;f<m;f++){
  const a=tris[f*3],b=tris[f*3+1],c=tris[f*3+2]
  cross(t0,a,b,c)
  const area=length(t0)/2,k=(importance[a]+importance[b]+importance[c])/3
  plane(a,b,c,area*k*k)
  for(const v of [a,b,c]){add(v);for(let i=0;i<3;i++)normal[v*3+i]+=t0[i]}
  for(let i=0;i<3;i++){
    const u=tris[f*3+i],v=tris[f*3+(i+1)%3],key=u<v?u*n+v:v*n+u,known=edge.get(key)
    if(known){known.count++;known.line||=label[known.f]!==label[f]}
    else edge.set(key,{f,u,v,count:1,line:false})
  }
}
for(const {f,u,v,count,line} of edge.values())if(count===1||line){
  cross(t0,tris[f*3],tris[f*3+1],tris[f*3+2])
  const dx=P(v,0)-P(u,0),dy=P(v,1)-P(u,1),dz=P(v,2)-P(u,2)
  const w=[dy*t0[2]-dz*t0[1],dz*t0[0]-dx*t0[2],dx*t0[1]-dy*t0[0]],l=length(w)||1e-12
  for(let k=0;k<3;k++)w[k]/=l
  const weight=(dx*dx+dy*dy+dz*dz)*BORDER*importance[u]**2,off=w[0]*P(u,0)+w[1]*P(u,1)+w[2]*P(u,2)
  row.fill(0)
  let o=0
  for(let i=0;i<width;i++)for(let j=i;j<width;j++,o++)if(j<3)row[o]=w[i]*w[j]*weight
  for(let i=0;i<3;i++)row[o+i]=-w[i]*off*weight
  row[size-1]=off*off*weight
  add(u);add(v)
}
edge.clear()

const mark=new Int32Array(n),shared=new Int32Array(n),seam=new Uint8Array(n),firstLabel=new Int32Array(n)
let tick=0
const around=[],cost=[],order=[]
// Neighbours of u. shared[] counts faces per edge, seam[] tells lines.
function ring(u){
  tick++
  around.length=0
  for(let c=head[u];c>=0;c=next[c]){
    const f=c/3|0
    if(!alive[f])continue
    for(let k=0;k<3;k++){
      const w=tris[f*3+k]
      if(w===u)continue
      if(mark[w]!==tick){mark[w]=tick;shared[w]=0;seam[w]=0;firstLabel[w]=label[f];around.push(w)}
      shared[w]++
      if(label[f]!==firstLabel[w])seam[w]=1
    }
  }
}
const seen=new Int32Array(n)
let look=0
function linked(u,v){
  // Both ends may share only the tips of the faces on the edge.
  look++
  for(const w of around)seen[w]=look
  let common=0
  const mine=look
  for(let c=head[v];c>=0;c=next[c]){
    const f=c/3|0
    if(!alive[f])continue
    for(let k=0;k<3;k++){const w=tris[f*3+k];if(w!==v&&w!==u&&seen[w]===mine){seen[w]=0;common++}}
  }
  return common===shared[v]
}
const square=(a,b)=>(P(a,0)-P(b,0))**2+(P(a,1)-P(b,1))**2+(P(a,2)-P(b,2))**2
// How strictly faces have to keep their direction and shape. The far level only
// gets small enough when the last collapses may be rough.
const STRICT=[{turn:.3,side:.05,sliver:SLIVER},{turn:0,side:-.3,sliver:0},{turn:-.6,side:-2,sliver:0}]
let rule=STRICT[0]
const longest=(a,b,c)=>Math.max(square(a,b),square(b,c),square(c,a),1e-16)
function fits(u,v){
  for(let c=head[u];c>=0;c=next[c]){
    const f=c/3|0
    if(!alive[f])continue
    const a=tris[f*3],b=tris[f*3+1],d=tris[f*3+2]
    if(a===v||b===v||d===v)continue
    const a2=a===u?v:a,b2=b===u?v:b,d2=d===u?v:d
    cross(t0,a,b,d);cross(t1,a2,b2,d2)
    const was=length(t0),now=length(t1)
    if(was>1e-12&&t0[0]*t1[0]+t0[1]*t1[1]+t0[2]*t1[2]<rule.turn*was*now)return false
    const shape=now/longest(a2,b2,d2)
    if(now<4e-9||shape<rule.sliver&&shape<was/longest(a,b,d))return false
    let mx=0,my=0,mz=0
    for(const w of [a2,b2,d2]){mx+=normal[w*3];my+=normal[w*3+1];mz+=normal[w*3+2]}
    if(mx*t1[0]+my*t1[1]+mz*t1[2]<rule.side*Math.hypot(mx,my,mz)*now)return false
  }
  return true
}
const target=new Int32Array(n).fill(-1),price=new Float64Array(n),version=new Int32Array(n)
function plan(u){
  version[u]++
  target[u]=-1
  prune(u)
  if(head[u]<0||fixed[u])return
  ring(u)
  let lines=0
  for(const w of around){
    if(shared[w]>2)return
    if(shared[w]===1||seam[w])lines++
  }
  // A point on a line only moves along it, a corner of lines stays.
  if(lines&&lines!==2)return
  order.length=0
  for(const w of around)if(!lines||shared[w]===1||seam[w]){cost[w]=error(u,w);order.push(w)}
  order.sort((a,b)=>cost[a]-cost[b])
  for(const w of order)if(linked(u,w)&&fits(u,w)){
    target[u]=w;price[u]=cost[w]
    push(u)
    return
  }
}
// A heap with lazy removal: entries with an old version are skipped.
const heapV=[],heapS=[],heapC=[]
function swap(i,j){
  let t=heapV[i];heapV[i]=heapV[j];heapV[j]=t
  t=heapS[i];heapS[i]=heapS[j];heapS[j]=t
  t=heapC[i];heapC[i]=heapC[j];heapC[j]=t
}
function push(u){
  let i=heapV.length
  heapV.push(u);heapS.push(version[u]);heapC.push(price[u])
  while(i){const p=i-1>>1;if(heapC[p]<=heapC[i])break;swap(i,p);i=p}
}
function pop(){
  const v=heapV[0],s=heapS[0],last=heapV.length-1
  swap(0,last);heapV.pop();heapS.pop();heapC.pop()
  for(let i=0;;){
    let k=i*2+1
    if(k>=last)break
    if(k+1<last&&heapC[k+1]<heapC[k])k++
    if(heapC[i]<=heapC[k])break
    swap(i,k);i=k
  }
  return [v,s]
}
function collapse(u,v){
  for(let c=head[u];c>=0;){
    const after=next[c],f=c/3|0
    if(alive[f]){
      const o=f*3
      if(tris[o]===v||tris[o+1]===v||tris[o+2]===v){alive[f]=0;count--}
      else{tris[c]=v;next[c]=head[v];head[v]=c}
    }
    c=after
  }
  head[u]=-1;version[u]++
  const a=u*size,b=v*size
  for(let k=0;k<size;k++)quadric[b+k]+=quadric[a+k]
  for(let k=0;k<3;k++)normal[v*3+k]+=normal[u*3+k]
  plan(v)
  const touched=[]
  ring(v)
  touched.push(...around)
  for(const w of touched)plan(w)
}
function shrink(goal){
  for(rule of STRICT){
    if(count<=goal)return
    heapV.length=heapS.length=heapC.length=0
    for(let v=0;v<n;v++)if(head[v]>=0)plan(v)
    while(count>goal&&heapV.length){
      const [u,s]=pop()
      if(s===version[u]&&target[u]>=0)collapse(u,target[u])
    }
  }
}

const parts=[]
for(let level=0;level<levels;level++){
  const on=k=>shows[level*labels+k]
  for(let f=0;f<m;f++){
    if(alive[f]&&!on(label[f])){alive[f]=0;count--}
    else if(!alive[f]&&on(label[f])&&(level===0||!shows[(level-1)*labels+label[f]]))enter(f)
  }
  shrink(targets[level])
  const faces=[],marks=[]
  for(let f=0;f<m;f++)if(alive[f]){faces.push(tris[f*3],tris[f*3+1],tris[f*3+2]);marks.push(label[f])}
  parts.push(Int32Array.of(marks.length,0),Int32Array.from(faces),Int32Array.from(marks),normal.slice())
}
for(const part of parts){
  const bytes=new Uint8Array(part.buffer,part.byteOffset,part.byteLength)
  for(let done=0;done<bytes.length;)done+=writeSync(1,bytes,done)
}
