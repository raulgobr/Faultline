import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,merge,sweep,lathe,rounded,dense,steps,unit,cross,vertex,mix} from '../../src/game/automotive-mesh.js'

// Tools for the faces of the lofted cars. Everything that sits in an opening
// of the body is drawn on the body's own surface, so it follows the sweep of
// the nose; loose pieces are turned on a bench (x to the right, y up, z out
// towards the viewer) and put in place with aim().

// The meshes of one part, sorted by finish.
export class Bag{
  constructor(){this.by=new Map()}
  put(finish,...meshes){
    if(!this.by.has(finish))this.by.set(finish,new Mesh())
    this.by.get(finish).add(...meshes.map(tight))
    return this
  }
  add(bag,edit=m=>m){
    for(const [finish,mesh] of bag.by)this.put(finish,edit(mesh))
    return this
  }
  both(){return new Bag().add(this).add(this,m=>m.mirrored())}
  get parts(){return [...this.by]}
}

// The middle line of a long convex outline. Loops shrink towards it instead of
// towards one point, so a slim lamp keeps an even frame all around.
function spine(poly){
  const wide=k=>[Math.min(...poly.map(p=>p[k])),Math.max(...poly.map(p=>p[k]))]
  const [x0,x1]=wide(0),[y0,y1]=wide(1),k=x1-x0>=y1-y0?0:1,[lo,hi]=k?[y0,y1]:[x0,x1]
  const inset=Math.min(hi-lo,k?x1-x0:y1-y0)*.5
  const line=steps(lo+inset,hi-inset,hi-lo-2*inset<.004?1:8).map(at=>{
    const cross=[]
    poly.forEach((p,i)=>{
      const q=poly[(i+1)%poly.length]
      if((p[k]-at)*(q[k]-at)<=0&&p[k]!==q[k])cross.push(p[1-k]+(q[1-k]-p[1-k])*(at-p[k])/(q[k]-p[k]))
    })
    const m=cross.length?(Math.min(...cross)+Math.max(...cross))/2:(k?x0+x1:y0+y1)/2
    return k?[m,at]:[at,m]
  })
  return p=>{
    let best=null,near=Infinity
    for(let i=1;i<line.length;i++){
      const [a,b]=[line[i-1],line[i]],dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy||1
      const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)),q=[a[0]+dx*t,a[1]+dy*t]
      const d=Math.hypot(p[0]-q[0],p[1]-q[1])
      if(d<near){near=d;best=q}
    }
    return best
  }
}
// The same outline, d metres further in, then the share k of the rest of the
// way to its middle line.
export function shrink(poly,d=0,k=0){
  const middle=spine(poly)
  return poly.map(p=>{
    const c=middle(p),l=Math.hypot(c[0]-p[0],c[1]-p[1])||1,t=1-(1-Math.min(.94,d/l))*(1-k)
    return [mix(p[0],c[0],t),mix(p[1],c[1],t)]
  })
}
const turning=poly=>poly.reduce((sum,p,i)=>{const q=poly[(i+1)%poly.length];return sum+p[0]*q[1]-q[0]*p[1]},0)
const clockwise=poly=>turning(poly)>0?poly.slice().reverse():poly

// Where two loops share a point, it has no direction of its own and takes that
// of the point before it.
function whole(normals){
  const good=v=>Math.hypot(...v)>.5,n=normals.length,from=normals.findIndex(good),out=normals.slice()
  for(let i=1;i<n&&from>=0;i++){
    const k=(from+i)%n
    if(!good(out[k]))out[k]=out[(k+n-1)%n]
  }
  return out
}
// Loops that close up leave triangles without any area behind.
export function tight(mesh){
  const out=new Mesh()
  for(let i=0;i<mesh.v.length;i+=3){
    const [a,b,c]=mesh.v.slice(i,i+3),side=v=>[0,1,2].map(k=>v[k]-a[k])
    if(Math.hypot(...cross(side(b),side(c)))>1e-9)out.v.push(a,b,c)
  }
  return out
}
// Skins loops of points with strips that are flat across, so every step stays
// crisp. Loops run from the outer edge inwards and from the front to the back.
export function loft(rings,{closed=true}={}){
  const mesh=new Mesh(),n=rings[0].length,last=closed?n:n-1
  const along=ring=>ring.map((_,i)=>{
    const a=ring[closed?(i+n-1)%n:Math.max(0,i-1)],b=ring[closed?(i+1)%n:Math.min(n-1,i+1)]
    return [b[0]-a[0],b[1]-a[1],b[2]-a[2]]
  })
  for(let k=1;k<rings.length;k++){
    const [a,b]=[rings[k-1],rings[k]],ta=along(a),tb=along(b)
    const normal=whole(a.map((p,i)=>unit(...cross([b[i][0]-p[0],b[i][1]-p[1],b[i][2]-p[2]],ta[i].map((x,j)=>x+tb[i][j])))))
    const [low,high]=[a,b].map((ring,j)=>ring.map((p,i)=>vertex(p,normal[i],i/n,j)))
    for(let i=0;i<last;i++)mesh.quad(low[i],low[(i+1)%n],high[(i+1)%n],high[i])
  }
  return mesh
}

// A window onto the body. t runs along an opening from the middle of the car
// outwards and h from its lower to its upper edge, both from 0 to 1.
export class Field{
  constructor(body,name,arc=3){
    const o=body.spec.openings[name]
    this.skin=body.skin
    this.tail=!!o.tail
    // Points in between let a loop follow the bulging body.
    this.poly=dense(rounded(o.at,o.r||.02,arc),.07)
    const x=this.poly.map(p=>p[0])
    this.lo=Math.min(...x)
    this.hi=Math.max(...x)
  }
  edge(x,top){
    let best=top?-Infinity:Infinity
    this.poly.forEach((p,i)=>{
      const q=this.poly[(i+1)%this.poly.length]
      if((p[0]-x)*(q[0]-x)>0||p[0]===q[0])return
      const y=p[1]+(q[1]-p[1])*(x-p[0])/(q[0]-p[0])
      best=top?Math.max(best,y):Math.min(best,y)
    })
    return best
  }
  flat(t,h){
    const x=mix(this.lo,this.hi,Math.min(.9995,Math.max(.0005,t))),a=this.edge(x,false),b=this.edge(x,true)
    return [x,mix(a,b,h)]
  }
  // How high the opening is at t, in metres.
  high(t){return this.flat(t,1)[1]-this.flat(t,0)[1]}
  on([x,y],lift=0){return this.skin.on(this.tail?this.skin.length-x:x,y,lift)}
  at(t,h,lift=0){return this.on(this.flat(t,h),lift)}
  // One loop on the surface, in the order that loft() wants. A tail is drawn
  // from its middle outwards, which turns every outline around.
  ring(poly,lift=0,d=0,k=0){
    const p=d||k?shrink(poly,d,k):poly,list=turning(p)>0===this.tail?p.slice().reverse():p
    return list.map(q=>this.on(q,lift).slice(0,3))
  }
  // Rows of [lift, inset, share of the way to the middle line].
  rings(poly,rows){return loft(rows.map(([lift,d,k])=>this.ring(poly,lift,d,k)))}
  // A patch of the opening between two t and two h. Only its four corners are
  // round, the long edges get n steps to follow the body.
  patch(t0,t1,h0,h1,r=.004,n=4){
    const [a,b,c,d]=rounded([[t0,h0],[t1,h0],[t1,h1],[t0,h1]].map(p=>this.flat(...p)),r,2)
      .reduce((out,p,i)=>{(out[i/3|0]??=[]).push(p);return out},[])
    const share=x=>(x-this.lo)/(this.hi-this.lo),run=(p,q,h)=>steps(share(p[0]),share(q[0]),n).slice(1,-1).map(t=>this.flat(t,h))
    return [...a,...run(a.at(-1),b[0],h0),...b,...c,...run(c.at(-1),d[0],h1),...d]
  }
  // A block that stands on the floor of the opening. Its front is bevelled and
  // swells by crown in the middle.
  boss(poly,foot,top,bevel=.0025,crown=.002){
    return this.rings(poly,[[foot],[top-bevel],[top,bevel],[top+crown,bevel,1]])
  }
  line(points,lift=0){return points.map(p=>this.on(p,lift))}
  run(t0,t1,h,lift,n=12){return steps(t0,t1,n).map(t=>this.at(t,typeof h==='function'?h(t):h,lift))}
}

// Rounds the corners of an open path and adds points along its straight runs.
export function bend(points,r=.015,step=.03,n=4){
  const out=[points[0]]
  const toward=(p,q)=>{
    const l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,d=Math.min(r,l*.48)/l
    return [mix(p[0],q[0],d),mix(p[1],q[1],d)]
  }
  for(let i=1;i<points.length-1;i++){
    const p=points[i],a=toward(p,points[i-1]),b=toward(p,points[i+1])
    for(let k=0;k<=n;k++){
      const t=k/n,s=1-t
      out.push([s*s*a[0]+2*s*t*p[0]+t*t*b[0],s*s*a[1]+2*s*t*p[1]+t*t*b[1]])
    }
  }
  out.push(points.at(-1))
  return dense(out,step,false)
}

// ---- On the bench

// Puts a piece in place: z faces out of the body, y as far up as it can.
export function aim(mesh,p,out,up=[0,1,0]){
  const z=unit(...out),x=unit(...cross(up,z)),y=cross(z,x)
  return mesh.map(v=>{
    for(const o of [0,3]){
      const [a,b,c]=[v[o],v[o+1],v[o+2]]
      for(let k=0;k<3;k++)v[o+k]=(o?0:p[k])+x[k]*a+y[k]*b+z[k]*c
    }
  })
}
// Lays a flat piece onto a curved panel. on(x,y) is the panel below it.
export function wrap(mesh,on){
  return mesh.map(v=>{
    const p=on(v[0],v[1]),z=[p[3],p[4],p[5]],x=unit(...cross([0,1,0],z)),y=cross(z,x),n=[v[3],v[4],v[5]]
    for(let k=0;k<3;k++){
      const lift=v[2]
      if(k===2){v[0]=p[0]+z[0]*lift;v[1]=p[1]+z[1]*lift;v[2]=p[2]+z[2]*lift}
      v[3+k]=x[k]*n[0]+y[k]*n[1]+z[k]*n[2]
    }
  })
}
// Turned pieces: [radius, how far it stands out].
export const knob=(profile,n=20,o)=>lathe(profile,n,o).turned(0,Math.PI/2)
// A plate cut from an outline, its front at z=0.
export function slab(outline,depth,bevel=.0015,crown=0){
  const poly=clockwise(outline),ring=(z,d=0,k=0)=>(d||k?shrink(poly,d,k):poly).map(([x,y])=>[x,y,z])
  return loft([ring(-depth),ring(-bevel),ring(0,bevel),ring(crown,bevel,1)])
}
// A frame around an outline: how wide, how far it stands out, how deep it is.
export function rim(outline,width,high,deep,bevel=.0012){
  const poly=clockwise(outline),wide=clockwise(grown(outline,width))
  const ring=(p,z,d=0)=>(d?shrink(p,d):p).map(([x,y])=>[x,y,z])
  return loft([ring(wide,-deep),ring(wide,high-bevel),ring(wide,high,bevel),ring(poly,high),ring(poly,-deep)])
}
export const grown=(outline,d)=>{
  const c=[0,1].map(k=>outline.reduce((s,p)=>s+p[k],0)/outline.length)
  const half=[0,1].map(k=>Math.max(...outline.map(p=>Math.abs(p[k]-c[k]))))
  return outline.map(p=>p.map((x,k)=>c[k]+(x-c[k])*(1+d/half[k])))
}
export const oblong=(w,h,r,arc=3,x=0,y=0)=>rounded([[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]],r,arc)
export const bench=(x,y,z=0,n=[0,0,1])=>vertex([x,y,z],n)
export function screw(r=.0055){
  const bag=new Bag(),slot=new Mesh(),[w,h]=[r*.62,r*.15]
  slot.quad(...[[-w,-h],[w,-h],[w,h],[-w,h]].map(([x,y])=>vertex([x,y,r*.44],[0,0,1])))
  return bag.put(F.STEEL,knob([[r,-.002],[r*.94,r*.24],[r*.6,r*.42],[0,r*.42]],8)).put(F.GAP,slot,slot.turned(2,Math.PI/2))
}

// ---- Light

// Glowing parts say how bright they are in their texture coordinates: the
// brightness, then 40 for a light that is always on, 41 for a main beam that
// rests by day. See vehicleLamp() in vehicles.js.
export const DAY=40,BEAM=41
export const lit=(mesh,bright,mode=DAY)=>mesh.map(v=>{
  v[6]=typeof bright==='function'?bright(v):bright
  v[7]=mode
})
// The bulging glass of a projector: a hot middle that fades towards the rim.
export const lens=(r,bulge,mode=BEAM,bright=1)=>lit(
  knob([[r,0],[r*.82,bulge*.5],[r*.45,bulge*.88],[0,bulge]],16),
  v=>bright*Math.max(.05,1.25-1.5*Math.hypot(v[0],v[1])/r)**1.6,mode)
// A light guide: bright along its front, dimmer on the flanks.
export const guide=(path,w,d,{closed=false,bright=1}={})=>lit(
  sweep(path,[[-w/2,0,-.9,.4],[-w*.3,d,-.3,.95],[w*.3,d,.3,.95],[w/2,0,.9,.4]],{closed,caps:!closed}),
  v=>bright*(v[7]>.2&&v[7]<.8?1:.36))

// ---- Meshes of grilles

// Six-sided cells with a chamfered front edge and deep walls. on() maps flat
// coordinates and a lift onto the body, inside() says where cells go.
export function honeycomb(on,inside,{x0,x1,y0,y1,pitch,wall=.003,front=-.012,depth=.02,flip=false}){
  const mesh=new Mesh(),R=pitch/Math.sqrt(3),rise=pitch*Math.sqrt(3)/2,cols=Math.ceil((x1-x0)/pitch/2)+1,rows=Math.ceil((y1-y0)/rise/2)+1
  const mx=(x0+x1)/2,my=(y0+y1)/2
  for(let j=-rows;j<=rows;j++)for(let i=-cols;i<=cols;i++){
    const x=mx+(i+(j&1)*.5)*pitch,y=my+j*rise
    if(!inside(x,y))continue
    const corner=(r,lift)=>steps(0,5,5).map(k=>on(x+r*Math.sin(k*Math.PI/3),y+r*Math.cos(k*Math.PI/3),lift))
    const rows=[corner(R,front),corner(R-wall,front-.0025),corner(R-wall,front-depth)]
    const c=on(x,y,front-depth*.5),centre=[c[0],c[1],c[2]],out=[c[3],c[4],c[5]]
    for(let k=1;k<rows.length;k++)for(let s=0;s<6;s++){
      const p=[rows[k-1][s],rows[k-1][(s+1)%6],rows[k][(s+1)%6],rows[k][s]]
      const inward=q=>unit(centre[0]-q[0],centre[1]-q[1],centre[2]-q[2])
      // The front edge leans in, the wall behind it faces the hole.
      const m=inward([0,1,2].map(j=>(p[0][j]+p[1][j])/2)),n=k===1?unit(...out.map((o,j)=>o+m[j]*.45)):m
      mesh.quad(...p.map(q=>vertex(q,n)))
    }
  }
  return flip?mesh.reversed():mesh
}
export {merge,sweep,dense,steps,mix,unit,vertex}
