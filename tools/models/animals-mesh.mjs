// Thins out a closed skin: the edge whose loss changes the shape least goes first
// (quadrics after Garland and Heckbert).

// The smallest of a pile of edges, by what they cost.
class Pile{
  constructor(){this.cost=[];this.item=[]}
  get size(){return this.cost.length}
  push(c,item){
    const {cost,item:list}=this
    let i=cost.length
    cost.push(c);list.push(item)
    while(i){
      const up=i-1>>1
      if(cost[up]<=c)break
      cost[i]=cost[up];list[i]=list[up];i=up
    }
    cost[i]=c;list[i]=item
  }
  pop(){
    const {cost,item:list}=this,top=list[0],c=cost.pop(),item=list.pop(),n=cost.length
    if(n){
      let i=0
      for(;;){
        let k=2*i+1
        if(k>=n)break
        if(k+1<n&&cost[k+1]<cost[k])k++
        if(cost[k]>=c)break
        cost[i]=cost[k];list[i]=list[k];i=k
      }
      cost[i]=c;list[i]=item
    }
    return top
  }
}
const normalOf=(P,a,b,c)=>{
  const ux=P[b*3]-P[a*3],uy=P[b*3+1]-P[a*3+1],uz=P[b*3+2]-P[a*3+2],vx=P[c*3]-P[a*3],vy=P[c*3+1]-P[a*3+1],vz=P[c*3+2]-P[a*3+2]
  return [uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx]
}
// Where the quadric q (ten numbers) is least, or null on something flat.
function best(q){
  const [a,b,c,d,e,f,g,h,i]=q,det=a*(e*h-f*f)-b*(b*h-f*c)+c*(b*f-e*c)
  if(Math.abs(det)<1e-12*(1+a+e+h)**3)return null
  const X=-d,Y=-g,Z=-i
  return [(X*(e*h-f*f)-b*(Y*h-f*Z)+c*(Y*f-e*Z))/det,(a*(Y*h-f*Z)-X*(b*h-f*c)+c*(b*Z-Y*c))/det,(a*(e*Z-Y*f)-b*(b*Z-Y*c)+X*(b*f-e*c))/det]
}
const error=(q,x,y,z)=>q[0]*x*x+2*q[1]*x*y+2*q[2]*x*z+2*q[3]*x+q[4]*y*y+2*q[5]*y*z+2*q[6]*y+q[7]*z*z+2*q[8]*z+q[9]

export function thin({p,f},target,care=()=>1){
  const P=Float64Array.from(p),F=Int32Array.from(f),nv=P.length/3,nt=F.length/3
  const around=Array.from({length:nv},()=>[]),Q=Array.from({length:nv},()=>new Float64Array(10)),stamp=new Int32Array(nv),dead=new Uint8Array(nv),gone=new Uint8Array(nt)
  for(let t=0;t<nt;t++){
    const v=[F[t*3],F[t*3+1],F[t*3+2]],n=normalOf(P,...v),l=Math.hypot(...n)||1e-12,[x,y,z]=n.map(a=>a/l),o=v[0]*3
    const d=-(x*P[o]+y*P[o+1]+z*P[o+2]),area=l*.5,k=[x*x,x*y,x*z,x*d,y*y,y*z,y*d,z*z,z*d,d*d]
    for(const i of v){
      const w=area*care(P[i*3],P[i*3+1],P[i*3+2])
      around[i].push(t)
      for(let q=0;q<10;q++)Q[i][q]+=k[q]*w
    }
  }
  const pile=new Pile(),sum=new Float64Array(10)
  const offer=(a,b)=>{
    const A=a*3,B=b*3
    for(let q=0;q<10;q++)sum[q]=Q[a][q]+Q[b][q]
    const mid=[(P[A]+P[B])/2,(P[A+1]+P[B+1])/2,(P[A+2]+P[B+2])/2],l2=(P[A]-P[B])**2+(P[A+1]-P[B+1])**2+(P[A+2]-P[B+2])**2
    let at=best(sum)
    if(!at||(at[0]-mid[0])**2+(at[1]-mid[1])**2+(at[2]-mid[2])**2>l2)at=mid
    // Long thin triangles bend badly at a joint.
    const cost=Math.max(0,error(sum,...at))+l2*l2*2e-3*care(...mid)
    pile.push(cost,{a,b,at,s:stamp[a],t:stamp[b]})
  }
  const beside=v=>{const s=new Set();for(const t of around[v])for(let q=0;q<3;q++){const w=F[t*3+q];if(w!==v)s.add(w)}return s}
  for(let v=0;v<nv;v++)for(const w of beside(v))if(w>v)offer(v,w)
  const turns=(v,other,at)=>{
    for(const t of around[v]){
      const i=[F[t*3],F[t*3+1],F[t*3+2]]
      if(i.includes(other))continue
      const old=normalOf(P,...i),c=i.map(w=>w===v?at:[P[w*3],P[w*3+1],P[w*3+2]])
      const u=c[1].map((x,q)=>x-c[0][q]),w=c[2].map((x,q)=>x-c[0][q]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]
      const l=Math.hypot(...n)*Math.hypot(...old)
      if(n[0]*old[0]+n[1]*old[1]+n[2]*old[2]<.35*l||l<1e-18)return true
    }
    return false
  }
  let left=nt
  while(left>target&&pile.size){
    const {a,b,at,s,t}=pile.pop()
    if(dead[a]||dead[b]||stamp[a]!==s||stamp[b]!==t)continue
    const one=beside(a),two=beside(b)
    let common=0
    for(const v of one)if(two.has(v))common++
    if(common!==2||turns(a,b,at)||turns(b,a,at))continue
    for(let q=0;q<3;q++)P[a*3+q]=at[q]
    for(let q=0;q<10;q++)Q[a][q]+=Q[b][q]
    for(const i of around[b]){
      if(gone[i])continue
      const o=i*3
      if(F[o]===a||F[o+1]===a||F[o+2]===a){gone[i]=1;left--;continue}
      for(let q=0;q<3;q++)if(F[o+q]===b)F[o+q]=a
      around[a].push(i)
    }
    dead[b]=1
    around[a]=around[a].filter(i=>!gone[i])
    const ring=beside(a)
    for(const v of ring)around[v]=around[v].filter(i=>!gone[i])
    stamp[a]++
    for(const v of ring)offer(a,v)
  }
  const number=new Int32Array(nv).fill(-1),op=[],of=[]
  for(const t of ordered(F,gone,around,nt))for(let q=0;q<3;q++){
    const v=F[t*3+q]
    if(number[v]<0){number[v]=op.length/3;op.push(P[v*3],P[v*3+1],P[v*3+2])}
    of.push(number[v])
  }
  return {p:Float64Array.from(op),f:Int32Array.from(of)}
}
// Neighbours follow each other, which packs the file well.
function ordered(F,gone,around,nt){
  const out=[],done=new Uint8Array(nt)
  for(let first=0;first<nt;first++){
    if(gone[first]||done[first])continue
    const queue=[first]
    done[first]=1
    for(let i=0;i<queue.length;i++){
      const t=queue[i]
      out.push(t)
      for(let q=0;q<3;q++)for(const n of around[F[t*3+q]])if(!gone[n]&&!done[n]&&share(F,t,n)){done[n]=1;queue.push(n)}
    }
  }
  return out
}
function share(F,s,t){
  let n=0
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(F[s*3+i]===F[t*3+j])n++
  return n>1
}
// Signed volume: below zero the triangles look inwards.
export function outward({p,f}){
  let sum=0
  for(let i=0;i<f.length;i+=3){
    const a=f[i]*3,n=normalOf(p,f[i],f[i+1],f[i+2])
    sum+=n[0]*p[a]+n[1]*p[a+1]+n[2]*p[a+2]
  }
  if(sum<0)for(let i=0;i<f.length;i+=3){const v=f[i+1];f[i+1]=f[i+2];f[i+2]=v}
  return {p,f}
}
