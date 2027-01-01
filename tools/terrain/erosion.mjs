import {dice} from './noise.mjs'

// Water shapes a landscape: it is lifted, every drop runs down to the lowest
// neighbour, and the more water a cell carries the faster it cuts. Slopes that
// are too steep for their rock slide. After Braun and Willett 2013 (implicit
// solution in the order of the flow) and Barnes 2014 (filling of hollows).
const DX=[1,1,0,-1,-1,-1,0,1],DZ=[0,1,1,1,0,-1,-1,-1],LONG=[1,Math.SQRT2,1,Math.SQRT2,1,Math.SQRT2,1,Math.SQRT2]

class Heap{
  constructor(n){this.key=new Float64Array(n+2);this.id=new Int32Array(n+2);this.n=0}
  push(k,id){
    const {key,id:ids}=this
    let i=++this.n
    while(i>1){const p=i>>1;if(key[p]<=k)break;key[i]=key[p];ids[i]=ids[p];i=p}
    key[i]=k;ids[i]=id
  }
  pop(){
    const {key,id:ids}=this,top=ids[1],k=key[this.n],last=ids[this.n--],n=this.n
    let i=1
    for(;;){let c=i*2;if(c>n)break;if(c<n&&key[c+1]<key[c])c++;if(key[c]>=k)break;key[i]=key[c];ids[i]=ids[c];i=c}
    key[i]=k;ids[i]=last
    return top
  }
}
// `fixed` marks the cells where water leaves: sea, lake, and everything flat.
export class Erosion{
  constructor(wide,deep,cell,fixed,seed=1){
    Object.assign(this,{wide,deep,cell,fixed})
    const n=wide*deep
    this.filled=new Float64Array(n)
    this.order=new Int32Array(n)
    this.to=new Int32Array(n)
    this.far=new Float32Array(n)
    this.area=new Float32Array(n)
    this.seen=new Uint8Array(n)
    this.heap=new Heap(n)
    this.roll=dice(seed)
    this.rain=null
  }
  // Fills hollows and finds for every cell where its water goes.
  drain(h){
    const {wide,deep,fixed,filled,order,to,far,seen,heap,roll}=this
    seen.fill(0)
    heap.n=0
    let count=0
    for(let j=0,i=0;j<deep;j++)for(let k=0;k<wide;k++,i++){
      const edge=k===0||j===0||k===wide-1||j===deep-1
      if(!fixed[i]&&!edge)continue
      seen[i]=1
      filled[i]=h[i]
      to[i]=-1
      heap.push(h[i],i)
    }
    while(heap.n){
      const c=heap.pop(),x=c%wide,z=(c-x)/wide,level=filled[c]
      if(to[c]!==-1||!fixed[c]&&!(x===0||z===0||x===wide-1||z===deep-1))order[count++]=c
      for(let q=0;q<8;q++){
        const u=x+DX[q],v=z+DZ[q]
        if(u<0||v<0||u>=wide||v>=deep)continue
        const n=v*wide+u
        if(seen[n])continue
        seen[n]=1
        filled[n]=Math.max(h[n],level+1e-4)
        to[n]=c
        far[n]=LONG[q]
        heap.push(filled[n],n)
      }
    }
    // Not always the steepest way: chance hides the eight directions of the grid.
    for(let k=0;k<count;k++){
      const c=order[k],x=c%wide,z=(c-x)/wide
      let best=0
      for(let q=0;q<8;q++){
        const u=x+DX[q],v=z+DZ[q]
        if(u<0||v<0||u>=wide||v>=deep)continue
        const n=v*wide+u,fall=(filled[c]-filled[n])/LONG[q]
        if(fall<=2e-4)continue
        const score=fall*(.55+.9*roll())
        if(score>best){best=score;to[c]=n;far[c]=LONG[q]}
      }
    }
    this.count=count
  }
  gather(){
    const {area,order,to,count,cell,rain}=this
    if(rain)for(let i=0;i<area.length;i++)area[i]=rain[i]*cell*cell
    else area.fill(cell*cell)
    for(let k=count-1;k>=0;k--){const c=order[k];if(to[c]>=0)area[to[c]]+=area[c]}
  }
  // One step. `want` is the height that the land strives for and `raise` how fast,
  // `cut` the strength of the water per cell, `lean` the steepest slope that
  // stands, as rise over run. Below `start` square metres water runs as a sheet:
  // there slopes count in every direction alike, not only along the eight of the
  // grid. Above that it gathers in channels.
  step(h,{want,raise,cut,lean,start=1800,power=.5}){
    const {order,to,far,area,filled,count,cell,wide}=this,least=Math.pow(start,power),pull=1+raise
    this.drain(h)
    this.gather()
    for(let k=0;k<count;k++){
      const c=order[k],r=to[c]
      if(r<0)continue
      const level=filled[c],a=filled[c-1]<filled[c+1]?c-1:c+1,b=filled[c-wide]<filled[c+wide]?c-wide:c+wide
      const dx=Math.max(0,level-filled[a]),dz=Math.max(0,level-filled[b]),target=h[c]+raise*want[c]
      let y
      if(area[c]<start&&dx+dz>1e-3){
        const len=1/Math.hypot(dx,dz),f=cut[c]*least/cell,wx=dx*len,wz=dz*len
        y=(target+f*(wx*h[a]+wz*h[b]))/(pull+f*(wx+wz))
      }else{
        const f=cut[c]*Math.pow(area[c],power)/(far[c]*cell)
        y=(target+f*h[r])/(pull+f)
      }
      const most=lean[c]*cell,p=dx>0?h[a]:1e9,q=dz>0?h[b]:1e9,gap=Math.abs(p-q)
      const top=gap<most?.5*(p+q+Math.sqrt(2*most*most-gap*gap)):Math.min(Math.min(p,q)+most,h[r]+most*far[c])
      if(y>top)y=top
      if(y<h[r])y=h[r]
      h[c]=y
    }
  }
}
// Creep of the soil: rounds what is not rock.
export function creep(h,wide,deep,share,fixed,times=1){
  const old=new Float32Array(h.length)
  for(let t=0;t<times;t++){
    old.set(h)
    for(let j=1;j<deep-1;j++)for(let i=1;i<wide-1;i++){
      const c=j*wide+i
      if(fixed?.[c]||!share[c])continue
      const side=old[c-1]+old[c+1]+old[c-wide]+old[c+wide],corner=old[c-wide-1]+old[c-wide+1]+old[c+wide-1]+old[c+wide+1]
      h[c]=old[c]+share[c]*(side*.2+corner*.05-old[c])
    }
  }
}
// Single drops for the small gullies. Each takes along what it loosens on steep
// ground and leaves it where it slows down: fans of scree and flat valley floors.
export function drops(h,wide,deep,cell,{count,soft,seed,life=60,inertia=.06,load=5,dig=.32,settle=.28,dry=.018,least=.012}){
  const roll=dice(seed)
  const brush=[]
  for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const w=Math.max(0,2-Math.hypot(i,j));if(w)brush.push([i,j,w])}
  const all=brush.reduce((s,b)=>s+b[2],0)
  for(const b of brush)b[2]/=all
  for(let n=0;n<count;n++){
    let x=2+roll()*(wide-5),z=2+roll()*(deep-5),vx=0,vz=0,speed=1,water=1,mud=0
    for(let t=0;t<life;t++){
      const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,c=j*wide+i
      const a=h[c],b=h[c+1],d=h[c+wide],e=h[c+wide+1]
      const gx=(b-a)*(1-v)+(e-d)*v,gz=(d-a)*(1-u)+(e-b)*u,y=a*(1-u)*(1-v)+b*u*(1-v)+d*(1-u)*v+e*u*v
      vx=vx*inertia-gx*(1-inertia)
      vz=vz*inertia-gz*(1-inertia)
      const len=Math.hypot(vx,vz)
      if(len<1e-6)break
      vx/=len;vz/=len
      x+=vx;z+=vz
      if(x<2||z<2||x>=wide-3||z>=deep-3)break
      const p=Math.floor(x),q=Math.floor(z),s=x-p,w=z-q,k=q*wide+p
      const next=h[k]*(1-s)*(1-w)+h[k+1]*s*(1-w)+h[k+wide]*(1-s)*w+h[k+wide+1]*s*w,fall=next-y
      const room=Math.max(-fall/cell,least)*speed*water*load
      if(mud>room||fall>0){
        const drop=fall>0?Math.min(fall,mud):(mud-room)*settle
        mud-=drop
        if(soft[c]>0){h[c]+=drop*(1-u)*(1-v);h[c+1]+=drop*u*(1-v);h[c+wide]+=drop*(1-u)*v;h[c+wide+1]+=drop*u*v}
      }else{
        const take=Math.min((room-mud)*dig,-fall)*soft[c]
        if(take>0)for(const [bi,bj,bw] of brush)h[c+bj*wide+bi]-=take*bw
        mud+=take
      }
      speed=Math.sqrt(Math.max(.05,speed*speed-fall*.35))
      water*=1-dry
      if(water<.05)break
    }
  }
}
