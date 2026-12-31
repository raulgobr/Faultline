import {Mesh,vertex} from '../../src/game/automotive-mesh.js'

// A bench for steelwork: rolled sections, pipes, flanges, bolts and railings, each
// with as few corners as it can have, because the works consist of nothing else.
// Everything is in metres. A piece goes straight into the mesh of its finish.
export const TAU=Math.PI*2
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
export const sub=(a,b)=>add(a,b,-1)
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const size=a=>Math.hypot(a[0],a[1],a[2])
export const norm=a=>{const l=size(a)||1;return [a[0]/l,a[1]/l,a[2]/l]}
export const mid=(a,b,t=.5)=>add(a,sub(b,a),t)
export const polar=(a,r,y=0)=>[Math.sin(a)*r,y,Math.cos(a)*r]
export const span=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n)

// Two directions across `d`. The first is level where it can be, the second looks up.
export function across(d,up=[0,1,0]){
  const z=norm(d)
  let x=cross(up,z)
  if(size(x)<.02)x=cross([0,0,1],z)
  x=norm(x)
  return [x,cross(z,x)]
}

// --- sections: outlines [across, up], counter-clockwise, with their flat pieces ----
const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
export const flat=(w,h)=>rect(-w/2,-h/2,w/2,h/2)
export function beamH(w,h,t=.022,web=.014){
  const a=w/2,b=h/2,c=web/2
  const line=[[-a,-b],[a,-b],[a,t-b],[c,t-b],[c,b-t],[a,b-t],[a,b],[-a,b],[-a,b-t],[-c,b-t],[-c,t-b],[-a,t-b]]
  return Object.assign(line,{pieces:[rect(-a,-b,a,t-b),rect(-a,b-t,a,b),rect(-c,t-b,c,b-t)]})
}
export function angleL(w,h=w,t=.012){
  const line=[[0,0],[w,0],[w,t],[t,t],[t,h],[0,h]]
  return Object.assign(line,{pieces:[rect(0,0,w,t),rect(0,t,t,h)]})
}
export function channelU(w,h,t=.014){
  const a=h/2,line=[[0,-a],[w,-a],[w,t-a],[t,t-a],[t,a-t],[w,a-t],[w,a],[0,a]]
  return Object.assign(line,{pieces:[rect(0,-a,w,t-a),rect(0,a-t,w,a),rect(0,t-a,t,a-t)]})
}

export class Work{
  constructor(){this.sets=new Map()}
  of(finish){
    if(!this.sets.has(finish))this.sets.set(finish,new Mesh())
    return this.sets.get(finish)
  }
  parts(){return [...this.sets].filter(([,m])=>m.v.length)}
  // Another bench's work, moved, turned about the upright axis or mirrored.
  take(other,{at=[0,0,0],turn=0,scale=[1,1,1]}={}){
    const c=Math.cos(turn),s=Math.sin(turn),flip=scale[0]*scale[1]*scale[2]<0
    for(const [f,mesh] of other.sets){
      const copy=mesh.map(v=>{
        for(let k=0;k<3;k++){v[k]*=scale[k];v[3+k]/=scale[k]}
        const l=1/(Math.hypot(v[3],v[4],v[5])||1)
        const [x,z,nx,nz]=[v[0],v[2],v[3]*l,v[5]*l]
        v[0]=x*c+z*s+at[0];v[1]+=at[1];v[2]=z*c-x*s+at[2]
        v[3]=nx*c+nz*s;v[4]*=l;v[5]=nz*c-nx*s
      })
      if(flip)for(let i=0;i<copy.v.length;i+=3)[copy.v[i+1],copy.v[i+2]]=[copy.v[i+2],copy.v[i+1]]
      this.of(f).add(copy)
    }
    return this
  }
  // A flat convex polygon.
  face(f,points,n){
    const m=this.of(f),v=points.map(p=>vertex(p,n,p[0]+p[2],p[1]))
    for(let i=2;i<v.length;i++)m.tri(v[0],v[i-1],v[i])
  }
  // `skip` names faces that nobody will ever see, such as '-y'.
  box(f,at,dims,{x=[1,0,0],y=[0,1,0],z=[0,0,1],skip=''}={}){
    const axes=[x,y,z]
    for(let k=0;k<3;k++)for(const s of [-1,1]){
      if(skip.includes((s<0?'-':'+')+'xyz'[k]))continue
      const n=axes[k].map(v=>v*s),u=axes[(k+1)%3],w=axes[(k+2)%3],c=add(at,n,dims[k]/2),a=dims[(k+1)%3]/2,b=dims[(k+2)%3]/2
      this.face(f,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>add(add(c,u,i*a),w,j*b)),n)
    }
    return this
  }
  // A foundation with its upper edge taken off.
  plinth(f,[x,y,z],[w,h,d],cut=.05){
    const lo=(k)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*(w/2-k),0,z+j*(d/2-k)])
    const at=(ring,v)=>ring.map(p=>[p[0],v,p[2]]),a=at(lo(0),y),b=at(lo(0),y+h-cut),c=at(lo(cut),y+h)
    for(let i=0;i<4;i++){
      const j=(i+1)%4,out=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0]][i]
      this.face(f,[a[i],a[j],b[j],b[i]],out)
      this.face(f,[b[i],b[j],c[j],c[i]],norm(add(out,[0,1,0])))
    }
    this.face(f,c,[0,1,0])
    return this
  }
  // A rolled section from a to b. Without caps its ends stay open.
  bar(f,section,a,b,{up,caps=false}={}){
    const d=sub(b,a),z=norm(d),[x,y]=across(d,up),at=(p,[u,v])=>add(add(p,x,u),y,v),n=section.length
    for(let i=0;i<n;i++){
      const p=section[i],q=section[(i+1)%n],e=[q[0]-p[0],q[1]-p[1]],out=norm(add(x.map(v=>v*e[1]),y,-e[0]))
      this.face(f,[at(a,p),at(a,q),at(b,q),at(b,p)],out)
    }
    if(caps)for(const piece of section.pieces??[section]){
      this.face(f,piece.map(p=>at(a,p)),z.map(v=>-v))
      this.face(f,piece.map(p=>at(b,p)),z)
    }
    return this
  }
  // A plate of any convex outline, `points` in space, `thick` along its normal.
  plate(f,points,thick){
    const n=norm(cross(sub(points[1],points[0]),sub(points[2],points[0]))),up=points.map(p=>add(p,n,thick/2)),low=points.map(p=>add(p,n,-thick/2))
    const c=points.reduce((s,p)=>add(s,p,1/points.length),[0,0,0])
    this.face(f,up,n)
    this.face(f,low,n.map(v=>-v))
    points.forEach((p,i)=>{
      const j=(i+1)%points.length
      let out=norm(cross(sub(points[j],p),n))
      if(sub(mid(p,points[j]),c).reduce((s,v,k)=>s+v*out[k],0)<0)out=out.map(v=>-v)
      this.face(f,[low[i],low[j],up[j],up[i]],out)
    })
    return this
  }
  // Rings of corners become a skin. Each ring is a list of [point, normal].
  skin(f,rings,closed=true){
    const m=this.of(f),grid=rings.map((ring,j)=>ring.map(([p,n],i)=>vertex(p,n,i/ring.length,j)))
    for(let j=1;j<grid.length;j++){
      const a=grid[j-1],b=grid[j],n=a.length
      for(let i=0;i<(closed?n:n-1);i++){const k=(i+1)%n;m.quad(a[i],a[k],b[k],b[i])}
    }
    return this
  }
  tube(f,a,b,r,{n=8,r1=r,caps='',up}={}){
    const d=sub(b,a),z=norm(d),[x,y]=across(d,up),lean=(r-r1)/size(d)
    const ring=(p,q)=>span(0,TAU,n).slice(0,n).map(t=>{
      const o=add(x.map(v=>v*Math.cos(t)),y,Math.sin(t))
      return [add(p,o,q),norm(add(o,z,lean))]
    })
    this.skin(f,[ring(a,r),ring(b,r1)])
    if(caps.includes('a'))this.face(f,ring(a,r).map(v=>v[0]),z.map(v=>-v))
    if(caps.includes('b'))this.face(f,ring(b,r1).map(v=>v[0]),z)
    return this
  }
  // A pipe through the points with round corners.
  pipe(f,points,r,{n=8,bend=r*2.4,steps=3,caps=''}={}){
    const path=[[points[0],norm(sub(points[1],points[0]))]]
    for(let i=1;i<points.length-1;i++){
      const p=points[i],a=norm(sub(p,points[i-1])),b=norm(sub(points[i+1],p))
      const k=Math.min(bend,size(sub(p,points[i-1]))*.49,size(sub(points[i+1],p))*.49)
      for(let j=0;j<=steps;j++){
        const t=j/steps,q=mid(mid(add(p,a,-k),p,t),mid(p,add(p,b,k),t),t)
        path.push([q,norm(mid(a,b,t))])
      }
    }
    path.push([points.at(-1),norm(sub(points.at(-1),points.at(-2)))])
    // The frame is carried along, so the pipe does not twist.
    let x=across(path[0][1])[0]
    const rings=path.map(([p,z])=>{
      x=norm(add(x,z,-(x[0]*z[0]+x[1]*z[1]+x[2]*z[2])))
      const y=cross(z,x)
      return span(0,TAU,n).slice(0,n).map(t=>{
        const o=add(x.map(v=>v*Math.cos(t)),y,Math.sin(t))
        return [add(p,o,r),o]
      })
    })
    this.skin(f,rings)
    if(caps.includes('a'))this.face(f,rings[0].map(v=>v[0]),path[0][1].map(v=>-v))
    if(caps.includes('b'))this.face(f,rings.at(-1).map(v=>v[0]),path.at(-1)[1])
    return this
  }
  // Turned on a lathe: [radius, height] pairs round `axis`. Edges stay sharp unless `smooth`.
  turn(f,profile,{at=[0,0,0],axis=[0,1,0],n=12,smooth=false,from=0,to=TAU}={}){
    const z=norm(axis),[x,y]=across(axis),whole=to-from>TAU-.001,sides=span(from,to,n).slice(0,whole?n:n+1)
    const slope=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[1]-a[1])/l,(a[0]-b[0])/l]}
    const ring=([r,h],[out,up])=>sides.map(t=>{
      const o=add(x.map(v=>v*Math.cos(t)),y,Math.sin(t))
      return [add(add(at,o,r),z,h),norm(add(o.map(v=>v*out),z,up))]
    })
    const seg=profile.slice(1).map((p,i)=>slope(profile[i],p))
    if(smooth)this.skin(f,profile.map((p,i)=>{
      const a=seg[Math.max(0,i-1)],b=seg[Math.min(seg.length-1,i)]
      return ring(p,[a[0]+b[0],a[1]+b[1]])
    }),whole)
    else seg.forEach((s,i)=>this.skin(f,[ring(profile[i],s),ring(profile[i+1],s)],whole))
    return this
  }
  // The head of a bolt or a nut: six sides and a cap that share their corners.
  bolt(f,at,axis,r,h=r*1.3){
    const z=norm(axis),[x,y]=across(axis),m=this.of(f),low=[],top=[]
    for(let i=0;i<6;i++){
      const t=i/6*TAU,o=add(x.map(v=>v*Math.cos(t)),y,Math.sin(t)),p=add(at,o,r)
      low.push(vertex(p,o));top.push(vertex(add(p,z,h),norm(add(o,z,1.6))))
    }
    for(let i=0;i<6;i++){const k=(i+1)%6;m.quad(low[i],low[k],top[k],top[i])}
    for(let i=2;i<6;i++)m.tri(top[0],top[i-1],top[i])
    return this
  }
  // A circle of bolts around `at`.
  bolts(f,at,axis,radius,count,r,{h,from=0}={}){
    const [x,y]=across(axis)
    for(let i=0;i<count;i++){
      const t=from+i/count*TAU
      this.bolt(f,add(add(at,x,Math.cos(t)*radius),y,Math.sin(t)*radius),axis,r,h)
    }
    return this
  }
  // Two flanges face to face on a pipe of radius r, with their studs.
  flanges(f,at,axis,r,{n=14,studs=8,bolts=null,wide=r*1.55,thick=Math.max(.035,r*.16)}={}){
    const z=norm(axis),gap=.008
    this.turn(f,[[r,-thick-gap],[wide,-thick-gap],[wide,-gap],[r,-gap]],{at,axis,n})
    this.turn(f,[[r,gap],[wide,gap],[wide,thick+gap],[r,thick+gap]],{at,axis,n})
    if(bolts!==null){
      const R=(r+wide)*.53,s=Math.max(.012,r*.075)
      this.bolts(bolts,add(at,z,thick+gap),z,R,studs,s)
      this.bolts(bolts,add(at,z,-thick-gap),z.map(v=>-v),R,studs,s)
    }
    return this
  }
  // A hand wheel, seen along `axis`.
  wheel(f,at,axis,r,{n=14,spokes=3,rim=r*.09}={}){
    const [x,y]=across(axis),z=norm(axis),point=(t,k)=>{
      const o=add(x.map(v=>v*Math.cos(t)),y,Math.sin(t)),b=k/5*TAU,m=norm(add(o.map(v=>v*Math.cos(b)),z,Math.sin(b)))
      return [add(add(at,o,r),m,rim),m]
    }
    this.skin(f,span(0,TAU,n).map(t=>[0,1,2,3,4].map(k=>point(t,k))))
    for(let i=0;i<spokes;i++){
      const o=t=>add(x.map(v=>v*Math.cos(t)),y,Math.sin(t)),t=i/spokes*TAU+.3
      this.tube(f,at,add(at,o(t),r),rim*.8,{n:4})
    }
    this.tube(f,add(at,z,-rim*1.4),add(at,z,rim*1.8),rim*1.9,{n:6,caps:'b'})
    return this
  }
}
// How much a list of [finish, mesh] pairs holds.
export const triangles=parts=>parts.reduce((n,[,m])=>n+m.triangles,0)
