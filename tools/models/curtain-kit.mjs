import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,vertex,unit} from '../../src/game/automotive-mesh.js'

// The tools the facade bays are built with. A bay is 5.2 x 4 m. Across it x
// runs from -2.6 to 2.6, heights y are metres above the floor, z points to
// the street. FRONT is the plane of the flat panel that a bay replaces, BACK
// the side of the panel that faces the room.
export const W=5.2,H=4,HALF=W/2,FRONT=.18,BACK=-.18

// What the facade shader paints is told by the signs of the texture
// coordinate, see src/render/materials/facade-curtain.js: a pane with its room,
// the wall in the colours of the building, a window frame, a panel between two
// windows. Both signs positive is the flat picture of old.
const inside=t=>Math.min(.9985,Math.max(.0015,t))
const across=x=>inside(x/W+.5),up=y=>inside(y/H)
const PAINT={
  glass:(x,y)=>[-across(x),up(y)],
  wall:(x,y)=>[across(x),-up(y)],
  trim:(x,y)=>[2+across(x),-up(y)],
  panel:(x,y)=>[-across(x),-up(y)],
  section:(x,y)=>[across(x),up(y)],
  room:(x,y)=>[1-across(x),up(y)]
}
// Edges shorter than this are the rounding between two faces.
const SOFT=.0095
const turnOf=(a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y)||1;return [-y/l,x/l,l]}
// The normals at both ends of every edge of an outline. A short edge blends
// between its neighbours, which reads as a small radius.
function outlineNormals(points,sign=1){
  const flat=points.slice(1).map((p,i)=>turnOf(points[i],p))
  return flat.map(([x,y,l],i)=>{
    const own=[x*sign,y*sign]
    if(l>SOFT)return [own,own]
    const pick=n=>n&&n[2]>SOFT?[n[0]*sign,n[1]*sign]:own
    return [pick(flat[i-1]),pick(flat[i+1])]
  })
}

export class Bay{
  constructor(){this.meshes=new Map()}
  // kind is a finish number, or the name of one of the paints above.
  put(kind,corners,normals){
    const finish=typeof kind==='string'?F.OWN:kind,paint=PAINT[kind]??((x,y)=>[x,y])
    let mesh=this.meshes.get(finish)
    if(!mesh)this.meshes.set(finish,mesh=new Mesh())
    const many=Array.isArray(normals[0])
    const v=corners.map(([x,y,z],i)=>vertex([x,y-H/2,z],unit(...(many?normals[i]:normals)),...paint(x,y)))
    if(v.length===3)mesh.tri(...v)
    else mesh.quad(...v)
    return this
  }
  get parts(){return [...this.meshes]}
  get triangles(){return this.parts.reduce((n,[,m])=>n+m.triangles,0)}

  // A profile drawn out along x or y. Its points are [across, z], listed from
  // left to right or from below, so that the outside is on the left of the way.
  bar(kind,axis,from,to,points,{ends=0}={}){
    const at=axis==='y'?([p,z],t)=>[p,t,z]:([p,z],t)=>[t,p,z]
    const way=axis==='y'?([a,b])=>[a,0,b]:([a,b])=>[0,a,b]
    outlineNormals(points).forEach(([n,m],i)=>{
      const p=points[i],q=points[i+1]
      this.put(kind,[at(p,from),at(p,to),at(q,to),at(q,from)],[way(n),way(n),way(m),way(m)])
    })
    // ends: 1 closes the far end, -1 the near one, 2 both.
    for(const [t,s] of [[from,-1],[to,1]])if(ends===2||ends===s){
      const normal=axis==='y'?[0,s,0]:[s,0,0]
      for(let i=2;i<points.length;i++)this.put(kind,[at(points[0],t),at(points[i-1],t),at(points[i],t)],normal)
    }
    return this
  }
  // Rectangles inside each other, [inset, z] from the outside in: gaskets,
  // window frames, reveals and folded panels with mitred corners.
  ring(kind,[x0,x1,y0,y1],loops){
    outlineNormals(loops).forEach(([n,m],i)=>{
      const [a,z]=loops[i],[b,w]=loops[i+1]
      const o=[[x0+a,y0+a,z],[x1-a,y0+a,z],[x1-a,y1-a,z],[x0+a,y1-a,z]]
      const p=[[x0+b,y0+b,w],[x1-b,y0+b,w],[x1-b,y1-b,w],[x0+b,y1-b,w]]
      const side=[[0,1],[-1,0],[0,-1],[1,0]]
      for(let k=0;k<4;k++){
        const l=(k+1)%4,[sx,sy]=side[k],f=v=>[sx*v[0],sy*v[0],v[1]]
        this.put(kind,[o[k],o[l],p[l],p[k]],[f(n),f(n),f(m),f(m)])
      }
    })
    return this
  }
  // A flat sheet facing the street. A rim keeps the shade of the frame at the
  // edges, else it would darken all of the sheet.
  sheet(kind,[x0,x1,y0,y1],z,rim=.11){
    const r=Math.min(rim,(x1-x0)*.3,(y1-y0)*.3)
    if(!rim)return this.put(kind,[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],[0,0,1])
    const xs=[x0,x0+r,x1-r,x1],ys=[y0,y0+r,y1-r,y1]
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)
      this.put(kind,[[xs[i],ys[j],z],[xs[i+1],ys[j],z],[xs[i+1],ys[j+1],z],[xs[i],ys[j+1],z]],[0,0,1])
    return this
  }
  // An upright or level box without the side that touches the wall.
  box(kind,[x0,x1],[y0,y1],[z0,z1],{bevel=0,skip=''}={}){
    const b=bevel
    if(!skip.includes('f'))this.put(kind,[[x0+b,y0+b,z1],[x1-b,y0+b,z1],[x1-b,y1-b,z1],[x0+b,y1-b,z1]],[0,0,1])
    const edge=(out,a,c,d,e)=>{
      if(b)this.put(kind,[a,c,d.map((v,i)=>v+(i===2?-b:0)),e.map((v,i)=>v+(i===2?-b:0))],[[0,0,1],[0,0,1],out,out])
    }
    if(b){
      edge([0,-1,0],[x0+b,y0+b,z1],[x1-b,y0+b,z1],[x1,y0,z1],[x0,y0,z1])
      edge([0,1,0],[x0+b,y1-b,z1],[x1-b,y1-b,z1],[x1,y1,z1],[x0,y1,z1])
      edge([-1,0,0],[x0+b,y0+b,z1],[x0+b,y1-b,z1],[x0,y1,z1],[x0,y0,z1])
      edge([1,0,0],[x1-b,y0+b,z1],[x1-b,y1-b,z1],[x1,y1,z1],[x1,y0,z1])
    }
    const t=z1-b
    if(!skip.includes('d'))this.put(kind,[[x0,y0,z0],[x1,y0,z0],[x1,y0,t],[x0,y0,t]],[0,-1,0])
    if(!skip.includes('u'))this.put(kind,[[x0,y1,z0],[x1,y1,z0],[x1,y1,t],[x0,y1,t]],[0,1,0])
    if(!skip.includes('l'))this.put(kind,[[x0,y0,z0],[x0,y1,z0],[x0,y1,t],[x0,y0,t]],[-1,0,0])
    if(!skip.includes('r'))this.put(kind,[[x1,y0,z0],[x1,y1,z0],[x1,y1,t],[x1,y0,t]],[1,0,0])
    return this
  }
  // Round heads: screws, bolts, tie holes. h below zero sinks it.
  stud(kind,x,y,z,r,h,n=6,top=kind){
    const at=(i,s,d)=>{const a=(i+.5)*Math.PI*2/n;return [x+Math.cos(a)*r*s,y+Math.sin(a)*r*s,z+d]}
    for(let i=0;i<n;i++){
      const a=(i+1)*Math.PI*2/n,o=[Math.cos(a)*Math.sign(h),Math.sin(a)*Math.sign(h),0],s=h>0?1:.8
      this.put(kind,[at(i,1,0),at(i+1,1,0),at(i+1,s,h),at(i,s,h)],o)
      if(i>1)this.put(top,[at(0,s,h),at(i-1,s,h),at(i,s,h)],[0,0,1])
    }
    return this
  }
  // A thin round or square rod between two points.
  rod(kind,a,b,r,n=5){
    const d=unit(b[0]-a[0],b[1]-a[1],b[2]-a[2]),s=Math.abs(d[1])<.9?[0,1,0]:[1,0,0]
    const u=unit(d[1]*s[2]-d[2]*s[1],d[2]*s[0]-d[0]*s[2],d[0]*s[1]-d[1]*s[0])
    const v=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]]
    const way=i=>{const t=i*Math.PI*2/n;return [0,1,2].map(k=>u[k]*Math.cos(t)+v[k]*Math.sin(t))}
    for(let i=0;i<n;i++){
      const p=way(i),q=way(i+1),at=(o,w)=>[0,1,2].map(k=>o[k]+w[k]*r)
      this.put(kind,[at(a,p),at(b,p),at(b,q),at(a,q)],[p,p,q,q])
    }
    return this
  }
  // Whatever is built by draw() is turned around a hinge along x.
  hinged(y,z,angle,draw){
    const other=new Bay(),c=Math.cos(angle),s=Math.sin(angle)
    draw(other)
    for(const [finish,mesh] of other.meshes){
      let mine=this.meshes.get(finish)
      if(!mine)this.meshes.set(finish,mine=new Mesh())
      mine.add(mesh.map(v=>{
        const b=v[1]+H/2-y,d=v[2]-z
        v[1]=y-H/2+b*c+d*s
        v[2]=z-b*s+d*c
        const n=v[4],m=v[5]
        v[4]=n*c+m*s
        v[5]=-n*s+m*c
      }))
    }
    return this
  }
  // Insulating glass in its gaskets: a rubber bead, the edge seal that shows
  // through the outer sheet, and the sheet.
  glazing(kind,[x0,x1,y0,y1],z,{bead=.011,seal=.015,sealed=F.DARK_STEEL}={}){
    this.ring(F.RUBBER,[x0,x1,y0,y1],[[0,z+.009],[bead*.6,z+.009],[bead,z+.0005]])
    if(seal)this.ring(sealed,[x0+bead,x1-bead,y0+bead,y1-bead],[[0,z+.0012],[seal,z+.0012]])
    const i=bead*.9
    return this.sheet(kind,[x0+i,x1-i,y0+i,y1-i],z)
  }
  // The side to the room is drawn as before, and the cut through the wall
  // shows where a neighbour is missing.
  shell(front=FRONT-.08,{section='section'}={}){
    this.put('room',[[-HALF,0,BACK],[HALF,0,BACK],[HALF,H,BACK],[-HALF,H,BACK]],[0,0,-1])
    for(const s of [-1,1])this.put(section,[[s*HALF,0,BACK],[s*HALF,H,BACK],[s*HALF,H,front],[s*HALF,0,front]],[s,0,0])
    this.put(section,[[-HALF,0,BACK],[HALF,0,BACK],[HALF,0,front],[-HALF,0,front]],[0,-1,0])
    this.put(section,[[-HALF,H,BACK],[HALF,H,BACK],[HALF,H,front],[-HALF,H,front]],[0,1,0])
    return this
  }
}
// A flat bar with softened front edges, as an outline for Bay.bar: half its
// width, where it starts and ends in depth, and the radius of its edges.
export const cap=(half,z0,z1,r=.005,mid=0)=>[[mid-half,z0],[mid-half,z1-r],[mid-half+r,z1],[mid+half-r,z1],[mid+half,z1-r],[mid+half,z0]]
// The half of an outline that belongs to this side of the bay's edge.
export const halfOf=(points,side)=>{
  const keep=points.filter(([x])=>x*side>0),top=Math.max(...points.map(p=>p[1]))
  return side>0?[[0,top],...keep]:[...keep,[0,top]]
}
export const shifted=(points,x)=>points.map(([a,z])=>[a+x,z])

// Louvres over the whole window of a storey that holds machines. The blades
// shed the rain, between them one looks into the dark.
export function louvres(bay,[x0,x1,y0,y1],z,{deep=.07,frame=.03,pitch=.155}={}){
  bay.ring('trim',[x0,x1,y0,y1],[[0,z-.02],[0,z+.01],[.004,z+.014],[frame-.006,z+.014],[frame,z+.008],[frame,z-deep]])
  const a=x0+frame-.002,b=x1-frame+.002,low=y0+frame,n=Math.round((y1-y0-2*frame)/pitch),step=(y1-y0-2*frame)/n
  bay.sheet(F.GAP,[a,b,low-.002,y1-frame+.002],z-deep,0)
  for(let i=0;i<n;i++){
    const y=low+i*step
    bay.bar('trim','x',a,b,[[y+.006,z-.03],[y+.004,z+.004],[y+.008,z+.009],[y+.024,z+.009],[y+.03,z+.003],[y+step*.9,z-deep+.01]])
  }
  for(const t of [1/3,2/3]){
    const x=x0+(x1-x0)*t
    bay.box('trim',[x-.005,x+.005],[low,y1-frame],[z-.05,z+.0125],{skip:'udb'})
  }
}
