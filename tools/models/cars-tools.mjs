import {Mesh,vertex,unit,cross,mix,sweep,cut,dense} from '../../src/game/automotive-mesh.js'

// Helpers for the close-up coachwork. A surface is described by a function
// on(a,b,lift) in flat coordinates: metres along the car, metres up. Gaps and
// openings are drawn in that plane and then laid onto the real curve.
export const plus=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
export const minus=(a,b)=>plus(a,b,-1)
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const at=v=>[v[0],v[1],v[2]]
export const normal=v=>[v[3],v[4],v[5]]
export const span=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])

// A cross-section from bare points, travelled from the + side to the - side
// of the path. Corners sharper than about fifty degrees stay sharp.
export function section(points,fold=.62){
  const face=points.slice(1).map((q,i)=>{
    const [x,y]=points[i],l=Math.hypot(q[0]-x,q[1]-y)||1
    return [(q[1]-y)/l,(x-q[0])/l]
  })
  return points.flatMap((p,i)=>{
    const a=face[i-1]||face[i],b=face[i]||a
    if(a[0]*b[0]+a[1]*b[1]<fold)return [[...p,...a],[...p,...b]]
    const n=[a[0]+b[0],a[1]+b[1]],l=Math.hypot(...n)||1
    return [[...p,n[0]/l,n[1]/l]]
  })
}
// The same path moved sideways in its own plane, + is left of the way.
export function offset(path,d,closed=false){
  const n=path.length,dir=(p,q)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1])||1;return [(q[0]-p[0])/l,(q[1]-p[1])/l]}
  return path.map((p,i)=>{
    const before=closed?path[(i+n-1)%n]:path[i-1],after=closed?path[(i+1)%n]:path[i+1]
    const u=dir(before||p,before?p:after),v=dir(after?p:before,after||p)
    const a=[-u[1],u[0]],b=[-v[1],v[0]],m=[a[0]+b[0],a[1]+b[1]],l=Math.hypot(...m)||1
    const k=d/Math.max(.45,(m[0]*a[0]+m[1]*a[1])/l)/l
    return [p[0]+m[0]*k,p[1]+m[1]*k]
  })
}
// Sheet metal ends in a small radius and a flange that runs down into the
// dark. `edge` are the last flat points, `toward` lies across the gap.
export function rolled(edge,toward,{r=.003,depth=.016,closed=false}={}){
  // Where the gap closes to nothing, the edge keeps the way of its neighbour.
  const across=edge.map((v,i)=>{const n=normal(v),way=minus(at(toward[i]),at(v));return plus(way,n,-dot(way,n))})
  const heading=i=>{
    for(let d=0;d<edge.length;d++)for(const w of [across[i-d],across[i+d]])if(w&&Math.hypot(...w)>1e-5)return unit(...w)
    return normal(edge[i])
  }
  const mesh=new Mesh(),rings=edge.map((v,i)=>{
    const p=at(v),n=normal(v),g=heading(i)
    const ring=(x,y,k)=>vertex(plus(plus(p,g,x),n,-y),unit(...plus(n.map(t=>t*(1-k)),g,k)),v[2]*.2+.5,v[1])
    return [ring(0,0,0),ring(r,r*.9,1),ring(r,depth,1)]
  })
  const n=edge.length
  for(let i=0;i<(closed?n:n-1);i++){
    const a=rings[i],b=rings[(i+1)%n]
    for(let k=0;k<2;k++)mesh.quad(a[k],b[k],b[k+1],a[k+1])
  }
  return mesh
}
const strip=(w,lift)=>[[w/2,lift,0,1],[-w/2,lift,0,1]]
const slot=([a,b],[c,d],w)=>{
  const l=Math.hypot(c-a,d-b)||1,x=(c-a)/l*w/2,y=(d-b)/l*w/2
  return [[a-x+y,b-y-x],[c+x+y,d+y-x],[c+x-y,d+y+x],[a-x-y,b-y+x]]
}

// A last look at every triangle: a corner whose smoothed normal has vanished
// takes the one of its face, and slivers without a face go.
export function mended(mesh){
  const out=new Mesh(),whole=v=>Math.abs(Math.hypot(v[3],v[4],v[5])-1)<.05
  for(let i=0;i<mesh.v.length;i+=3){
    const tri=mesh.v.slice(i,i+3)
    if(tri.every(whole)){out.v.push(...tri);continue}
    const [a,b,c]=tri,face=cross(minus(b,a),minus(c,a)),l=Math.hypot(...face)
    if(l>1e-10)out.v.push(...tri.map(v=>whole(v)?v:vertex(at(v),face.map(x=>x/l),v[6],v[7],v[8],v[9])))
  }
  return out
}
// The two halves of a mesh, below and above a height.
export function parted(mesh,y){
  const halves=[new Mesh(),new Mesh()]
  for(let i=0;i<mesh.v.length;i+=3)halves.forEach((out,side)=>{
    const poly=[]
    for(let k=0;k<3;k++){
      const a=mesh.v[i+k],b=mesh.v[i+(k+1)%3],s=side?1:-1,d=(a[1]-y)*s,e=(b[1]-y)*s
      if(d>=0)poly.push(a)
      if(d*e<0){
        const c=a.map((x,j)=>mix(x,b[j],d/(d-e)))
        poly.push(vertex(at(c),unit(...normal(c)),c[6],c[7],c[8],c[9]))
      }
    }
    for(let k=2;k<poly.length;k++)out.tri(poly[0],poly[k-1],poly[k])
  })
  return halves
}
// A box with five faces, for things in the dark. `up` tells which end is seen.
export function crate([x,y,z],[w,h,d],up=1){
  const mesh=new Mesh(),face=(n,corners)=>mesh.quad(...corners.map(([a,b,c])=>vertex([x+a*w/2,y+b*h/2,z+c*d/2],n)))
  face([0,up,0],[[-1,up,-1],[-1,up,1],[1,up,1],[1,up,-1]])
  for(const s of [-1,1]){
    face([s,0,0],[[s,-1,-1],[s,-1,1],[s,1,1],[s,1,-1]])
    face([0,0,s],[[-1,-1,s],[1,-1,s],[1,1,s],[-1,1,s]])
  }
  return mesh
}

// One pressed panel with everything that is cut into it.
export class Panel{
  constructor(mesh,on){
    this.paint=mesh
    this.on=on
    this.grid=new Set(mesh.v)
    this.dark=new Mesh()
    this.edges=new Mesh()
  }
  take(outline){
    const [inside,outside]=cut(this.paint,outline)
    this.paint=outside
    return inside
  }
  // A shut gap along a path: the slit, the dark below it, and on request the
  // two rolled edges. Junctions leave one side out and add it themselves.
  gap(path,{w=.005,r=.003,sides=[1,-1],step=.1,depth=.016,closed=false}={}){
    const line=dense(path,step,closed),wide=w+2*r
    const ends=closed?[...path,path[0]]:path
    ends.slice(1).forEach((p,i)=>this.take(slot(ends[i],p,wide)))
    this.dark.add(sweep(line.map(([a,b])=>this.on(a,b,-.011)),strip(wide+.03,0),{closed}))
    for(const s of sides)this.edges.add(this.edge(line,s*wide/2,{r,depth,closed}))
  }
  edge(line,d,{r=.003,depth=.016,closed=false}={}){
    const mids=line.map(([a,b])=>this.on(a,b))
    return rolled(offset(line,d,closed).map(([a,b])=>this.on(a,b)),mids,{r,depth,closed})
  }
  // An opening with a rolled rim. Returns the piece that was taken out.
  hole(outline,{r=.004,depth=.014,step=.09}={}){
    const line=dense(outline,step),wide=offset(line,-r,true)
    const [x,y]=[0,1].map(k=>outline.reduce((sum,p)=>sum+p[k],0)/outline.length)
    this.edges.add(rolled(wide.map(([a,b])=>this.on(a,b)),line.map(([a,b])=>this.on(mix(a,x,.05),mix(b,y,.05))),{r,depth,closed:true}))
    return this.take(offset(outline,-r,true))
  }
  // Cutting splits flat facets, so the new corners go back onto the curve.
  snap(mesh=this.paint){
    const done=new Map()
    return new Mesh(mesh.v.map(v=>{
      if(this.grid.has(v))return v
      let w=done.get(v)
      if(!w)done.set(v,w=this.exact(v))
      return w
    }))
  }
  exact(v){
    const w=this.on(v[8],v[9]),out=vertex(at(w),normal(w),v[6],v[7],v[8],v[9])
    return span(w,v)<.02?out:v
  }
}
// Frames a path of surface points so that x runs away from `centre`.
export function around(path,centre){
  let sum=0
  path.forEach((p,i)=>{
    const q=path[(i+1)%path.length],side=cross(normal(p),minus(q,p))
    sum+=dot(side,minus(p,centre))
  })
  return sum>=0?path:path.slice().reverse()
}
