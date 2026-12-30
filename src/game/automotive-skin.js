import {spline,unit,cross,mix,smooth,Mesh,vertex} from './automotive-mesh.js'

// The two master surfaces of a car. Every panel, lamp, window and trim strip
// is a piece of one of these, so neighbours always meet edge to edge.
//
// Skin: the closed belt around the car from the sills to the shoulder line.
//   a   metres along the widest outline, from the centre of the nose around
//       the right side to the centre of the tail
//   v   row of the cross-section, from the turned-under edge (0) to the top
// House: windscreen, side glass and pillars, then the roll into the roof.
//   s   metres along the base of the glass, nose to tail
//   v   0 at the belt, 1 at the top of the glass, 2 at the roof panel
const TINY=.0015
const mirror=p=>{p[0]=-p[0];return p}

// Positions along an outline can be named by the axis that is easy to
// measure there: across at the nose ['f',x] and tail ['r',x], or along ['z',z].
function locate(line,length,key){
  if(typeof key==='number')return key<0?length+key:key
  const [kind,value]=key,axis=kind==='z'?1:0,p=[0,0]
  let lo=0,hi=length
  if(kind!=='z'){
    // Across is only monotone up to the widest point.
    const widest=length*.45
    if(kind==='f')hi=widest
    else{
      lo=widest
      for(let i=0;i<40;i++){
        const m=(lo+hi)/2
        line(m,p)[0]>value?lo=m:hi=m
      }
      return lo
    }
  }
  for(let i=0;i<40;i++){
    const m=(lo+hi)/2
    line(m,p)[axis]<value?lo=m:hi=m
  }
  return lo
}
function chords(points,index){
  const keys=[0]
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    keys.push(keys[i-1]+Math.hypot(...index.map(k=>b[k]-a[k])))
  }
  return keys
}

// Columns along an outline: close together where it turns, at most `step`
// metres apart where it runs straight. step may depend on the position.
export function columns(line,from,to,step,turn){
  const n=Math.max(4,Math.ceil((to-from)/.02)),out=[from],p=[0,0],q=[0,0]
  const heading=s=>{
    line(Math.max(from,s-.004),p);line(Math.min(to,s+.004),q)
    return Math.atan2(q[1]-p[1],q[0]-p[0])
  }
  let last=from,before=heading(from),bend=0
  for(let i=1;i<n;i++){
    const s=mix(from,to,i/n),h=heading(s)
    bend+=Math.abs(Math.atan2(Math.sin(h-before),Math.cos(h-before)))
    before=h
    if(bend>=turn||s-last>=(typeof step==='number'?step:step(s))){
      if(to-s<.012)break
      out.push(s)
      last=s
      bend=0
    }
  }
  return [...out,to]
}

export class Skin{
  constructor({plan,stations,hubs,crease}){
    const keys=chords(plan,[0,1])
    this.length=keys.at(-1)
    this.line=spline(keys,plan,{start:[1,0],end:[-1,0]})
    this.top=stations[0][1].length-1
    const flat=new Array(2*this.top+2).fill(0)
    this.section=spline(stations.map(s=>this.find(s[0])),stations.map(s=>[...s[1],...s[2]]),{start:flat,end:flat})
    this.rows=flat.slice()
    this.hubs=hubs.map(h=>({...h,a:this.find(['z',h.z])}))
    // The shoulder line is folded along the doors and fades out into the lamps.
    this.crease=crease.row
    this.fold=crease.along.map(key=>this.find(key))
  }
  sharp(a){
    const [a0,a1,a2,a3]=this.fold
    return smooth(a0,a1,a)*(1-smooth(a2,a3,a))
  }
  find(key){return locate(this.line,this.length,key)}
  columns(step,turn,arch=step){
    return columns(this.line,0,this.length,a=>this.hubs.some(h=>Math.abs(a-h.a)<h.arch+.17)?arch:step,turn)
  }
  plan(a){
    if(a<0)return mirror(this.line(-a))
    if(a>this.length)return mirror(this.line(2*this.length-a))
    return this.line(a)
  }
  // Inset from the widest outline and height, for one row.
  profile(a,v){
    const r=this.section(a,this.rows),n=this.top+1
    const k=Math.max(0,Math.min(n-2,Math.floor(v))),w=v-k
    const x0=r[k],y0=r[n+k],x1=r[k+1],y1=r[n+k+1]
    const d=Math.hypot(x1-x0,y1-y0)||1e-6
    let mx0=(x1-x0)/d,my0=(y1-y0)/d,mx1=mx0,my1=my0
    const edge=k===this.crease||k+1===this.crease?this.sharp(a):0
    if(k>0){
      const px=x0-r[k-1],py=y0-r[n+k-1],e=Math.hypot(px,py)||1e-6
      const t=d/(d+e)*(k===this.crease?1-edge:1)
      mx0+=(px/e-mx0)*t;my0+=(py/e-my0)*t
    }
    if(k<n-2){
      const px=r[k+2]-x1,py=r[n+k+2]-y1,e=Math.hypot(px,py)||1e-6
      const t=d/(d+e)*(k+1===this.crease?1-edge:1)
      mx1+=(px/e-mx1)*t;my1+=(py/e-my1)*t
    }
    const w2=w*w,w3=w2*w,a0=2*w3-3*w2+1,b0=(w3-2*w2+w)*d,a1=3*w2-2*w3,b1=(w3-w2)*d
    return [a0*x0+b0*mx0+a1*x1+b1*mx1,a0*y0+b0*my0+a1*y1+b1*my1]
  }
  point(a,v){
    if(a<0)return mirror(this.point(-a,v))
    if(a>this.length)return mirror(this.point(2*this.length-a,v))
    const [x,z]=this.plan(a),p=this.plan(a+TINY),q=this.plan(a-TINY)
    const l=Math.hypot(p[0]-q[0],p[1]-q[1]),nx=(p[1]-q[1])/l,nz=(q[0]-p[0])/l
    const [inset,y]=this.profile(a,v)
    let out=-inset
    // Fenders swell gently into the lip around each wheel opening.
    for(const h of this.hubs)if(Math.abs(a-h.a)<.9){
      const t=(Math.hypot(a-h.a,y-h.y)-h.arch)/.075
      out+=h.flare*Math.exp(-t*t)
    }
    return [x+nx*out,y,z+nz*out]
  }
  level(a,y){
    let lo=0,hi=this.top
    for(let i=0;i<26;i++){
      const m=(lo+hi)/2
      this.profile(a,m)[1]<y?lo=m:hi=m
    }
    return (lo+hi)/2
  }
  // A point and normal for trim that follows the panel, at row v.
  row(a,v,lift=0){
    const f=(b,w)=>this.point(b,w),d=.003
    const p=f(a,v),e=f(a+d,v),g=f(a-d,v),up=Math.min(this.top,v+.01),dn=Math.max(0,v-.01)
    const h=f(a,up),i=f(a,dn)
    const n=unit(...cross([h[0]-i[0],h[1]-i[1],h[2]-i[2]],[e[0]-g[0],e[1]-g[1],e[2]-g[2]]))
    return vertex([p[0]+n[0]*lift,p[1]+n[1]*lift,p[2]+n[2]*lift],n,a,p[1])
  }
  on(a,y,lift=0){return this.row(a,this.level(a,y),lift)}
}

// Horizontal panel between the left and right edges of an outline. The edge
// function gives the right-hand side; crown() is the height at the centre.
// Curve bows the row lines so a bonnet can follow the base of the screen.
export function deck(edge,crown,{power=2.3,curve=()=>0,shape}={}){
  return (a,q)=>{
    const t=a+curve(a)*q*q,[x,y,z]=edge(t),m=Math.abs(q)
    const h=y+(crown(z,y)-y)*(1-m**power)
    return [x*q,shape?h+shape(m,z):h,z]
  }
}

export class House{
  constructor({ring,bulge,roll},skin){
    // Each entry is a point at the base of the glass and one at its top edge.
    // Side glass rises straight out of the shoulder of the body below it, so
    // there the base is just a position along the outline.
    const top=ring.map(([,t])=>t),base=ring.map(([at])=>{
      if(typeof at[0]==='number')return at
      const p=skin.point(skin.find(at),skin.top)
      return [Math.max(0,p[0]-.004),p[1]-.012,p[2]]
    })
    const keys=chords(base,[0,2])
    this.length=keys.at(-1)
    this.base=spline(keys,base,{start:[1,0,0],end:[-1,0,0]})
    this.crest=spline(keys,top,{start:[top[1][0]/keys[1],0,0],end:[-top.at(-2)[0]/(keys.at(-1)-keys.at(-2)),0,0]})
    this.bulge=bulge
    this.roll=roll
    this.flat=(s,out)=>{const p=this.base(s);out[0]=p[0];out[1]=p[2];return out}
  }
  find(key){return locate(this.flat,this.length,key)}
  columns(from,to,step,turn){return columns(this.flat,from,to,step,turn)}
  // The top edge of the glass, continued over the centreline.
  brow(s){
    if(s<0)return mirror(this.crest(-s))
    return s>this.length?mirror(this.crest(2*this.length-s)):this.crest(s)
  }
  point(s,v){
    if(s<0)return mirror(this.point(-s,v))
    if(s>this.length)return mirror(this.point(2*this.length-s,v))
    const a=this.base(s),b=this.crest(s),e=.002
    const lo=Math.max(0,s-e),hi=Math.min(this.length,s+e)
    const a0=this.base(lo),a1=this.base(hi),b0=this.crest(lo),b1=this.crest(hi)
    const rise=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=Math.min(1,Math.max(0,v))
    const along=[0,1,2].map(k=>mix(a1[k]-a0[k],b1[k]-b0[k],w))
    if(v<=1){
      const n=unit(...cross(rise,along)),k=4*v*(1-v)*this.bulge
      return [0,1,2].map(i=>a[i]+rise[i]*v+n[i]*k)
    }
    // Roll over the cant rail with one cubic that leaves along the glass and
    // arrives along the roof. The roof edge cuts across the inside of a tight
    // rear corner, where it would otherwise cross itself.
    const c0=this.brow(s-.24),c3=this.brow(s+.24)
    const l=Math.hypot(c3[0]-c0[0],c3[2]-c0[2])||1,nx=(c3[2]-c0[2])/l,nz=(c0[0]-c3[0])/l
    const {inset,up}=this.roll,t=v-1,u=1-t,reach=Math.hypot(inset,up)*.42
    const d=unit(...rise),c1=[0,1,2].map(i=>b[i]+d[i]*reach)
    const end=[b[0]-nx*inset,b[1]+up,b[2]-nz*inset]
    const c2=[end[0]+nx*reach,end[1]-.1*reach,end[2]+nz*reach]
    return [0,1,2].map(i=>u*u*u*b[i]+3*u*u*t*c1[i]+3*u*t*t*c2[i]+t*t*t*end[i])
  }
  row(s,v,lift=0){
    const d=.004,e=.004,f=(x,y)=>this.point(x,y)
    const p=f(s,v),a=f(s+d,v),b=f(s-d,v),h=f(s,v+e),i=f(s,v-e)
    const n=unit(...cross([h[0]-i[0],h[1]-i[1],h[2]-i[2]],[a[0]-b[0],a[1]-b[1],a[2]-b[2]]))
    return vertex([p[0]+n[0]*lift,p[1]+n[1]*lift,p[2]+n[2]*lift],n,s,v)
  }
  // Outline of a window with its corners rounded by r metres. A window that
  // crosses the centreline is open there and closed by its mirror image.
  frame(s0,s1,v0,v1,r,step=.1){
    const open=s0<=0,shut=s1>=this.length-1e-3
    const m=(v0+v1)/2,size=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
    const across=s=>size(this.point(s+.02,m),this.point(s-.02,m))/.04
    const high=s=>size(this.point(s,m+.05),this.point(s,m-.05))/.1
    const corner=(s,v,ds,dv,first)=>{
      const i=r/across(s),j=r/high(s),out=[]
      for(let k=0;k<=3;k++){
        const t=k/3,u=1-t
        const x=first?u*u:t*t,y=first?t*t:u*u
        out.push([s+ds*i*x,v+dv*j*y])
      }
      return out
    }
    const path=[]
    const run=(a,b)=>{
      const n=Math.max(1,Math.ceil(Math.hypot((b[0]-a[0])*across((a[0]+b[0])/2),(b[1]-a[1])*high((a[0]+b[0])/2))/step))
      for(let k=1;k<n;k++)path.push([mix(a[0],b[0],k/n),mix(a[1],b[1],k/n)])
    }
    const bits=[]
    if(open)bits.push([[0,v0]])
    if(!shut)bits.push(corner(s1,v0,-1,1,true),corner(s1,v1,-1,-1,false))
    else bits.push([[this.length,v0]],null,[[this.length,v1]])
    if(!open)bits.push(corner(s0,v1,1,-1,true),corner(s0,v0,1,1,false))
    else bits.push([[0,v1]])
    // An open frame starts and ends on the centreline.
    const list=shut&&!open?[bits[2],bits[3],bits[4],bits[0]]:bits.filter(Boolean)
    list.forEach((b,i)=>{
      if(i)run(path.at(-1),b[0])
      path.push(...b)
    })
    if(!open&&!shut)run(path.at(-1),path[0])
    return {path,closed:!open&&!shut}
  }
}

// Push a patch into the body and close the sides with walls. They grow from
// the patch's own free edges, so they fit at every level of detail. The edge
// on the centreline stays open for the mirrored half. The floor is shaded as
// if it leaned forward: a real intake sees the road, never the bright sky.
export function recess(patch,depth){
  const ids=new Map(),edges=new Map(),mesh=patch.raised(-depth).map(v=>{
    const n=unit(v[3],v[4]-Math.min(1.1,.5/Math.max(.1,v[4])),v[5])
    v[3]=n[0];v[4]=n[1];v[5]=n[2]
  })
  const id=v=>{
    const key=Math.round(v[0]*2e4)+','+Math.round(v[1]*2e4)+','+Math.round(v[2]*2e4)
    let i=ids.get(key)
    if(i===undefined)ids.set(key,i=ids.size)
    return i
  }
  for(let i=0;i<patch.v.length;i+=3)for(let k=0;k<3;k++){
    const a=patch.v[i+k],b=patch.v[i+(k+1)%3],from=id(a),to=id(b)
    if(!edges.delete(to+'>'+from))edges.set(from+'>'+to,[a,b])
  }
  for(const [a,b] of edges.values()){
    if(a[0]<1e-4&&b[0]<1e-4)continue
    const side=unit(...cross([a[3]+b[3],a[4]+b[4],a[5]+b[5]],[b[0]-a[0],b[1]-a[1],b[2]-a[2]]))
    const top=[a,b].map(p=>vertex(p,side)),low=[a,b].map(p=>vertex([0,1,2].map(k=>p[k]-p[3+k]*depth),side))
    mesh.quad(top[0],top[1],low[1],low[0])
  }
  return mesh
}
