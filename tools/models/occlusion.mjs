// How much of its surroundings every corner of a model sees, measured with
// rays against the model itself. Dark joints and cavities come from here.
const RAYS=48,LEAF=4,LIFT=.0015
// Cosine-weighted directions around +Z, spread evenly (R2 sequence).
const fan=Array.from({length:RAYS},(_,i)=>{
  const u=(.5+i*.7548776662466927)%1,a=2*Math.PI*((.5+i*.5698402909980532)%1),r=Math.sqrt(u)
  return [r*Math.cos(a),r*Math.sin(a),Math.sqrt(1-u)]
})

// `t` holds nine numbers per triangle.
export class Rays{
  constructor(t){
    this.t=t
    const n=t.length/9,order=Uint32Array.from({length:n},(_,i)=>i)
    this.order=order
    this.mid=new Float32Array(n*3)
    for(let i=0;i<n;i++)for(let k=0;k<3;k++)this.mid[i*3+k]=(t[i*9+k]+t[i*9+3+k]+t[i*9+6+k])/3
    this.bounds=[];this.nodes=[]
    if(n)this.build(0,n)
    this.bounds=Float64Array.from(this.bounds)
    this.nodes=Int32Array.from(this.nodes)
    this.stack=new Int32Array(128)
  }
  build(from,to){
    const {t,order,mid}=this,at=this.nodes.length/2,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
    const cl=lo.slice(),ch=hi.slice()
    for(let i=from;i<to;i++){
      const f=order[i]
      for(let k=0;k<3;k++){
        for(let c=0;c<9;c+=3){const x=t[f*9+c+k];if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x}
        const m=mid[f*3+k];if(m<cl[k])cl[k]=m;if(m>ch[k])ch[k]=m
      }
    }
    this.nodes.push(0,0)
    this.bounds.push(...lo,...hi)
    let axis=0
    for(let k=1;k<3;k++)if(ch[k]-cl[k]>ch[axis]-cl[axis])axis=k
    if(to-from<=LEAF||ch[axis]-cl[axis]<1e-9){
      this.nodes[at*2]=-1-from
      this.nodes[at*2+1]=to-from
      return at
    }
    const half=order.subarray(from,to).sort((a,b)=>mid[a*3+axis]-mid[b*3+axis]).length>>1
    this.build(from,from+half)
    this.nodes[at*2]=this.build(from+half,to)
    return at
  }
  // Distance to the first triangle on the way, at most `reach`.
  first(x,y,z,dx,dy,dz,reach){
    const {t,order,nodes,bounds,stack}=this
    if(!nodes.length)return reach
    const ix=1/(dx||1e-12),iy=1/(dy||1e-12),iz=1/(dz||1e-12)
    let best=reach,top=0
    stack[top++]=0
    while(top){
      const n=stack[--top],b=n*6
      const x0=(bounds[b]-x)*ix,x1=(bounds[b+3]-x)*ix,y0=(bounds[b+1]-y)*iy,y1=(bounds[b+4]-y)*iy,z0=(bounds[b+2]-z)*iz,z1=(bounds[b+5]-z)*iz
      const near=Math.max(Math.min(x0,x1),Math.min(y0,y1),Math.min(z0,z1),0),far=Math.min(Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1),best)
      if(near>far)continue
      const a=nodes[n*2]
      if(a>=0){stack[top++]=a;stack[top++]=n+1;continue}
      for(let i=-1-a,end=i+nodes[n*2+1];i<end;i++){
        const o=order[i]*9
        const ax=t[o+3]-t[o],ay=t[o+4]-t[o+1],az=t[o+5]-t[o+2],bx=t[o+6]-t[o],by=t[o+7]-t[o+1],bz=t[o+8]-t[o+2]
        const px=dy*bz-dz*by,py=dz*bx-dx*bz,pz=dx*by-dy*bx,det=ax*px+ay*py+az*pz
        if(det>-1e-14&&det<1e-14)continue
        const inv=1/det,sx=x-t[o],sy=y-t[o+1],sz=z-t[o+2],u=(sx*px+sy*py+sz*pz)*inv
        if(u<0||u>1)continue
        const qx=sy*az-sz*ay,qy=sz*ax-sx*az,qz=sx*ay-sy*ax,v=(dx*qx+dy*qy+dz*qz)*inv
        if(v<0||u+v>1)continue
        const d=(bx*qx+by*qy+bz*qz)*inv
        if(d>1e-6&&d<best)best=d
      }
    }
    return best
  }
  // 1 where nothing is near, towards 0 in a slot. Close things count most.
  open(x,y,z,nx,ny,nz,reach){
    const s=nz<0?-1:1,a=-1/(s+nz),b=nx*ny*a
    const ux=1+s*nx*nx*a,uy=s*b,uz=-s*nx,vx=b,vy=s+ny*ny*a,vz=-ny
    let dark=0
    for(const [p,q,r] of fan){
      const d=this.first(x+nx*LIFT,y+ny*LIFT,z+nz*LIFT,ux*p+vx*q+nx*r,uy*p+vy*q+ny*r,uz*p+vz*q+nz*r,reach)
      if(d<reach){const f=1-d/reach;dark+=f*(2-f)}
    }
    return 1-dark/RAYS
  }
}
