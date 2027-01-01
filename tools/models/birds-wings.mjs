// Everything that is made of single feathers: wings, tail and the folded wing.
import {Mesh,cross,mix,sheet,smooth,steps,unit,vertex} from '../../src/game/automotive-mesh.js'
import {dot,lerp,minus,plus} from './kit-core.mjs'

// What a corner belongs to, in the whole part of its first texture coordinate.
// The fraction runs along the piece. The second one runs across it. Feathers in
// a row add three for each of their neighbours. See materials/plumage.js.
export const PART={BODY:0,BEAK:1,EYE:2,LEG:3,ARM:4,FINGER:5,PLUME:6,COVERT:7,TAIL:8,FOLDED:9,TIPS:10,WING:11}
export const along=(part,t)=>part+.015+.965*Math.min(1,Math.max(0,t))

// A smooth curve through points of any width.
export function through(points){
  const last=points.length-1
  return t=>{
    const x=Math.min(1,Math.max(0,t))*last,i=Math.min(last-1,Math.floor(x)),f=x-i
    const p=k=>points[Math.min(last,Math.max(0,k))],a=p(i-1),b=p(i),c=p(i+1),d=p(i+2)
    return b.map((v,k)=>v+.5*f*(c[k]-a[k]+f*(2*a[k]-5*v+4*c[k]-d[k]+f*(3*(v-c[k])+d[k]-a[k]))))
  }
}
// One feather from its root to its tip: two vanes that slope away from the shaft.
// `up` is the side that faces the eye, `bend` lets the tip lag, `arch` lets it
// hang, `narrow` is the width that is left near the tip.
export function feather(root,tip,up,{part,number=0,half,bend=0,arch=0,narrow=.8,rows=4,lead=.42,ridge=.05}){
  const mesh=new Mesh(),way=minus(tip,root),long=Math.hypot(...way),dir=unit(...way)
  const top=unit(...minus(up,dir.map(x=>x*dot(up,dir)))),side=unit(...cross(dir,top)),lines=[]
  for(let i=0;i<=rows;i++){
    const t=i/rows,s=t<.5?t*1.25:mix(.625,1,(t-.5)*2),hump=4*s*(1-s)
    const wide=half*mix(.45,1,smooth(0,.3,s))*mix(1,narrow,smooth(.45,.85,s))*Math.sqrt(Math.max(0,1-smooth(.8,1,s)*.985))
    const at=plus(plus(plus(root,dir,long*s),side,bend*long*hump),top,arch*long*(hump-s*s*.6))
    lines.push([-1,0,1].map(k=>{
      const reach=k<0?-wide*2*lead:k*wide*2*(1-lead)
      return vertex(plus(plus(at,side,reach),top,-Math.abs(reach)*ridge),unit(...plus(top,side,k*.22)),along(part,s),3*number+k)
    }))
  }
  for(let i=0;i<rows;i++)for(let k=0;k<2;k++)mesh.quad(lines[i][k],lines[i+1][k],lines[i+1][k+1],lines[i][k+1])
  return mesh
}
const turned=(edge,values)=>{
  const line=through(edge.map(([x,z],i)=>[x,z,...values.map(v=>v[i])]))
  return line
}
// The right wing, spread, in the plane of the shoulder. The fleshy part is a
// thin aerofoil that carries the small feathers, the long ones leave it behind.
export function wing(plan,joint,fine=true){
  const {edge,chord,thick,arm,trail,hand,fan,finger}=plan.wing,[,height]=joint
  const line=turned(edge,[chord,thick]),mesh=new Mesh()
  const camber=c=>.55*c*(1-c)
  const skin=(a,q)=>{
    const [x,z,c,t]=line(a),back=.5+.5*Math.cos(q),lift=Math.sin(q)*(1-.5*back)
    return [x,height+c*.09*camber(back)*4+t*(lift>0?lift:lift*.4),z+c*back]
  }
  if(!fine)return flatWing(plan,joint,line)
  const rings=10
  mesh.add(sheet([0,.09,.2,.32,.45,.56,.67,.78,.9,1],steps(0,Math.PI*2,rings),skin,{uv:(a,q)=>[along(PART.ARM,a),(q>Math.PI?-1:1)*(.02+.96*(.5+.5*Math.cos(q)))]}))
  const root=(a,share)=>{const [x,z,c]=line(a);return [x,height+c*.05,z+c*share]}
  const tips=through(trail),ends=through(fan),count=arm+hand
  // The feathers of the arm point back, those of the hand open like a fan.
  for(let i=0;i<arm;i++){
    const t=i/(arm-1),[x,z]=tips(t),a=lerp(.03,.64,t),from=root(a,.55),gap=(trail.at(-1)[0]-trail[0][0])/(arm-1)
    mesh.add(feather([from[0],from[1]-.0004*i,from[2]],[x,height-.0004*i,z],[0,1,0],{part:PART.PLUME,number:i,half:gap*.78,narrow:.94,rows:4,arch:.03,lead:.4}))
  }
  for(let i=0;i<hand;i++){
    const t=i/(hand-1),[x,z]=ends(t),from=root(lerp(.66,1,t),.5),far=Math.hypot(x-from[0],z-from[2])
    const next=ends(Math.min(1,t+1/(hand-1))),before=ends(Math.max(0,t-1/(hand-1)))
    const gap=Math.hypot(next[0]-before[0],next[1]-before[1])*.5
    mesh.add(feather([from[0],from[1]-.0004*(arm+i),from[2]],[x,height-.0004*(arm+i)+far*.012,z],[0,1,0],
      {part:PART.FINGER,number:i,half:Math.max(gap*.62,far*.052),narrow:mix(.95,finger,smooth(.25,.7,t)),rows:5,bend:-.035,arch:.035,lead:mix(.4,.24,t)}))
  }
  // Two rows of shorter ones lie over their roots.
  for(let i=0;i<count-1;i+=1){
    const t=i/(count-2),a=lerp(.02,.97,t),from=root(a,.34),behind=root(a,1.38)
    const lean=smooth(.6,1,a),x=from[0]+(behind[2]-from[2])*lean*.8
    const gap=(edge.at(-1)[0]-edge[0][0])/(count-2)
    mesh.add(feather([from[0],from[1]+line(a)[3]*.72,from[2]],[x+gap*.2,height+.0014,behind[2]-(behind[2]-from[2])*lean*.3],[0,1,0],
      {part:PART.COVERT,number:i,half:gap*.8,narrow:.95,rows:2,arch:.02}))
  }
  return mesh
}
// From afar a wing is five triangles between shoulder, wrist and tip.
function flatWing({wing:{fan,trail}},[,y],line){
  const mesh=new Mesh(),P=PART.WING,point=(x,z,u,v)=>vertex([x,y,z],[0,1,0],along(P,u),v)
  const [x0,z0]=line(0),[x1,z1]=line(.66),[x2,z2]=line(1),tip=fan.at(-2),mid=fan[Math.floor(fan.length/2)],[bx,bz]=trail[0],[cx,cz]=fan[0]
  const a=point(x0*.4,z0,0,0),b=point(bx*.4,bz,0,1),c=point(x1,z1,.46,0),d=point(cx,cz,.5,1),e=point(x2,z2,.66,0),f=point(mid[0],mid[1],.8,1),g=point(tip[0],tip[1],1,.5)
  mesh.quad(a,b,d,c)
  mesh.quad(c,d,f,e)
  mesh.tri(e,f,g)
  return mesh
}
// The fan behind the body. `from` is the root of the tail, `way` where it points.
export function tail(plan,from,way,open,fine=true){
  const [long,,half,count,shape]=plan.tail,mesh=new Mesh(),dir=unit(...way),side=[1,0,0],up=unit(...cross(side,dir)).map(x=>-x)
  const top=up[1]<0?up.map(x=>-x):up
  if(!fine){
    const w=half*1.3,s=Math.sin(open)*long,at=(x,d,u,v)=>vertex(plus(plus(from,dir,d),side,x),top,along(PART.TAIL,u),v)
    if(shape==='fork')for(const k of [-1,1])mesh.tri(at(k*w,0,0,k),at(k*(w+s),long*1.9,1,k),at(0,long*.5,.6,0))
    else mesh.quad(at(-w,0,0,-1),at(-w-s,long,1,-1),at(w+s,long,1,1),at(w,0,0,1))
    return mesh
  }
  // The middle pair lies on top.
  for(let i=0;i<count;i++){
    const t=count>1?i/(count-1)*2-1:0,turn=t*open,out=Math.abs(t),size=shape==='round'?1-.16*out*out:shape==='fork'?.84+1.06*out**2.4:1-.04*out
    const way=[Math.sin(turn),...[1,2].map(k=>dir[k]*Math.cos(turn))],root=plus(plus(from,side,t*half*1.1),top,.0012*(1-out)*count*.5-.001)
    mesh.add(feather(root,plus(root,way,long*size),top,{part:PART.TAIL,number:i,half,narrow:.96,rows:3,arch:.015,lead:t<0?.36:.64}))
  }
  return mesh
}
// The folded wing lies on the flank. `skin(u,angle)` is a point of the body and
// `out` how far above it the wing lies.
export function folded(plan,skin,tip,fine=true){
  const mesh=new Mesh(),[,wide]=plan.body,lift=wide*.14
  const place=(s,t)=>{
    const u=lerp(.555,.035,s),round=Math.sqrt(Math.max(0,1-(1-Math.min(1,s/.3))**2)),slim=lerp(1,.52,smooth(.35,1,s))
    const middle=lerp(.50,.37,s)*Math.PI,half=.255*Math.PI*round*slim,q=middle+(t*2-1)*half
    const rim=Math.sqrt(Math.max(0,1-(t*2-1)**2)),high=lift*(.02+.98*rim)*mix(.3,1,smooth(0,.16,s))
    const p=skin(u,q),n=unit(...cross(minus(skin(u,q+.05),skin(u,q-.05)),minus(skin(u+.01,q),skin(u-.01,q))))
    const sign=n[0]*p[0]<0?-1:1
    return plus(p,n,sign*high)
  }
  mesh.add(sheet(fine?steps(0,1,9):[0,.45,1],fine?steps(.0,1,6):[0,.5,1],place,{h:.004,k:.004,uv:(s,t)=>[along(PART.FOLDED,s),t*2-1]}))
  // Every normal of the shell has to look away from the body.
  for(const v of mesh.v)if(v[3]<0&&v[0]>wide*.3)for(let k=3;k<6;k++)v[k]=-v[k]
  if(!fine)return mesh
  const count=6
  for(let i=0;i<count;i++){
    const t=i/(count-1),from=place(lerp(.50,.70,t),lerp(.86,.40,t)),over=place(.97,lerp(.72,.40,t)),end=plus(tip(lerp(1,.45,t)),[0,.0011*i,0])
    const out=unit(.9,.55+.3*t,.1)
    mesh.add(blade([from,plus(over,out,lift*.35+.0006*i),plus(end,[wide*.10*(1-t),0,0])],out,PART.TIPS,i,wide*lerp(.20,.25,t)))
  }
  return mesh
}
// A long feather that follows a bent path.
function blade(points,up,part,number,half,rows=6){
  const line=through(points),mesh=new Mesh(),lines=[]
  for(let i=0;i<=rows;i++){
    const t=i/rows,p=line(t),dir=unit(...minus(line(t+.02),line(t-.02))),side=unit(...cross(dir,up)),top=unit(...cross(side,dir))
    const wide=half*mix(.7,1,smooth(0,.25,t))*Math.sqrt(Math.max(0,1-smooth(.62,1,t)*.98))
    const face=dot(top,up)<0?top.map(x=>-x):top
    lines.push([-1,0,1].map(k=>vertex(plus(plus(p,side,k*wide),face,-Math.abs(k)*wide*.12),unit(...plus(face,side,k*.25)),along(part,t),3*number+k)))
  }
  for(let i=0;i<rows;i++)for(let k=0;k<2;k++)mesh.quad(lines[i][k],lines[i+1][k],lines[i+1][k+1],lines[i][k+1])
  return mesh
}
