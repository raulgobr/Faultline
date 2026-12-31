import {TAU} from '../../src/game/common.js'
import {Mesh,merge,sheet,lathe,block,vertex,steps,mix,cross,unit,rounded,box2} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'

// Small pieces that the fire engine, the ambulance and the police kit share.
// Everything is in metres, in the frame of the vehicle: x to the right, y up
// from the road, -z ahead. `dir` is where the outer end of a piece points.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const plus=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const dist=(a,b)=>Math.hypot(...sub(a,b))

// Meshes sorted by what they are made of. One of these becomes one shape.
export class Model{
  constructor(){this.sets=new Map()}
  add(finish,...meshes){
    let mesh=this.sets.get(finish)
    if(!mesh)this.sets.set(finish,mesh=new Mesh())
    mesh.add(...meshes)
    return this
  }
  both(finish,...meshes){return this.add(finish,...meshes,...meshes.map(m=>m.mirrored()))}
  join(other,edit=m=>m){
    for(const [finish,mesh] of other.sets)this.add(finish,edit(mesh))
    return this
  }
  // Something that sits on both sides of the vehicle.
  pair(other){return this.join(other).join(other,m=>m.mirrored())}
  // Only the material of the part itself looks at texture coordinates. Without
  // the others the file packs better.
  get parts(){return [...this.sets].filter(([,m])=>m.v.length).map(([f,m])=>[f,f===F.OWN?m:m.map(v=>{v[6]=v[7]=0})])}
  get triangles(){return this.parts.reduce((n,[,m])=>n+m.triangles,0)}
  bounds(){return merge(...this.parts.map(p=>p[1])).bounds()}
}

// ---- Turned pieces, tubes and prisms

// Turn a piece that was modelled along +y so that it points along `dir`.
export function aim(mesh,at,dir=[0,1,0],hint=[0,0,1]){
  const b=unit(...dir)
  let a=cross(b,hint)
  if(Math.hypot(...a)<1e-3)a=cross(b,[1,0,0])
  a=unit(...a)
  const c=cross(a,b)
  return mesh.map(v=>{
    for(const o of [0,3]){
      const p=v[o],q=v[o+1],r=v[o+2]
      for(let k=0;k<3;k++)v[o+k]=a[k]*p+b[k]*q+c[k]*r+(o?0:at[k])
    }
  })
}
export const crisp=points=>points.flatMap((p,i)=>i&&i<points.length-1?[p,p]:[p])
export const turned=(profile,at,dir,n=16)=>aim(lathe(profile,n),at,dir)
// Outlines run from the foot of a piece up its outside and over the top. The
// foot is left open, because it stands on something; barrel() closes it.
export function drum(at,dir,r,length,n=14,b=Math.min(r,length)*.14){
  return turned(b?[[r,0],[r,length-b],[r-b,length],[r-b,length],[0,length]]:crisp([[r,0],[r,length],[0,length]]),at,dir,n)
}
export const barrel=(at,dir,r,length,n=14,b)=>merge(drum(at,dir,r,length,n,b),turned([[r,0],[0,0]],plus(at,unit(...dir),-1e-4),dir.map(x=>-x),n))
export const ring=(at,dir,r,w,h,n=20)=>turned([[r,0],[r,h*.6],[r-w*.5,h],[r-w,h*.6],[r-w,0]],at,dir,n)
export const disc=(at,dir,r,n=16)=>turned([[r,0],[0,0]],at,dir,n)
export const dome=(at,dir,r,h=r*.5,n=8,m=2)=>
  turned(steps(0,1,m).map(t=>[r*Math.cos(t*TAU/4),h*Math.sin(t*TAU/4)]),at,dir,n)
export const rivet=(at,dir,r=.008)=>dome(at,dir,r,r*.6,6,1)
// Six flat sides, for whatever is too small to show a bevel.
export function cube([x,y,z],[w,h,d]){
  const mesh=new Mesh(),half=[w/2,h/2,d/2],c=[x,y,z]
  for(let k=0;k<3;k++)for(const s of [-1,1]){
    const i=(k+1)%3,j=(k+2)%3,n=[0,0,0]
    n[k]=s
    mesh.quad(...[[-1,-1],[1,-1],[1,1],[-1,1]].map(([p,q])=>{
      const v=[0,0,0]
      v[k]=c[k]+s*half[k];v[i]=c[i]+p*half[i];v[j]=c[j]+q*half[j]
      return vertex(v,n)
    }))
  }
  return mesh
}
// A bolt head with flat sides.
export function hex(at,dir,r=.011,h=r*.8){
  const mesh=new Mesh(),p=steps(0,TAU,6).map(a=>[r*Math.cos(a),r*Math.sin(a)])
  for(let i=0;i<6;i++){
    const [a,b]=[p[i],p[i+1]],n=unit(a[0]+b[0],0,a[1]+b[1])
    mesh.quad(...[[a,0],[b,0],[b,h],[a,h]].map(([q,y])=>vertex([q[0],y,q[1]],n)))
    mesh.tri(...[[0,0],a,b].map(q=>vertex([q[0],h,q[1]],[0,1,0])))
  }
  return aim(mesh,at,dir)
}
// Round the corners of a path through space.
export function bend(points,r,n=4,closed=false){
  if(!r)return points
  const last=points.length-1
  return points.flatMap((p,i)=>{
    if(!closed&&(i===0||i===last))return [p]
    const reach=q=>plus(p,unit(...sub(q,p)),Math.min(r,dist(p,q)*.49))
    const a=reach(points[i?i-1:last]),b=reach(points[i<last?i+1:0])
    return steps(0,1,n).map(t=>[0,1,2].map(k=>(1-t)*(1-t)*a[k]+2*(1-t)*t*p[k]+t*t*b[k]))
  })
}
// A pipe, rail or hose. `r` may change along the way; `flat` squashes it
// along `up`, which is how a hose lies that holds no water.
// `flat` presses the round section together: a fire hose without water has two
// level sides and round edges, no oval.
function section(n,flat){
  return Array.from({length:n+1},(_,j)=>{
    const c=Math.cos(TAU*(j+.5)/n),s=Math.sin(TAU*(j+.5)/n)
    return flat===1?[Math.cos(TAU*j/n),Math.sin(TAU*j/n),Math.cos(TAU*j/n),Math.sin(TAU*j/n)]:[c*flat/Math.cos(TAU/n/2),Math.sign(s)*(1-flat)+s*flat,c,s]
  })
}
export function tube(points,r,{n=8,turn=0,k=4,closed=false,caps=true,flat=1,up=[0,1,0]}={}){
  const round=section(n,flat)
  const path=bend(points,turn,k,closed),count=path.length,mesh=new Mesh()
  let u=null
  const rings=path.map((p,i)=>{
    const a=path[closed?(i+count-1)%count:Math.max(0,i-1)],b=path[closed?(i+1)%count:Math.min(count-1,i+1)]
    const t=unit(...sub(b,a))
    u??=Math.abs(dot(up,t))<.95?up:[1,0,0]
    u=unit(...plus(u,t,-dot(u,t)))
    const w=cross(t,u),size=typeof r==='function'?r(i/(count-1)):r
    const corner=([c,s,nc,ns],j)=>vertex([0,1,2].map(q=>p[q]+(u[q]*c+w[q]*s)*size),unit(...[0,1,2].map(q=>u[q]*nc+w[q]*ns)),j/n,i/count)
    return {t,ring:round.map(corner)}
  })
  for(let i=0;i<(closed?count:count-1);i++){
    const a=rings[i].ring,b=rings[(i+1)%count].ring
    for(let j=0;j<n;j++)mesh.quad(a[j],b[j],b[j+1],a[j+1])
  }
  if(caps&&!closed)for(const [end,s] of [[0,-1],[count-1,1]]){
    const {t,ring:edge}=rings[end],normal=t.map(x=>x*s),v=edge.map(e=>vertex(e,normal))
    for(let j=2;j<n;j++)mesh.tri(v[0],v[j-1],v[j])
  }
  return mesh
}
// A grab rail from a to b on two feet.
export const rail=(a,b,dir,{r=.014,off=.06,n=8,feet=true}={})=>merge(
  tube([a,plus(a,dir,off),plus(b,dir,off),b],r,{n,turn:off*.8,k:3,caps:false}),
  ...feet?[a,b].map(p=>drum(p,dir,r*2,.008,10,0)):[])

// ---- Flat work on a wall. a runs to the reader's right, b up, l outwards.

export class Face{
  constructor(at,right,normal){
    this.o=at;this.u=right;this.n=normal
    this.v=cross(normal,right)
  }
  at(a,b,l=0){return [0,1,2].map(k=>this.o[k]+this.u[k]*a+this.v[k]*b+this.n[k]*l)}
  dir(a,b,l=0){return [0,1,2].map(k=>this.u[k]*a+this.v[k]*b+this.n[k]*l)}
  corner(a,b,l,n=this.n){return vertex(this.at(a,b,l),n,a,b)}
  poly(points,l=0){
    const mesh=new Mesh(),v=points.map(([a,b])=>this.corner(a,b,l))
    for(let i=2;i<v.length;i++)mesh.tri(v[0],v[i-1],v[i])
    return mesh
  }
  rect(a0,a1,b0,b1,l=0){return this.poly(box2(a0,a1,b0,b1),l)}
  // A convex outline that stands out from l0 to l1, with a small chamfer.
  slab(points,l0,l1,b=0){
    const mesh=this.poly(b?inset(points,b):points,l1)
    return mesh.add(this.wall(points,l0,l1-Math.sign(l1-l0)*b),...b?[this.wall(points,l1-b,l1,inset(points,b))]:[])
  }
  // The wall around an outline. It leans if the outline differs at the top, and
  // is smooth where the outline turns a little at a time.
  wall(points,l0,l1,top=points,inward=false){
    const mesh=new Mesh(),s=inward?-1:1,n=points.length
    const across=points.map((p,i)=>{
      const q=points[(i+1)%n],l=Math.hypot(q[0]-p[0],q[1]-p[1])
      return l<1e-6?null:[(q[1]-p[1])/l*s,(p[0]-q[0])/l*s]
    })
    const beside=(i,step)=>{
      for(let k=1;k<n;k++){const a=across[(i+step*k+n*k)%n];if(a)return a}
    }
    points.forEach((p,i)=>{
      const own=across[i],j=(i+1)%n
      if(!own)return
      const lean=top===points?0:.7,blend=other=>{
        const near=other[0]*own[0]+other[1]*own[1]>.75
        return unit(...this.dir(own[0]+(near?other[0]:0),own[1]+(near?other[1]:0),near?lean*2:lean))
      }
      const a=blend(beside(i,-1)),b=blend(beside(i,1))
      mesh.quad(this.corner(...p,l0,a),this.corner(...points[j],l0,b),this.corner(...top[j],l1,b),this.corner(...top[i],l1,a))
    })
    return mesh
  }
  // A raised frame between two outlines with the same number of points.
  frame(outer,inner,l0,l1){
    const mesh=merge(this.wall(outer,l0,l1),this.wall(inner,l0,l1,inner,true))
    outer.forEach((p,i)=>{
      const j=(i+1)%outer.length
      mesh.quad(...[p,outer[j],inner[j],inner[i]].map(q=>this.corner(...q,l1)))
    })
    return mesh
  }
  // A line of width w along an outline.
  line(points,w,l=0,closed=false){
    return merge(...ribbon(points,w/2,0,closed).map(q=>this.poly(q,l)))
  }
  text(text,a,b,h,l=0,options){
    return merge(...glyphs(text,h,options).map(q=>this.poly(q.map(([x,y])=>[a+x,b+y]),l)))
  }
  // Tread plate: bars that lie across each other in turn.
  tread(a0,a1,b0,b1,l,pitch=.045){
    const mesh=new Mesh(),na=Math.max(1,Math.round((a1-a0)/pitch)),nb=Math.max(1,Math.round((b1-b0)/pitch))
    const long=pitch*.44,wide=pitch*.13,h=.0035
    for(let i=0;i<na;i++)for(let j=0;j<nb;j++){
      const a=mix(a0,a1,(i+.5)/na),b=mix(b0,b1,(j+.5)/nb),s=(i+j)%2?1:-1,c=.7071
      const p=(x,y,z,nx,ny)=>this.corner(a+(x*c-y*c*s),b+(x*c*s+y*c),l+z,unit(...this.dir(nx*c-ny*c*s,nx*c*s+ny*c,1)))
      const top=p(0,0,h,0,0),ends=[p(-long,0,0,-.9,0),p(long,0,0,.9,0)],sides=[p(0,-wide,0,0,-1.2),p(0,wide,0,0,1.2)]
      for(const e of ends)for(const f of sides)mesh.tri(top,e,f)
    }
    return mesh
  }
  // Stripes that lean by `slope`, in turn of each finish, cut to a rectangle.
  stripes(model,finishes,[a0,a1,b0,b1],w,slope,l=0,from=0){
    const h=b1-b0,reach=Math.abs(h*slope)
    for(let i=Math.floor((-reach-w)/w),n=0;a0+i*w<a1+reach;i++,n++){
      const a=a0+i*w+from,lean=slope*h
      const q=clip([[a,b0],[a+w,b0],[a+w+lean,b1],[a+lean,b1]],a0,a1,b0,b1)
      if(q.length>2)model.add(finishes[((n%finishes.length)+finishes.length)%finishes.length],this.poly(q,l))
    }
  }
}
export const right=(x,z=0)=>new Face([x,0,z],[0,0,-1],[1,0,0])
export const left=(x,z=0)=>new Face([-x,0,z],[0,0,1],[-1,0,0])
export const rear=z=>new Face([0,0,z],[1,0,0],[0,0,1])
export const front=z=>new Face([0,0,z],[-1,0,0],[0,0,-1])
export const above=y=>new Face([0,y,0],[1,0,0],[0,1,0])

function clip(poly,a0,a1,b0,b1){
  for(const [k,limit,s] of [[0,a0,1],[0,a1,-1],[1,b0,1],[1,b1,-1]]){
    const out=[]
    poly.forEach((p,i)=>{
      const q=poly[(i+1)%poly.length],d=(p[k]-limit)*s,e=(q[k]-limit)*s
      if(d>=0)out.push(p)
      if(d*e<0)out.push([0,1].map(j=>mix(p[j],q[j],d/(d-e))))
    })
    poly=out
  }
  return poly
}
// Move a convex counterclockwise outline inwards.
export function inset(points,d){
  return points.map((p,i)=>{
    const a=points[(i+points.length-1)%points.length],b=points[(i+1)%points.length]
    const u=unit(p[0]-a[0],p[1]-a[1],0),v=unit(b[0]-p[0],b[1]-p[1],0)
    const n=[-u[1]-v[1],u[0]+v[0]],k=d/Math.max(.35,(n[0]*n[0]+n[1]*n[1])/2)
    return [p[0]+n[0]*k,p[1]+n[1]*k]
  })
}
export const pane=(a0,a1,b0,b1,r=.04,n=4)=>rounded(box2(a0,a1,b0,b1),r,n)

// ---- Lettering: square, round-cornered capitals drawn with one broad pen

const T=.175
// Each stroke runs between 0 and 1 across and up the letter. b is a straight
// bar, p a path with round corners, o a closed one, s a slanted stroke whose
// ends are level.
const alphabet={
  A:[.68,'p 00 01 11 10','b 0,.4 1,.4'],B:[.68,'b 00 01','p 01 .94,1 .94,.52 0,.52','p 0,.52 1,.52 10 00'],
  C:[.66,'p 1,.74 11 01 00 10 1,.26'],D:[.68,'b 00 01','p 01 11 10 00'],E:[.58,'b 00 01','b 01 11','b 0,.5 .86,.5','b 00 10'],
  F:[.57,'b 00 01','b 01 11','b 0,.48 .86,.48'],G:[.68,'p 1,.76 11 01 00 10 1,.46 .56,.46'],H:[.68,'b 00 01','b 10 11','b 0,.5 1,.5'],
  I:[T,'b 00 01'],J:[.6,'p 11 10 00 0,.26'],K:[.68,'b 00 01','s 0,.36 11','s .34,.6 10'],L:[.56,'b 00 01','b 00 10'],
  M:[.86,'b 00 01','b 10 11','s 01 .5,.26','s 11 .5,.26'],N:[.7,'b 00 01','b 10 11','s 01 10'],O:[.68,'o 00 01 11 10'],
  P:[.66,'b 00 01','p 01 11 1,.42 0,.42'],Q:[.68,'o 00 01 11 10','s .5,.3 1.1,0'],R:[.68,'b 00 01','p 01 11 1,.44 0,.44','s .42,.44 10'],
  S:[.66,'p 1,.77 11 01 0,.5 1,.5 10 00 0,.23'],T:[.64,'b 01 11','b .5,0 .5,1'],U:[.68,'p 01 00 10 11'],V:[.7,'s 01 .5,0','s 11 .5,0'],
  W:[1,'s 01 .25,0','s .5,.82 .25,0','s .5,.82 .75,0','s 11 .75,0'],X:[.7,'s 01 10','s 00 11'],Y:[.7,'s 01 .5,.4','s 11 .5,.4','b .5,0 .5,.4'],
  Z:[.64,'b 01 11','b 00 10','s 00 11'],0:[.68,'o 00 01 11 10'],1:[.4,'b 10 11','s 0,.7 11'],2:[.66,'p 0,.76 01 11 1,.5 0,.5 00 10'],
  3:[.66,'p 01 11 10 00','b .25,.5 1,.5'],4:[.68,'b 10 11','p 01 0,.36 1,.36'],5:[.66,'b 01 11','b 01 0,.56','p 0,.56 1,.56 10 00'],6:[.66,'p 11 01 00 10 1,.55 0,.55'],
  7:[.62,'b 01 11','s 11 .3,0'],8:[.68,'o 00 01 11 10','b 0,.5 1,.5'],9:[.66,'p 00 10 11 01 0,.46 1,.46'],'-':[.4,'b 0,.5 1,.5'],'.':[T,'b 00 0,.01']
}
const number=s=>s.includes(',')?s.split(',').map(Number):[+s[0],+s[1]]
// Convex pieces in the plane, centred on the origin. `grow` widens every
// stroke, for an outline behind the letters.
export function glyphs(text,h,{grow=0,gap=.17,weight=1,lean=0,arc=h>.1?4:2}={}){
  const pen=T*weight,out=[],half=pen/2+grow/h
  let x=0
  for(const c of text){
    if(c===' '){x+=.36+gap;continue}
    const [w,...strokes]=alphabet[c]
    const place=([a,b])=>[x+pen/2+a*(w-pen),pen/2+b*(1-pen)]
    for(const stroke of strokes){
      const [kind,...points]=stroke.split(' '),path=points.map(p=>place(number(p)))
      if(kind==='s')out.push(slanted(path,half,grow/h,points.map(p=>number(p)[1]),pen))
      else out.push(...ribbon(kind==='b'?path:corners(path,.24*Math.min(1,w/.6),kind==='o',arc),half,half,kind==='o'))
    }
    x+=w+gap
  }
  const middle=(x-gap)/2
  return out.map(q=>q.map(([a,b])=>[(a-middle+lean*(b-.5))*h,(b-.5)*h]))
}
function slanted([p,q],half,grow,[y0,y1],pen){
  // The level ends reach the edge of the letter, not only the middle of the pen.
  const ends=[[p,y0],[q,y1]].map(([[x,y],t])=>[x,y+(t===0?-1:t===1?1:0)*pen/2])
  const [[a,b],[c,d]]=ends,k=half*Math.hypot(1,(c-a)/(d-b)),s=Math.sign(d-b),slope=(c-a)/(d-b)
  return [[a-k-slope*grow*s,b-grow*s],[a+k-slope*grow*s,b-grow*s],[c+k+slope*grow*s,d+grow*s],[c-k+slope*grow*s,d+grow*s]]
}
// True arcs, so that the stroke keeps its width around the corner.
function corners(points,r,closed,n){
  const last=points.length-1
  return points.flatMap((p,i)=>{
    if(!closed&&(i===0||i===last))return [p]
    const a=points[i?i-1:last],b=points[i<last?i+1:0],u=[a[0]-p[0],a[1]-p[1]],v=[b[0]-p[0],b[1]-p[1]]
    const lu=Math.hypot(...u),lv=Math.hypot(...v),k=Math.min(r,lu*.5,lv*.5)
    const from=[p[0]+u[0]/lu*k,p[1]+u[1]/lu*k],to=[p[0]+v[0]/lv*k,p[1]+v[1]/lv*k]
    // The letters only turn by a right angle: the centre completes the square.
    const c=[from[0]+to[0]-p[0],from[1]+to[1]-p[1]]
    return steps(0,1,n).map(t=>[0,1].map(j=>c[j]+(from[j]-c[j])*Math.cos(t*TAU/4)+(to[j]-c[j])*Math.sin(t*TAU/4)))
  })
}
function ribbon(points,half,cap,closed){
  const n=points.length,side=points.map((p,i)=>{
    const a=points[closed?(i+n-1)%n:Math.max(0,i-1)],b=points[closed?(i+1)%n:Math.min(n-1,i+1)]
    const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,t=[(b[0]-a[0])/l,(b[1]-a[1])/l]
    const end=closed?0:i===0?-cap:i===n-1?cap:0,q=[p[0]+t[0]*end,p[1]+t[1]*end]
    // At a sharp corner the mitre is longer than the pen is wide.
    const d=[p[0]-a[0],p[1]-a[1]],e=Math.hypot(...d),k=e>1e-9?1/Math.max(.5,(d[0]*t[0]+d[1]*t[1])/e):1
    return [[q[0]-t[1]*half*k,q[1]+t[0]*half*k],[q[0]+t[1]*half*k,q[1]-t[0]*half*k]]
  })
  const out=[]
  for(let i=0;i<(closed?n:n-1);i++){
    const a=side[i],b=side[(i+1)%n]
    out.push([a[1],b[1],b[0],a[0]])
  }
  return out
}

// ---- Fittings

// A round gauge with a chrome rim, a scale and a pointer.
export function gauge(model,face,a,b,r,turn=.4,fine=true){
  const n=fine?r>.07?16:11:8,at=l=>face.at(a,b,l),d=face.n
  model.add(F.CHROME,turned([[r,0],[r*.98,.018],[r*.87,.006]],at(0),d,n))
  model.add(F.WHITE,disc(at(.006),d,r*.88,n))
  if(!fine)return
  const marks=r>.07?10:5
  for(let i=0;i<=marks;i++){
    const t=mix(-2.25,2.25,i/marks),s=Math.sin(t),c=Math.cos(t),k=i%5?.72:.62
    model.add(F.BLACK,face.line([[a+s*r*k,b+c*r*k],[a+s*r*.83,b+c*r*.83]],r*(i%5?.035:.06),.0075))
  }
  const t=mix(-2.25,2.25,turn),s=Math.sin(t),c=Math.cos(t)
  model.add(F.RED,face.poly([[a-s*r*.2-c*r*.05,b-c*r*.2+s*r*.05],[a-s*r*.2+c*r*.05,b-c*r*.2-s*r*.05],[a+s*r*.74,b+c*r*.74]],.009))
  model.add(F.BLACK,disc(at(.0095),d,r*.13,7))
}
// A hose outlet: flange with bolts, neck, and a cap with lugs on a chain.
export function outlet(model,face,a,b,r,cap=F.CHROME,fine=true){
  if(!fine)return model.add(cap,drum(face.at(a,b),face.n,r*1.3,.1,8,0))
  const n=12,at=(l,x=0,y=0)=>face.at(a+x,b+y,l),d=face.n
  model.add(F.STEEL,drum(at(0),d,r*1.55,.014,n,0))
  model.add(F.CHROME,drum(at(.012),d,r*1.02,.05,n,0))
  model.add(cap,drum(at(.058),d,r*1.24,.036,n,.006),drum(at(.09),d,r*1.02,.022,n,0))
  for(let i=0;i<6;i++){const t=TAU*i/6;model.add(F.DARK_STEEL,disc(at(.0155,Math.cos(t)*r*1.33,Math.sin(t)*r*1.33),d,r*.14,6))}
  for(let i=0;i<3;i++){
    const t=TAU*i/3+.5,x=Math.cos(t),y=Math.sin(t)
    model.add(cap,tube([at(.076,x*r*1.1,y*r*1.1),at(.076,x*r*1.55,y*r*1.55)],r*.13,{n:4}))
  }
  model.add(F.STEEL,tube([at(.1,0,0),at(.13,r*.5,-r*1.2),at(.05,r*1.5,-r*2),at(.004,r*1.9,-r*1.1)],.0035,{n:3,turn:r*.8,k:2,caps:false}))
}
// A pull rod with a grip and its coloured plate.
export function lever(model,face,a,b,colour,fine=true){
  if(!fine)return model.add(colour,face.rect(a-.032,a+.032,b-.066,b-.03,.003))
  model.add(F.CHROME,drum(face.at(a,b,0),face.n,.007,.05,5,0),drum(face.at(a,b,0),face.n,.017,.006,8,0))
  model.add(F.BLACK,barrel(face.at(a-.03,b,.052),face.u,.0115,.06,7,0))
  model.add(colour,face.rect(a-.032,a+.032,b-.066,b-.03,.003))
  for(const [y,w] of [[-.041,.022],[-.054,.015]])model.add(F.BLACK,face.rect(a-w,a+w,b+y-.0022,b+y+.0022,.0036))
}
// Roller shutter: slats with a hinge line between them, side rails, the box
// of the drum and the bar that one lifts it by.
// The slats look up a little, so that they catch the sky and not the asphalt.
export function shutter(model,face,a0,a1,b0,b1,fine=true){
  const pitch=fine?.046:.16,n=Math.round((b1-b0-.13)/pitch),low=b0+.055,h=(b1-.075-low)/n
  const row=(b,l,t)=>[a0+.02,a1-.02].map(a=>face.corner(a,b,l,unit(...face.dir(0,t,1))))
  const slats=new Mesh(),gaps=new Mesh()
  for(let i=0;i<n;i++){
    const b=low+i*h,g=fine?.0065:.014,rows=fine?[[g,0,-.5],[h*.55,.0058,.2],[h,0,.85]]:[[g,.003,0],[h,.003,.3]]
    const lines=rows.map(([y,l,t])=>row(b+y,l,t))
    for(let j=1;j<lines.length;j++)slats.quad(lines[j-1][0],lines[j-1][1],lines[j][1],lines[j][0])
    gaps.quad(...[...row(b,-.001,0),...row(b+g,-.001,0).reverse()])
  }
  model.add(F.ALUMINIUM,slats,...[[a0,a0+.034,b0,b1,.022],[a1-.034,a1,b0,b1,.022],[a0+.034,a1-.034,b1-.075,b1,.028],[a0+.034,a1-.034,b0+.006,b0+.056,.018]]
    .map(([p,q,r,t,l])=>face.slab(box2(p,q,r,t),-.004,l,fine?.004:0)))
  model.add(F.GAP,gaps)
  const m=(a0+a1)/2,w=Math.min(.5,(a1-a0)*.3)
  model.add(F.CHROME,tube([face.at(m-w,b0+.034,.016),face.at(m-w,b0+.034,.045),face.at(m+w,b0+.034,.045),face.at(m+w,b0+.034,.016)],.0105,{n:fine?6:4,turn:fine?.02:0,k:2,caps:false}))
  if(!fine)return
  model.add(F.RUBBER,face.rect(a0+.034,a1-.034,b0-.004,b0+.007,.006))
  for(const s of [-1,1])model.add(F.PLASTIC,face.slab(box2(m+s*w-.022,m+s*w+.022,b0+.012,b0+.052),.016,.024))
  model.add(F.STEEL,drum(face.at(m,b0+.031,.017),face.n,.012,.008,10))
  model.add(F.GAP,face.rect(m-.0015,m+.0015,b0+.025,b0+.037,.0256))
  for(const a of [a0+.017,a1-.017])for(let i=0;i<4;i++)model.add(F.STEEL,rivet(face.at(a,mix(b0+.08,b1-.05,i/3),.022),face.n,.006))
}
// Side marker: a lens with ribs in a rubber frame. The light itself is a part.
export function marker(model,face,a,b,w,h,lens,fine=true){
  if(!fine)return model.add(lens,face.slab(box2(a-w/2,a+w/2,b-h/2,b+h/2),0,.009))
  model.add(F.RUBBER,face.frame(pane(a-w/2-.008,a+w/2+.008,b-h/2-.008,b+h/2+.008,.012,2),pane(a-w/2,a+w/2,b-h/2,b+h/2,.008,2),0,.012))
  model.add(lens,face.slab(pane(a-w/2,a+w/2,b-h/2,b+h/2,.008,2),0,.009,.003))
}
// From afar a shell needs no more facets than its corners and its lean ask for.
export function coarse(work,round,rows){
  const {shell}=work,{runs,length}=shell,ends=[0,1,2,3].map(i=>runs.slice(0,i+1).reduce((a,x)=>a+x,0))
  const columns=[0,...steps(ends[0],ends[1],round),...steps(ends[1],ends[2],2).slice(1),...steps(ends[2],ends[3],2).slice(1),length]
  shell.columns=()=>columns
  work.paint=sheet(columns,rows,shell.point,{flip:true,ab:(a,y)=>[a,y],uv:(a,y,p)=>[p[2]*.2+.5,p[1]]})
}
// The same sheet with its shine turned upwards, like brushed steel in daylight.
export const skyward=(mesh,t=.28)=>new Mesh(mesh.v.map(([x,y,z,a,b,c,...uv])=>[x,y,z,...unit(a,b+t,c),...uv]))
export const screws=(face,points,r=.006,l=0)=>merge(...points.map(([a,b])=>rivet(face.at(a,b,l),face.n,r)))
export {F,Mesh,merge,block,steps,mix,rounded,box2,unit,cross,TAU,lathe,vertex}
