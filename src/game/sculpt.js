// Soft organic shapes from distance fields. A field takes a point in metres
// and is negative inside. Blending fields gives one continuous skin where a
// shoulder runs into an arm. Meshes sample that skin once, at startup, and
// coarser levels of detail sample the same field, so silhouettes agree.
const {sin,cos,sqrt,abs,min,max,PI}=Math
const FOLDS=.924

export const egg=(x,y,z,a,b=a,c=a)=>(px,py,pz)=>{
  const u=(px-x)/a,v=(py-y)/b,w=(pz-z)/c
  const k=sqrt(u*u+v*v+w*w)
  if(k<1e-6)return -min(a,b,c)
  const p=u/a,q=v/b,r=w/c
  return k*(k-1)/sqrt(p*p+q*q+r*r)
}
// A capsule that tapers from one radius to another. Flat squeezes its depth.
export const bone=(ax,ay,az,bx,by,bz,ra,rb=ra,flat=1)=>{
  const dx=bx-ax,dy=by-ay,dz=(bz-az)/flat,len=dx*dx+dy*dy+dz*dz
  return (px,py,pz)=>{
    const x=px-ax,y=py-ay,z=(pz-az)/flat
    const t=max(0,min(1,(x*dx+y*dy+z*dz)/len))
    const u=x-t*dx,v=y-t*dy,w=z-t*dz
    return (sqrt(u*u+v*v+w*w)-ra-(rb-ra)*t)*min(1,flat)
  }
}
export const slab=(x,y,z,a,b,c,r)=>(px,py,pz)=>{
  const u=abs(px-x)-a+r,v=abs(py-y)-b+r,w=abs(pz-z)-c+r
  const p=max(u,0),q=max(v,0),s=max(w,0)
  return sqrt(p*p+q*q+s*s)+min(0,max(u,v,w))-r
}
export const mirror=(make,...a)=>{
  const f=make(...a)
  return (x,y,z)=>f(abs(x),y,z)
}
const melt=(a,b,k)=>{
  const h=max(k-abs(a-b),0)/k
  return min(a,b)-h*h*k*.25
}
export const blend=(k,...fields)=>(x,y,z)=>{
  let d=fields[0](x,y,z)
  for(let i=1;i<fields.length;i++)d=melt(d,fields[i](x,y,z),k)
  return d
}
export const carve=(k,body,...cuts)=>(x,y,z)=>{
  let d=-body(x,y,z)
  for(const cut of cuts)d=melt(d,cut(x,y,z),k)
  return -d
}
// Cloth thickness, folds and pockets move the skin along its own normal.
export const swell=(body,amount)=>(x,y,z)=>body(x,y,z)-(typeof amount==='number'?amount:amount(x,y,z))

// Find where a ray from inside leaves the field. False position closes in
// quickly on these smooth shapes, halving the stale end keeps it safe.
function skin(field,ox,oy,oz,dx,dy,dz,reach){
  let near=0,far=reach,a=field(ox,oy,oz),b=field(ox+dx*far,oy+dy*far,oz+dz*far),t=0
  if(a>=0)return 0
  for(let i=0;i<14&&far-near>.0004;i++){
    t=i%4===3?(near+far)*.5:near+(far-near)*a/(a-b)
    const f=field(ox+dx*t,oy+dy*t,oz+dz*t)
    if(abs(f)<.0003)break
    if(f<0){near=t;a=f;b*=.5}
    else{far=t;b=f;a*=.5}
  }
  return t
}
export function slope(field,x,y,z,h=.0012){
  // Four samples on a tetrahedron cost less than six on the axes.
  const a=field(x+h,y-h,z-h),b=field(x-h,y-h,z+h),c=field(x-h,y+h,z-h),d=field(x+h,y+h,z+h)
  const u=a-b-c+d,v=c+d-a-b,w=b+d-a-c,n=1/(sqrt(u*u+v*v+w*w)||1)
  return [u*n,v*n,w*n]
}

// Collects triangles in metres. finish() scales them to the unit box used by
// every instanced mesh and keeps the metric normals.
export class Sculpt{
  constructor(){this.out=[]}
  tri(a,b,c){
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,area=x*x+y*y+z*z
    if(area<1e-16)return
    // A crease can leave an averaged normal behind its own face.
    const flat=1/sqrt(area)
    for(const p of [a,b,c]){
      let nx=p[3],ny=p[4],nz=p[5]
      const facing=(nx*x+ny*y+nz*z)*flat
      if(facing<.05){
        const k=.1-facing
        nx+=x*flat*k;ny+=y*flat*k;nz+=z*flat*k
        const n=1/sqrt(nx*nx+ny*ny+nz*nz)
        nx*=n;ny*=n;nz*=n
      }
      this.out.push(p[0],p[1],p[2],nx,ny,nz,p[6])
    }
  }
  // Wrap a field in rings. A row is [height, tilt in degrees, x, z]: rays leave
  // that point on the axis, level or tilted up and down towards the poles.
  // Columns are a count or a list of angles in degrees, clockwise from the front.
  // Ends stay open where another part covers them, or close with a flat fan.
  // turn shifts u, which moves the seams of a garment from the front to its sides.
  // along:'z' lays the axis down, for shoes and other long low shapes.
  wrap(field,rows,columns,{reach=.5,bottom='open',top='open',along='y',turn=0}={}){
    const angles=typeof columns==='number'?Array.from({length:columns},(_,i)=>i*2*PI/columns):columns.map(a=>a*PI/180)
    const n=angles.length,lying=along==='z'
    // A coarse ring cuts inside the curve it samples. Meet it half way.
    const fat=1+.5*(1/cos(PI/max(n,5))-1)
    const rings=rows.map(([height,tilt=0,x=0,z=0])=>{
      const e=tilt*PI/180,level=cos(e),rise=sin(e)
      return angles.map((a,i)=>{
        const side=level*sin(a),front=level*cos(a)
        const o=lying?[x,z,height]:[x,height,z],d=lying?[side,-front,rise]:[side,rise,front]
        const t=skin(field,...o,...d,reach)
        const g=slope(field,o[0]+d[0]*t,o[1]+d[1]*t,o[2]+d[2]*t)
        const k=t*(1+(fat-1)*level)
        return [o[0]+d[0]*k,o[1]+d[1]*k,o[2]+d[2]*k,...g,i/n+turn]
      })
    })
    const last=rings.length-1
    for(let j=0;j<last;j++)for(let i=0;i<n;i++){
      const p=rings[j][i],q=rings[j+1][i]
      let r=rings[j][(i+1)%n],s=rings[j+1][(i+1)%n]
      if(i===n-1){r=[...r];s=[...s];r[6]=s[6]=1+turn}
      this.tri(p,r,q)
      this.tri(q,r,s)
    }
    for(const [j,kind] of [[0,bottom],[last,top]])if(kind==='flat'){
      const ring=rings[j],sign=j?1:-1,normal=lying?[0,0,sign]:[0,sign,0]
      const mid=[0,1,2].map(k=>ring.reduce((sum,p)=>sum+p[k],0)/n)
      const at=p=>[p[0],p[1],p[2],...normal,.25]
      for(let i=0;i<n;i++){
        const p=at(ring[i]),q=at(ring[(i+1)%n])
        this.tri([...mid,...normal,.25],j?p:q,j?q:p)
      }
    }
    return this
  }
  // Lay a thin sheet over a field, seen from the front or the back. The
  // outline gives x and y for u and v from 0 to 1. Used for shirt fronts,
  // straps, eyes and brows, which sit just above the surface below.
  sheet(field,outline,columns,rows,lift=.002,{back=false,from=.32}={}){
    const sign=back?-1:1
    const grid=Array.from({length:rows+1},(_,j)=>Array.from({length:columns+1},(_,i)=>{
      const [x,y]=outline(i/columns,j/rows)
      const z=sign*skin(field,x,y,0,0,0,sign,from),g=slope(field,x,y,z)
      return [x+g[0]*lift,y+g[1]*lift,z+g[2]*lift,...g,i/columns]
    }))
    for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
      const p=grid[j][i],r=grid[j][i+1],q=grid[j+1][i],s=grid[j+1][i+1]
      if((r[0]-p[0])*(q[1]-p[1])*sign>0||(s[0]-q[0])*(q[1]-p[1])*sign>0){this.tri(p,r,q);this.tri(q,r,s)}
      else {this.tri(p,q,r);this.tri(q,s,r)}
    }
    return this
  }
  // A flat ribbon that follows a list of points, facing away from the axis.
  ribbon(points,width,lift=0){
    const edge=points.map((p,i)=>{
      const a=points[max(0,i-1)],b=points[min(points.length-1,i+1)]
      const t=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],n=[p[0]*(p[3]??1),(p[4]??0),p[2]*(p[3]??1)]
      const k=1/(sqrt(n[0]**2+n[1]**2+n[2]**2)||1),m=n.map(v=>v*k)
      const s=[t[1]*m[2]-t[2]*m[1],t[2]*m[0]-t[0]*m[2],t[0]*m[1]-t[1]*m[0]]
      const l=width*.5/(sqrt(s[0]**2+s[1]**2+s[2]**2)||1)
      const at=q=>[p[0]+s[0]*l*q+m[0]*lift,p[1]+s[1]*l*q+m[1]*lift,p[2]+s[2]*l*q+m[2]*lift,...m,q>0?1:0]
      return [at(-1),at(1)]
    })
    for(let i=0;i<edge.length-1;i++){
      const [a,b]=edge[i],[c,d]=edge[i+1]
      this.tri(a,c,b);this.tri(b,c,d)
    }
    return this
  }
  // [centre x, y, z, width, height, depth] of the nominal box in the frame of
  // the joint. Shadows and the software renderer draw that box. Between two
  // joints v spans whole periods of the cloth folds in the shader, so a sleeve
  // or trouser leg shows no line where its halves meet.
  finish([cx,cy,cz,w,h,d],joints){
    const {out}=this,count=out.length/7,data=new Float32Array(count*8)
    let lo=Infinity,hi=-Infinity
    for(let i=0;i<count;i++){lo=min(lo,out[i*7+1]);hi=max(hi,out[i*7+1])}
    const from=joints?joints[0]:lo,span=joints?(joints[1]-joints[0])/FOLDS:hi-lo||1
    for(let i=0;i<count;i++){
      const a=i*7,b=i*8
      data[b]=(out[a]-cx)/w;data[b+1]=(out[a+1]-cy)/h;data[b+2]=(out[a+2]-cz)/d
      data[b+3]=out[a+3];data[b+4]=out[a+4];data[b+5]=out[a+5]
      data[b+6]=out[a+6];data[b+7]=(out[a+1]-from)/span
    }
    return data
  }
}
